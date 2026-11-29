import crypto from "crypto";
import fs from "fs";
import path from "path";
import type express from "express";
import SftpClient from "ssh2-sftp-client";
import {
  collection as fsCollection,
  doc as fsDoc,
  getDoc as fsGetDoc,
  getDocs as fsGetDocs,
  setDoc as fsSetDoc,
  orderBy as fsOrderBy,
  limit as fsLimit,
  query as fsQuery,
} from "firebase/firestore";
import {
  DEFAULT_GMC_SHIPPING_RULES,
  deleteProductFromGoogleMerchant,
  expandProductToGmcVariants,
  GmcShippingRule,
  insertProductToGoogleMerchant,
  resolveGmcExpirationDate,
  transformProductToGoogleContentApi,
  updateGoogleMerchantInventory,
  NormalizedGmcCatalogItem,
} from "../src/lib/googleContentClient";
import {
  generateGoogleMerchantTsv,
  generateGoogleMerchantXml,
} from "../src/lib/productFeeds";
import {
  DEFAULT_SEASONAL_THEMES,
  DEFAULT_THEMED_VAULT_CONFIG,
  isThemeWithinEventWindow,
} from "../src/lib/seasonal";
import {
  DEFAULT_POD_ROUTING_RULES,
  OrderLineItem,
  PodProvider,
  PodRoutingRule,
  ShippingAddress,
  generateBatchProviderPayload,
  routeOrder,
} from "../src/lib/podRoutingEngine";

export interface MiddlewareDeps {
  app: express.Express;
  getDb: () => any;
  firebaseProjectId: string;
  firestoreDatabaseId: string;
  storeCatalogBase: any[];
  serverProductOverrides: Map<string, any>;
  verifyAdminAuth: (req: express.Request) => Promise<{ ok: boolean; email?: string; error?: string }>;
  encryptSecret: (plainText: string) => string;
  decryptSecret: (cipherText: string) => string;
  getLiveProviderCatalog: () => Promise<any[]>;
  getProductVariants: (productId: string) => any[];
  hydrateProductsVariants?: (products: any[]) => Promise<void>;
  cleanApiKey: (raw: string | undefined) => string;
  parseGelatoConfig: () => { apiKey: string; alternativeApiKey?: string; storeId?: string; isMock: boolean; allCandidateKeys?: string[] };
  parsePrintifyConfig: () => { apiKey: string; shopId?: string; isMock: boolean };
  onInventoryRestocked?: (productId: string) => void;
}

export interface StoredMiddlewareVault {
  gmcMerchantId: string;
  gmcDataSourceId: string;
  encryptedServiceAccountJson: string;
  sftpHost: string;
  sftpPort: number;
  sftpUsername: string;
  encryptedSftpPassword: string;
  encryptedSftpPrivateKey: string;
  sftpRemoteFilename: string;
  sftpFormat: "xml" | "tsv";
  sftpScheduleHours: number; // 0 = disabled, or 4, 6, 12, 24
  lastSftpSyncAt: string;
  lastApiSyncAt: string;
  encryptedPrintfulApiKey: string;
  printfulStoreId: string;
  encryptedPrintifyApiKey: string;
  printifyShopId: string;
  encryptedGelatoApiKey: string;
  gelatoStoreId: string;
  encryptedGenericWebhookSecret: string;
  isDryRunMode: boolean;
  enableSeasonalSyncGating: boolean;
  includeCustomSeasonalItems: boolean;
  gmcShippingRules: GmcShippingRule[];
  lastSyncedSchemaVersion?: string;
  lastSyncedVariantCount?: number;
  lastSyncedShippingSignature?: string;
  updatedAt: string;
}

const CURRENT_FEED_SCHEMA_VERSION = "2026-11-19-shipping-multi-v2";

function getShippingRulesSignature(rules: GmcShippingRule[]): string {
  return (rules || [])
    .map((r) => `${String(r.country || "").toUpperCase()}:${Number(r.price || 0).toFixed(2)}:${r.currency || "USD"}:${r.service || "Standard"}`)
    .sort()
    .join("|");
}

export interface GmcSyncLogEntry {
  id: string;
  action: string;
  mode: "merchant_api_single" | "merchant_api_batch" | "sftp_batch" | "inventory_set" | "sftp_test";
  merchantId: string;
  offerId: string;
  gmcId?: string;
  totalParentProducts?: number;
  totalVariantSkus?: number;
  syncedCount?: number;
  failedCount?: number;
  skippedCount?: number;
  bytesTransferred?: number;
  remotePath?: string;
  status: "success" | "partial" | "simulated" | "error";
  message: string;
  errors?: string[];
  timestamp: string;
}

export interface PodDispatchProviderResult {
  provider: PodProvider;
  status: "dispatched" | "simulated" | "failed";
  remoteOrderId?: string | null;
  remoteStatus?: string;
  endpoint: string;
  itemCount: number;
  payload: any;
  error?: string;
  responseSnippet?: any;
  attemptedAt: string;
}

export interface PodDispatchLogEntry {
  id: string;
  orderId: string;
  source: string;
  recipient: ShippingAddress;
  itemCount: number;
  decisions: any[];
  providerResults: Partial<Record<PodProvider, PodDispatchProviderResult>>;
  overallStatus: "dispatched" | "partial" | "simulated" | "failed";
  timestamp: string;
}

const DATA_DIR = path.join(process.cwd(), "data");
const VAULT_FILE = path.join(DATA_DIR, "middleware-vault.json");
const GMC_LOGS_FILE = path.join(DATA_DIR, "gmc-sync-logs.json");
const POD_LOGS_FILE = path.join(DATA_DIR, "pod-dispatch-logs.json");
const RULES_FILE = path.join(DATA_DIR, "pod-routing-rules.json");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (val && typeof val === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

function maskSecret(plain: string): string {
  const s = String(plain || "").trim();
  if (!s) return "";
  if (s.length <= 6) return "••••••";
  return `••••${s.slice(-4)}`;
}

function getDefaultVault(): StoredMiddlewareVault {
  return {
    gmcMerchantId: process.env.GOOGLE_MERCHANT_ID || "",
    gmcDataSourceId: process.env.GOOGLE_MERCHANT_DATASOURCE_ID || "",
    encryptedServiceAccountJson: "",
    sftpHost: process.env.GMC_SFTP_HOST || "partnerupload.google.com",
    sftpPort: Number(process.env.GMC_SFTP_PORT || 19321) || 19321,
    sftpUsername: process.env.GMC_SFTP_USERNAME || "",
    encryptedSftpPassword: "",
    encryptedSftpPrivateKey: "",
    sftpRemoteFilename: process.env.GMC_SFTP_FILENAME || "fantasyforge-catalog.xml",
    sftpFormat: "xml",
    sftpScheduleHours: 6,
    lastSftpSyncAt: "",
    lastApiSyncAt: "",
    encryptedPrintfulApiKey: "",
    printfulStoreId: process.env.PRINTFUL_STORE_ID || "",
    encryptedPrintifyApiKey: "",
    printifyShopId: process.env.PRINTIFY_SHOP_ID || "",
    encryptedGelatoApiKey: "",
    gelatoStoreId: process.env.GELATO_STORE_ID || "",
    encryptedGenericWebhookSecret: "",
    isDryRunMode: false,
    enableSeasonalSyncGating: true,
    includeCustomSeasonalItems: true,
    gmcShippingRules: DEFAULT_GMC_SHIPPING_RULES,
    updatedAt: new Date().toISOString(),
  };
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
    }
  } catch (err) {
    console.warn(`[Middleware Read Notice] ${filePath}:`, err);
  }
  return fallback;
}

function writeJsonFile(filePath: string, data: any) {
  try {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(stripUndefinedDeep(data), null, 2), "utf-8");
  } catch (err) {
    console.error(`[Middleware Write Error] ${filePath}:`, err);
  }
}

export function registerEcommerceMiddleware(deps: MiddlewareDeps) {
  let cachedGoogleToken: { token: string; expiresAt: number; clientEmail: string } | null = null;
  let sftpSchedulerTimer: ReturnType<typeof setInterval> | null = null;
  let isScheduledSyncRunning = false;

  // --- Vault Read / Write ---
  function loadVault(): StoredMiddlewareVault {
    const saved = readJsonFile<Partial<StoredMiddlewareVault>>(VAULT_FILE, {});
    return { ...getDefaultVault(), ...saved };
  }

  function saveVault(vault: StoredMiddlewareVault) {
    vault.updatedAt = new Date().toISOString();
    writeJsonFile(VAULT_FILE, vault);
  }

  function getResolvedCredentials(vault: StoredMiddlewareVault) {
    const saJsonRaw = vault.encryptedServiceAccountJson
      ? deps.decryptSecret(vault.encryptedServiceAccountJson)
      : (process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "");

    const sftpPassword = vault.encryptedSftpPassword
      ? deps.decryptSecret(vault.encryptedSftpPassword)
      : (process.env.GMC_SFTP_PASSWORD || "");

    const sftpPrivateKey = vault.encryptedSftpPrivateKey
      ? deps.decryptSecret(vault.encryptedSftpPrivateKey)
      : (process.env.GMC_SFTP_PRIVATE_KEY || "");

    const vaultPrintful = vault.encryptedPrintfulApiKey ? deps.decryptSecret(vault.encryptedPrintfulApiKey) : "";
    const vaultPrintify = vault.encryptedPrintifyApiKey ? deps.decryptSecret(vault.encryptedPrintifyApiKey) : "";
    const vaultGelato = vault.encryptedGelatoApiKey ? deps.decryptSecret(vault.encryptedGelatoApiKey) : "";

    const envPrintful = deps.cleanApiKey(process.env.PRINTFUL_API_KEY);
    const gelatoCfg = deps.parseGelatoConfig();
    const printifyCfg = deps.parsePrintifyConfig();

    const printfulApiKey = vaultPrintful || (envPrintful && !envPrintful.includes("YOUR_") ? envPrintful : "");
    const printifyApiKey = vaultPrintify || (!printifyCfg.isMock ? printifyCfg.apiKey : "");
    const gelatoApiKey = vaultGelato || (!gelatoCfg.isMock ? gelatoCfg.apiKey : "");

    const genericWebhookSecret = (vault.encryptedGenericWebhookSecret ? deps.decryptSecret(vault.encryptedGenericWebhookSecret) : "") || process.env.ORDER_WEBHOOK_SECRET || "ffc_secret_key";

    return {
      merchantId: vault.gmcMerchantId || process.env.GOOGLE_MERCHANT_ID || "",
      dataSourceId: vault.gmcDataSourceId || process.env.GOOGLE_MERCHANT_DATASOURCE_ID || "",
      serviceAccountJson: saJsonRaw,
      sftpHost: vault.sftpHost || "partnerupload.google.com",
      sftpPort: vault.sftpPort || 19321,
      sftpUsername: vault.sftpUsername || "",
      sftpPassword,
      sftpPrivateKey,
      sftpRemoteFilename: vault.sftpRemoteFilename || (vault.sftpFormat === "tsv" ? "fantasyforge-catalog.tsv" : "fantasyforge-catalog.xml"),
      sftpFormat: vault.sftpFormat || "xml",
      sftpScheduleHours: Number(vault.sftpScheduleHours || 0),
      printfulApiKey,
      printfulStoreId: vault.printfulStoreId || "",
      printifyApiKey,
      printifyShopId: vault.printifyShopId || printifyCfg.shopId || "",
      gelatoApiKey,
      gelatoStoreId: vault.gelatoStoreId || gelatoCfg.storeId || "",
      gelatoCandidateKeys: vaultGelato ? [vaultGelato] : (gelatoCfg.allCandidateKeys || [gelatoApiKey].filter(Boolean)),
      genericWebhookSecret,
      isDryRunMode: Boolean(vault.isDryRunMode),
      enableSeasonalSyncGating: vault.enableSeasonalSyncGating !== false,
      includeCustomSeasonalItems: vault.includeCustomSeasonalItems !== false,
      gmcShippingRules:
        Array.isArray(vault.gmcShippingRules) && vault.gmcShippingRules.length > 0
          ? vault.gmcShippingRules
          : DEFAULT_GMC_SHIPPING_RULES,
    };
  }

  // --- Google Service Account JWT OAuth Token Minting ---
  async function getGoogleMerchantAccessToken(saJsonRaw: string): Promise<string | null> {
    if (!saJsonRaw || !saJsonRaw.trim().startsWith("{")) return null;
    try {
      const sa = JSON.parse(saJsonRaw);
      if (!sa.client_email || !sa.private_key) return null;

      const nowSec = Math.floor(Date.now() / 1000);
      if (
        cachedGoogleToken &&
        cachedGoogleToken.clientEmail === sa.client_email &&
        cachedGoogleToken.expiresAt > nowSec + 120
      ) {
        return cachedGoogleToken.token;
      }

      const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
      const payload = Buffer.from(
        JSON.stringify({
          iss: sa.client_email,
          scope: "https://www.googleapis.com/auth/content",
          aud: "https://oauth2.googleapis.com/token",
          iat: nowSec,
          exp: nowSec + 3600,
        })
      ).toString("base64url");

      const unsigned = `${header}.${payload}`;
      const signer = crypto.createSign("RSA-SHA256");
      signer.update(unsigned);
      const signature = signer.sign(sa.private_key).toString("base64url");
      const assertion = `${unsigned}.${signature}`;

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion,
        }).toString(),
      });

      if (!tokenRes.ok) {
        const errText = await tokenRes.text();
        console.warn("[GMC OAuth Token Error]:", errText);
        return null;
      }

      const tokenData = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
      if (!tokenData.access_token) return null;

      cachedGoogleToken = {
        token: tokenData.access_token,
        expiresAt: nowSec + (tokenData.expires_in || 3600),
        clientEmail: sa.client_email,
      };
      return cachedGoogleToken.token;
    } catch (err: any) {
      console.warn("[GMC Service Account Parse/Auth Error]:", err?.message || err);
      return null;
    }
  }

  // --- Paginated Firestore Collection Fetcher (Eliminates 20-doc cap + supports Firestore Enterprise runQuery fallback) ---
  async function fetchAllFirestoreDocuments(collectionName: string): Promise<any[]> {
    const allDocs: any[] = [];
    let pageToken: string | undefined = undefined;
    let safetyPages = 0;
    let listDenied = false;

    try {
      do {
        const qs = new URLSearchParams({ pageSize: "300" });
        if (pageToken) qs.set("pageToken", pageToken);
        const url = `https://firestore.googleapis.com/v1/projects/${deps.firebaseProjectId}/databases/${deps.firestoreDatabaseId}/documents/${collectionName}?${qs.toString()}`;
        const res = await fetch(url);
        if (!res.ok) {
          if (safetyPages === 0 && (res.status === 401 || res.status === 403)) {
            listDenied = true;
          }
          break;
        }
        const data = (await res.json()) as any;
        if (Array.isArray(data.documents)) {
          allDocs.push(...data.documents);
        }
        pageToken = data.nextPageToken;
        safetyPages++;
      } while (pageToken && safetyPages < 25);

      if (listDenied && allDocs.length === 0) {
        const queryUrl = `https://firestore.googleapis.com/v1/projects/${deps.firebaseProjectId}/databases/${deps.firestoreDatabaseId}/documents:runQuery`;
        const qRes = await fetch(queryUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: collectionName }],
            },
          }),
        });
        if (qRes.ok) {
          const rows = (await qRes.json()) as any[];
          if (Array.isArray(rows)) {
            for (const row of rows) {
              if (row?.document?.name) {
                allDocs.push(row.document);
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn(`[Firestore Paginated Fetch Warning] ${collectionName}:`, err);
    }

    return allDocs;
  }

  function decodeFirestoreValue(v: any): any {
    if (!v || typeof v !== "object") return v;
    if (v.stringValue !== undefined) return v.stringValue;
    if (v.booleanValue !== undefined) return v.booleanValue;
    if (v.integerValue !== undefined) return Number(v.integerValue);
    if (v.doubleValue !== undefined) return Number(v.doubleValue);
    if (v.nullValue !== undefined) return null;
    if (v.arrayValue !== undefined) {
      return (v.arrayValue.values || []).map((item: any) => decodeFirestoreValue(item));
    }
    if (v.mapValue !== undefined) {
      const obj: Record<string, any> = {};
      for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
        obj[k] = decodeFirestoreValue(val);
      }
      return obj;
    }
    return v;
  }

  async function loadSeasonalScheduleContext(): Promise<{
    vaultEnabled: boolean;
    hideSeasonalFromMainShop: boolean;
    activeThemeCount: number;
    inactiveThemeCount: number;
    themes: any[];
  }> {
    let vaultCfg: any = { ...DEFAULT_THEMED_VAULT_CONFIG };
    try {
      const cfgUrl = `https://firestore.googleapis.com/v1/projects/${deps.firebaseProjectId}/databases/${deps.firestoreDatabaseId}/documents/site_settings/seasonal_vault`;
      const res = await fetch(cfgUrl);
      if (res.ok) {
        const docJson = (await res.json()) as any;
        if (docJson?.fields) {
          vaultCfg = {
            ...DEFAULT_THEMED_VAULT_CONFIG,
            ...Object.fromEntries(Object.entries(docJson.fields).map(([k, val]) => [k, decodeFirestoreValue(val)])),
          };
        }
      }
    } catch {
      // keep defaults
    }

    let themes: any[] = [];
    let querySucceeded = false;
    try {
      const themeDocs = await fetchAllFirestoreDocuments("seasonal_themes");
      querySucceeded = true;
      if (themeDocs.length > 0) {
        themes = themeDocs.map((d: any) => {
          const id = d.name ? d.name.split("/").pop() : "theme";
          const decoded: Record<string, any> = { id };
          for (const [k, val] of Object.entries(d.fields || {})) {
            decoded[k] = decodeFirestoreValue(val);
          }
          return decoded;
        });
      }
    } catch {
      // fallback below
    }

    const fromFirestore = themes.length > 0 || (querySucceeded && vaultCfg.hasSeededDefaults === true);
    if (!fromFirestore) {
      themes = DEFAULT_SEASONAL_THEMES.map((t) => ({ ...t }));
    }

    const now = new Date();
    let activeThemeCount = 0;
    let inactiveThemeCount = 0;

    const evaluatedThemes = themes.map((t) => {
      const isWithin = isThemeWithinEventWindow(t, now);
      const isNowActive = vaultCfg.isEnabled !== false && t.isActive !== false && isWithin;
      if (isNowActive) activeThemeCount++;
      else inactiveThemeCount++;
      return {
        ...t,
        _isFromFirestore: fromFirestore,
        _isNowActive: isNowActive,
      };
    });

    return {
      vaultEnabled: vaultCfg.isEnabled !== false,
      hideSeasonalFromMainShop: vaultCfg.hideSeasonalFromMainShop !== false,
      activeThemeCount,
      inactiveThemeCount,
      themes: evaluatedThemes,
    };
  }

  // --- Complete Catalog Aggregator & Expander ---
  async function compileCompleteCatalog(storeUrl: string = "https://fantasyforge.pro"): Promise<{
    parentProducts: any[];
    expandedVariants: NormalizedGmcCatalogItem[];
    sourceBreakdown: {
      baseCount: number;
      livePodCount: number;
      firestoreProductsCount: number;
      firestoreMetaCount: number;
      overrideCount: number;
    };
    seasonalSummary: {
      gatingEnabled: boolean;
      activeWindows: Array<{ id: string; name: string; startDate?: string; endDate?: string }>;
      inactiveWindows: Array<{ id: string; name: string; startDate?: string; endDate?: string }>;
      includedSeasonalParents: number;
      excludedSeasonalParents: number;
      excludedProductNames: string[];
      expiredSeasonalOfferIds: string[];
    };
  }> {
    const vault = loadVault();
    const resolved = getResolvedCredentials(vault);
    const productMap = new Map<string, any>();

    // 1. Live synced POD provider products (Printful + Printify + Gelato) - exclude any mock fallbacks
    let livePodCount = 0;
    try {
      const livePodItems = await deps.getLiveProviderCatalog();
      livePodItems.forEach((p) => {
        if (!p || p.id === undefined || p._isMockFallback) return;
        const id = String(p.id);
        const existing = productMap.get(id) || {};
        livePodCount++;
        productMap.set(id, {
          ...existing,
          ...p,
          id,
          name: p.name || p.title || existing.name || "Fantasy Apparel Item",
          title: p.name || p.title || existing.title || existing.name || "Fantasy Apparel Item",
          price: Number(p.price || p.retail_price || p.startingPrice || existing.price || 24.99),
          image: p.image || p.thumbnail_url || existing.image || "",
          thumbnail_url: p.thumbnail_url || p.image || existing.thumbnail_url || "",
          provider: p.provider || existing.provider || "printful",
        });
      });
    } catch (err) {
      console.warn("[Middleware Catalog] Live POD load notice:", err);
    }

    // 2. Paginated Firestore 'products' collection (all pages, never capped at 20!)
    const fsProducts = await fetchAllFirestoreDocuments("products");
    fsProducts.forEach((docItem: any) => {
      const fields = docItem.fields || {};
      const id = docItem.name ? docItem.name.split("/").pop() : fields.id?.stringValue || "prod";
      const existing = productMap.get(String(id)) || {};

      const rawPrice =
        fields.price?.doubleValue ??
        fields.price?.integerValue ??
        (fields.price?.stringValue ? parseFloat(fields.price.stringValue) : undefined);
      const price =
        typeof rawPrice === "number" && !isNaN(rawPrice) && rawPrice > 0
          ? rawPrice
          : existing.price || 24.99;

      const rawSalePrice =
        fields.sale_price?.doubleValue ??
        fields.sale_price?.integerValue ??
        (fields.sale_price?.stringValue ? parseFloat(fields.sale_price.stringValue) : undefined);
      const sale_price =
        typeof rawSalePrice === "number" && !isNaN(rawSalePrice) && rawSalePrice > 0
          ? rawSalePrice
          : existing.sale_price;

      productMap.set(String(id), {
        ...existing,
        id: String(id),
        name: fields.name?.stringValue || fields.title?.stringValue || existing.name || "Fantasy Apparel Item",
        title: fields.name?.stringValue || fields.title?.stringValue || existing.title || existing.name || "Fantasy Apparel Item",
        description:
          fields.description?.stringValue ||
          fields.details?.stringValue ||
          existing.description ||
          "Official masterwork fantasy merchandise crafted to order by Fantasy Forge Creations.",
        price,
        ...(sale_price ? { sale_price } : {}),
        link: fields.link?.stringValue || existing.link || "",
        image: fields.image?.stringValue || fields.thumbnail_url?.stringValue || existing.image || "",
        thumbnail_url: fields.image?.stringValue || fields.thumbnail_url?.stringValue || existing.image || "",
        category: fields.category?.stringValue || existing.category || "Apparel",
        brand: fields.brand?.stringValue || existing.brand || "Fantasy Forge Creations",
        gtin: fields.gtin?.stringValue ?? existing.gtin ?? "",
        mpn: fields.mpn?.stringValue || fields.sku?.stringValue || existing.mpn || `FFC-${String(id).toUpperCase()}`,
        identifier_exists:
          fields.identifier_exists?.stringValue ??
          (fields.identifier_exists?.booleanValue !== undefined
            ? fields.identifier_exists.booleanValue
              ? "yes"
              : "no"
            : existing.identifier_exists || "no"),
        item_group_id: fields.item_group_id?.stringValue || existing.item_group_id || `FFC-GRP-${id}`,
        condition: fields.condition?.stringValue || existing.condition || "new",
        availability: fields.availability?.stringValue || existing.availability || "in_stock",
        google_product_category:
          fields.google_product_category?.stringValue || existing.google_product_category || "",
        age_group: fields.age_group?.stringValue || existing.age_group || "adult",
        gender: fields.gender?.stringValue || existing.gender || "unisex",
        color: fields.color?.stringValue || existing.color || "Black / Multi",
        size: fields.size?.stringValue || existing.size || "S, M, L, XL, 2XL",
        material: fields.material?.stringValue || existing.material || "100% Airlume Combed Ring-Spun Cotton",
        shipping_weight: fields.shipping_weight?.stringValue || existing.shipping_weight || "8 oz",
        provider: fields.provider?.stringValue || fields.custom_label_0?.stringValue || existing.provider || "printful",
        custom_label_0: fields.custom_label_0?.stringValue || existing.custom_label_0 || existing.provider || "printful",
        googleMerchant:
          fields.googleMerchant?.booleanValue !== undefined
            ? fields.googleMerchant.booleanValue
            : existing.googleMerchant !== false,
        metaShop: fields.metaShop?.booleanValue !== undefined ? fields.metaShop.booleanValue : existing.metaShop,
        tikTokShop: fields.tikTokShop?.booleanValue !== undefined ? fields.tikTokShop.booleanValue : existing.tikTokShop,
        googleAds: fields.googleAds?.booleanValue !== undefined ? fields.googleAds.booleanValue : existing.googleAds,
        publishedChannels: fields.publishedChannels?.mapValue?.fields
          ? {
              googleMerchant: fields.publishedChannels.mapValue.fields.googleMerchant?.booleanValue,
              metaShop: fields.publishedChannels.mapValue.fields.metaShop?.booleanValue,
              tikTokShop: fields.publishedChannels.mapValue.fields.tikTokShop?.booleanValue,
              googleAds: fields.publishedChannels.mapValue.fields.googleAds?.booleanValue,
            }
          : existing.publishedChannels,
      });
    });

    // 4. Paginated Firestore 'product_meta' custom names, prices & rich descriptions
    const fsMeta = await fetchAllFirestoreDocuments("product_meta");
    fsMeta.forEach((docItem: any) => {
      const fields = docItem.fields || {};
      const id = docItem.name ? docItem.name.split("/").pop() : "prod";
      const existing = productMap.get(String(id));
      if (!existing) return;

      const customPriceRaw =
        fields.customPrice?.doubleValue ??
        fields.customPrice?.integerValue ??
        (fields.customPrice?.stringValue ? parseFloat(fields.customPrice.stringValue) : undefined);
      const overridePriceRaw =
        fields.pricingOverride?.mapValue?.fields?.price?.doubleValue ??
        fields.pricingOverride?.mapValue?.fields?.price?.integerValue;
      const finalWebsitePrice =
        typeof customPriceRaw === "number" && !isNaN(customPriceRaw) && customPriceRaw > 0
          ? customPriceRaw
          : typeof overridePriceRaw === "number" && !isNaN(overridePriceRaw) && overridePriceRaw > 0
          ? overridePriceRaw
          : undefined;

      const customName = fields.customName?.stringValue;
      const customDesc = fields.description?.stringValue;

      productMap.set(String(id), {
        ...existing,
        ...(finalWebsitePrice ? { price: finalWebsitePrice } : {}),
        ...(customName ? { name: customName, title: customName } : {}),
        ...(customDesc && customDesc.length >= 10 ? { description: customDesc } : {}),
      });
    });

    // 5. Merge settings/pricing per-product overrides
    try {
      const pricingUrl = `https://firestore.googleapis.com/v1/projects/${deps.firebaseProjectId}/databases/${deps.firestoreDatabaseId}/documents/settings/pricing`;
      const pricingRes = await fetch(pricingUrl);
      if (pricingRes.ok) {
        const pricingDoc = (await pricingRes.json()) as any;
        const overrideMapFields = pricingDoc.fields?.productOverrides?.mapValue?.fields || {};
        Object.entries(overrideMapFields).forEach(([prodId, valObj]: [string, any]) => {
          const existing = productMap.get(String(prodId));
          const pFields = valObj?.mapValue?.fields || {};
          const overrideVal =
            pFields.price?.doubleValue ??
            pFields.price?.integerValue ??
            (pFields.price?.stringValue ? parseFloat(pFields.price.stringValue) : undefined);
          if (existing && typeof overrideVal === "number" && !isNaN(overrideVal) && overrideVal > 0) {
            productMap.set(String(prodId), {
              ...existing,
              price: overrideVal,
            });
          }
        });
      }
    } catch (err) {
      console.warn("[Middleware Catalog] Pricing override read notice:", err);
    }

    // 3. Only use demo base catalog as a last resort if zero live POD items and zero Firestore items exist
    let usedBaseCount = 0;
    if (productMap.size === 0) {
      deps.storeCatalogBase.forEach((prod) => {
        if (prod && prod.id !== undefined) {
          usedBaseCount++;
          productMap.set(String(prod.id), { ...prod });
        }
      });
    }

    // 6. Apply live admin overrides & hydrate authentic size/color variants for every real product
    deps.serverProductOverrides.forEach((override, key) => {
      const existing = productMap.get(key) || {};
      productMap.set(key, { ...existing, ...override, id: key });
    });

    const parentProducts = Array.from(productMap.values()).map((prod) => ({
      ...prod,
      variants: Array.isArray(prod.variants) && prod.variants.length > 0
        ? prod.variants
        : (Array.isArray(prod.sync_variants) ? prod.sync_variants : []),
    }));

    if (deps.hydrateProductsVariants) {
      try {
        await deps.hydrateProductsVariants(parentProducts);
      } catch (err) {
        console.warn("[Middleware Catalog] Real variant hydration warning:", err);
      }
    }

    // Never inject fake Sorcerer/Unsplash mock variants; only fall back to getProductVariants for offline demo items
    if (usedBaseCount > 0) {
      parentProducts.forEach((prod) => {
        if ((!Array.isArray(prod.variants) || prod.variants.length === 0) && prod.id !== undefined) {
          try {
            prod.variants = deps.getProductVariants(String(prod.id));
          } catch {
            prod.variants = [];
          }
        }
      });
    }

    // 6b. Seasonal Limited-Time Event Window Gating (Automatic Inclusion & Removal)
    const seasonalCtx = await loadSeasonalScheduleContext();
    const todayStr = new Date().toISOString().slice(0, 10);

    // Build lookups from product ID / normalized name -> linked seasonal themes
    type LinkedThemeRef = {
      id: string;
      name: string;
      startDate?: string;
      endDate?: string;
      isNowActive: boolean;
      exclusiveOnly: boolean;
    };
    const linkedById = new Map<string, LinkedThemeRef[]>();
    const linkedByName = new Map<string, LinkedThemeRef[]>();

    const registerLink = (map: Map<string, LinkedThemeRef[]>, key: string, ref: LinkedThemeRef) => {
      if (!key) return;
      const list = map.get(key) || [];
      if (!list.some((x) => x.id === ref.id)) list.push(ref);
      map.set(key, list);
    };

    seasonalCtx.themes.forEach((theme) => {
      const ref: LinkedThemeRef = {
        id: String(theme.id),
        name: String(theme.name || theme.id),
        startDate: theme.startDate,
        endDate: theme.endDate,
        isNowActive: Boolean(theme._isNowActive),
        exclusiveOnly: theme.exclusiveOnly !== false,
      };
      if (Array.isArray(theme.productIds)) {
        theme.productIds.forEach((pid: any) => registerLink(linkedById, String(pid).trim(), ref));
      }
      if (Array.isArray(theme.standaloneProducts)) {
        theme.standaloneProducts.forEach((sp: any) => {
          if (sp?.printfulSyncProductId) {
            registerLink(linkedById, String(sp.printfulSyncProductId).trim(), ref);
          }
          if (sp?.id) {
            registerLink(linkedById, String(sp.id).trim(), ref);
          }
          if (sp?.name) {
            registerLink(linkedByName, String(sp.name).trim().toLowerCase(), ref);
          }
        });
      }
    });

    // Optionally add real custom standalone seasonal items created in AdminSeasonalManager
    if (resolved.enableSeasonalSyncGating && resolved.includeCustomSeasonalItems) {
      seasonalCtx.themes.forEach((theme) => {
        if (!theme._isNowActive || !Array.isArray(theme.standaloneProducts)) return;
        theme.standaloneProducts.forEach((sp: any) => {
          if (!sp || !sp.name || sp.inStock === false) return;
          const spImg = String(sp.customImageUrl || sp.thumbnail_url || "");
          // Never auto-publish built-in default stock Unsplash mock placeholders
          if (!theme._isFromFirestore && spImg.includes("images.unsplash.com")) return;
          if (!spImg || spImg.startsWith("data:")) return;

          const linkedId = sp.printfulSyncProductId ? String(sp.printfulSyncProductId).trim() : String(sp.id).trim();
          const alreadyInCatalog = parentProducts.some(
            (p) =>
              String(p.id).trim() === linkedId ||
              String(p.name || "").trim().toLowerCase() === String(sp.name).trim().toLowerCase()
          );
          if (alreadyInCatalog) return;

          parentProducts.push({
            id: String(sp.id),
            name: sp.name,
            title: sp.name,
            description: sp.description || sp.subtitle || `${sp.name} — Limited-time ${theme.name} edition.`,
            price: Number(sp.price) || 27.99,
            image: spImg,
            thumbnail_url: spImg,
            link: `${storeUrl.replace(/\/+$/, "")}/collections/seasonal`,
            category: sp.category || "Seasonal Apparel",
            provider: sp.provider || "printful",
            variants: Array.isArray(sp.variants) ? sp.variants : [],
            isSeasonalOnly: true,
            seasonalThemeId: theme.id,
            seasonalThemeName: theme.name,
            seasonalStartDate: theme.startDate,
            seasonalEndDate: theme.endDate,
            expirationDate: resolveGmcExpirationDate(theme.endDate),
            googleMerchant: true,
          });
        });
      });
    }

    const gatedParentProducts: any[] = [];
    const excludedSeasonalParents: any[] = [];
    let includedSeasonalParentsCount = 0;

    parentProducts.forEach((prod) => {
      if (!resolved.enableSeasonalSyncGating) {
        gatedParentProducts.push(prod);
        return;
      }

      const idKey = String(prod.id || "").trim();
      const nameKey = String(prod.name || prod.title || "").trim().toLowerCase();
      const refs = [
        ...(linkedById.get(idKey) || []),
        ...(linkedByName.get(nameKey) || []),
      ];

      // Check direct product-level seasonal window if present
      const hasProductDates = Boolean(prod.isSeasonalOnly || prod.seasonalThemeId || prod.seasonalStartDate || prod.seasonalEndDate);
      const prodWindowActive =
        (!prod.seasonalStartDate || String(prod.seasonalStartDate).slice(0, 10) <= todayStr) &&
        (!prod.seasonalEndDate || String(prod.seasonalEndDate).slice(0, 10) >= todayStr);

      if (refs.length === 0 && !hasProductDates) {
        gatedParentProducts.push(prod);
        return;
      }

      const activeRefs = refs.filter((r) => r.isNowActive);
      const exclusiveRefs = refs.filter((r) => r.exclusiveOnly && seasonalCtx.hideSeasonalFromMainShop);

      if (activeRefs.length > 0 || (refs.length === 0 && prodWindowActive)) {
        const chosenRef = activeRefs.sort((a, b) => (b.endDate || "").localeCompare(a.endDate || ""))[0];
        const endDate = chosenRef?.endDate || prod.seasonalEndDate;
        const expDate = prod.expirationDate || resolveGmcExpirationDate(endDate);
        includedSeasonalParentsCount++;
        gatedParentProducts.push({
          ...prod,
          seasonalThemeId: chosenRef?.id || prod.seasonalThemeId,
          seasonalThemeName: chosenRef?.name || prod.seasonalThemeName,
          seasonalStartDate: chosenRef?.startDate || prod.seasonalStartDate,
          seasonalEndDate: endDate,
          ...(expDate ? { expirationDate: expDate } : {}),
        });
      } else if (exclusiveRefs.length > 0 || prod.isSeasonalOnly || (prod.seasonalThemeId && !prodWindowActive) || !prodWindowActive) {
        excludedSeasonalParents.push(prod);
      } else {
        // Seasonal theme has exclusiveOnly=false & hideSeasonalFromMainShop=false -> keep as evergreen
        gatedParentProducts.push(prod);
      }
    });

    // Collect offerIds of excluded/expired seasonal items for automatic Merchant API cleanup
    const expiredSeasonalOfferIds: string[] = [];
    excludedSeasonalParents.forEach((p) => {
      expandProductToGmcVariants(p, storeUrl, { shippingRules: resolved.gmcShippingRules }).forEach((v) => {
        expiredSeasonalOfferIds.push(v.offerId);
      });
    });

    // 7. Expand all active GMC products into distinct size/color SKUs sharing item_group_id
    const expandedVariants: NormalizedGmcCatalogItem[] = [];
    gatedParentProducts
      .filter((p) => p.googleMerchant !== false && p.publishedChannels?.googleMerchant !== false)
      .forEach((p) => {
        expandedVariants.push(...expandProductToGmcVariants(p, storeUrl, { shippingRules: resolved.gmcShippingRules }));
      });

    return {
      parentProducts: gatedParentProducts,
      expandedVariants,
      sourceBreakdown: {
        baseCount: usedBaseCount,
        livePodCount,
        firestoreProductsCount: fsProducts.length,
        firestoreMetaCount: fsMeta.length,
        overrideCount: deps.serverProductOverrides.size,
      },
      seasonalSummary: {
        gatingEnabled: resolved.enableSeasonalSyncGating,
        activeWindows: seasonalCtx.themes
          .filter((t) => t._isNowActive)
          .map((t) => ({ id: t.id, name: t.name, startDate: t.startDate, endDate: t.endDate })),
        inactiveWindows: seasonalCtx.themes
          .filter((t) => !t._isNowActive)
          .map((t) => ({ id: t.id, name: t.name, startDate: t.startDate, endDate: t.endDate })),
        includedSeasonalParents: includedSeasonalParentsCount,
        excludedSeasonalParents: excludedSeasonalParents.length,
        excludedProductNames: excludedSeasonalParents.map((p) => String(p.name || p.title || p.id)).slice(0, 20),
        expiredSeasonalOfferIds,
      },
    };
  }

  // --- GMC & POD Persistence Logs (Dual Firestore + Local JSON backup) ---
  async function appendGmcLog(entry: GmcSyncLogEntry) {
    const cleanEntry = stripUndefinedDeep(entry);
    const localLogs = readJsonFile<GmcSyncLogEntry[]>(GMC_LOGS_FILE, []);
    localLogs.unshift(cleanEntry);
    writeJsonFile(GMC_LOGS_FILE, localLogs.slice(0, 100));

    try {
      const db = deps.getDb();
      if (db) {
        await fsSetDoc(fsDoc(db, "gmc_sync_logs", cleanEntry.id), cleanEntry);
      }
    } catch (err) {
      console.warn("[GMC Log Firestore Write Notice]:", err);
    }
  }

  async function loadGmcLogs(maxCount = 40): Promise<GmcSyncLogEntry[]> {
    const localLogs = readJsonFile<GmcSyncLogEntry[]>(GMC_LOGS_FILE, []);
    try {
      const db = deps.getDb();
      if (db) {
        const q = fsQuery(fsCollection(db, "gmc_sync_logs"), fsOrderBy("timestamp", "desc"), fsLimit(maxCount));
        const snap = await fsGetDocs(q);
        if (!snap.empty) {
          const fsLogs = snap.docs.map((d) => d.data() as GmcSyncLogEntry);
          const merged = new Map<string, GmcSyncLogEntry>();
          [...fsLogs, ...localLogs].forEach((item) => {
            if (item && item.id) merged.set(item.id, item);
          });
          return Array.from(merged.values())
            .sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""))
            .slice(0, maxCount);
        }
      }
    } catch {
      // Fallback to local durable logs
    }
    return localLogs.slice(0, maxCount);
  }

  async function appendPodLog(entry: PodDispatchLogEntry) {
    const cleanEntry = stripUndefinedDeep(entry);
    const localLogs = readJsonFile<PodDispatchLogEntry[]>(POD_LOGS_FILE, []);
    const existingIdx = localLogs.findIndex((l) => l.id === cleanEntry.id);
    if (existingIdx >= 0) {
      localLogs[existingIdx] = cleanEntry;
    } else {
      localLogs.unshift(cleanEntry);
    }
    writeJsonFile(POD_LOGS_FILE, localLogs.slice(0, 150));

    try {
      const db = deps.getDb();
      if (db) {
        await fsSetDoc(fsDoc(db, "pod_order_logs", cleanEntry.id), cleanEntry, { merge: true });
      }
    } catch (err) {
      console.warn("[POD Log Firestore Write Notice]:", err);
    }
  }

  async function loadPodLogs(maxCount = 50): Promise<PodDispatchLogEntry[]> {
    const localLogs = readJsonFile<PodDispatchLogEntry[]>(POD_LOGS_FILE, []);
    try {
      const db = deps.getDb();
      if (db) {
        const q = fsQuery(fsCollection(db, "pod_order_logs"), fsOrderBy("timestamp", "desc"), fsLimit(maxCount));
        const snap = await fsGetDocs(q);
        if (!snap.empty) {
          const fsLogs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as PodDispatchLogEntry));
          const merged = new Map<string, PodDispatchLogEntry>();
          [...fsLogs, ...localLogs].forEach((item) => {
            if (item && item.id) merged.set(item.id, item);
          });
          return Array.from(merged.values())
            .sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""))
            .slice(0, maxCount);
        }
      }
    } catch {
      // Fallback to local durable logs
    }
    return localLogs.slice(0, maxCount);
  }

  async function loadRoutingRules(): Promise<PodRoutingRule[]> {
    try {
      const db = deps.getDb();
      if (db) {
        const snap = await fsGetDoc(fsDoc(db, "settings", "pod_routing_rules"));
        if (snap.exists()) {
          const data = snap.data() as any;
          if (Array.isArray(data.rules) && data.rules.length > 0) {
            return data.rules;
          }
        }
      }
    } catch (err) {
      console.warn("[POD Rules Firestore Load Notice]:", err);
    }
    const localRules = readJsonFile<{ rules?: PodRoutingRule[] }>(RULES_FILE, {});
    return Array.isArray(localRules.rules) && localRules.rules.length > 0
      ? localRules.rules
      : DEFAULT_POD_ROUTING_RULES;
  }

  async function saveRoutingRulesServer(rules: PodRoutingRule[]) {
    const cleanRules = stripUndefinedDeep(rules);
    writeJsonFile(RULES_FILE, { rules: cleanRules, updatedAt: new Date().toISOString() });
    try {
      const db = deps.getDb();
      if (db) {
        await fsSetDoc(
          fsDoc(db, "settings", "pod_routing_rules"),
          { rules: cleanRules, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn("[POD Rules Firestore Save Notice]:", err);
    }
  }

  // --- SFTP Batch Feed Runner ---
  async function runFullSftpSync(
    triggerLabel: string = "manual",
    storeUrl: string = "https://fantasyforge.pro"
  ): Promise<{
    success: boolean;
    simulated?: boolean;
    message: string;
    log: GmcSyncLogEntry;
  }> {
    const vault = loadVault();
    const resolved = getResolvedCredentials(vault);
    const catalog = await compileCompleteCatalog(storeUrl);

    const feedContent =
      resolved.sftpFormat === "tsv"
        ? generateGoogleMerchantTsv(catalog.parentProducts, storeUrl, true, resolved.gmcShippingRules)
        : generateGoogleMerchantXml(catalog.parentProducts, storeUrl, true, resolved.gmcShippingRules);
    const feedBuffer = Buffer.from(feedContent, "utf8");
    const remoteFile = resolved.sftpRemoteFilename.startsWith("/")
      ? resolved.sftpRemoteFilename
      : `/${resolved.sftpRemoteFilename}`;

    if (!resolved.sftpUsername || (!resolved.sftpPassword && !resolved.sftpPrivateKey)) {
      const logEntry: GmcSyncLogEntry = {
        id: `gmc_sftp_${Date.now()}`,
        action: `SFTP Feed Compiled (${triggerLabel}) - SFTP Auth Required`,
        mode: "sftp_batch",
        merchantId: resolved.merchantId,
        offerId: "FULL_CATALOG",
        totalParentProducts: catalog.parentProducts.length,
        totalVariantSkus: catalog.expandedVariants.length,
        syncedCount: 0,
        skippedCount: 0,
        bytesTransferred: feedBuffer.byteLength,
        remotePath: `${resolved.sftpHost}:${resolved.sftpPort}${remoteFile}`,
        status: "simulated",
        message: `Generated complete catalog feed (${catalog.parentProducts.length} parent items -> ${catalog.expandedVariants.length} expanded variant SKUs, ${(feedBuffer.byteLength / 1024).toFixed(1)} KB). Enter SFTP Username & Password/SSH Key in Credentials Vault to transmit to ${resolved.sftpHost}:${resolved.sftpPort}.`,
        timestamp: new Date().toISOString(),
      };
      await appendGmcLog(logEntry);
      return { success: false, simulated: true, message: logEntry.message, log: logEntry };
    }

    const sftp = new SftpClient();
    try {
      await sftp.connect({
        host: resolved.sftpHost,
        port: resolved.sftpPort,
        username: resolved.sftpUsername,
        ...(resolved.sftpPassword ? { password: resolved.sftpPassword } : {}),
        ...(resolved.sftpPrivateKey ? { privateKey: resolved.sftpPrivateKey } : {}),
        readyTimeout: 15000,
      });

      await sftp.put(feedBuffer, remoteFile);

      vault.lastSftpSyncAt = new Date().toISOString();
      vault.lastSyncedSchemaVersion = CURRENT_FEED_SCHEMA_VERSION;
      vault.lastSyncedVariantCount = catalog.expandedVariants.length;
      vault.lastSyncedShippingSignature = getShippingRulesSignature(resolved.gmcShippingRules);
      saveVault(vault);

      const seasonalNote =
        catalog.seasonalSummary.excludedSeasonalParents > 0 || catalog.seasonalSummary.includedSeasonalParents > 0
          ? ` (Seasonal: ${catalog.seasonalSummary.includedSeasonalParents} active included, ${catalog.seasonalSummary.excludedSeasonalParents} off-season removed).`
          : ".";

      const logEntry: GmcSyncLogEntry = {
        id: `gmc_sftp_${Date.now()}`,
        action: `SFTP Full Catalog Upload (${triggerLabel})`,
        mode: "sftp_batch",
        merchantId: resolved.merchantId,
        offerId: "FULL_CATALOG",
        totalParentProducts: catalog.parentProducts.length,
        totalVariantSkus: catalog.expandedVariants.length,
        syncedCount: catalog.expandedVariants.length,
        failedCount: 0,
        bytesTransferred: feedBuffer.byteLength,
        remotePath: `${resolved.sftpHost}:${resolved.sftpPort}${remoteFile}`,
        status: "success",
        message: `Uploaded ${catalog.expandedVariants.length} expanded variant SKUs across ${catalog.parentProducts.length} parent products (${(feedBuffer.byteLength / 1024).toFixed(1)} KB) to ${resolved.sftpHost}:${resolved.sftpPort}${remoteFile}${seasonalNote}`,
        timestamp: new Date().toISOString(),
      };
      await appendGmcLog(logEntry);
      return { success: true, message: logEntry.message, log: logEntry };
    } catch (err: any) {
      const logEntry: GmcSyncLogEntry = {
        id: `gmc_sftp_${Date.now()}`,
        action: `SFTP Full Catalog Upload (${triggerLabel})`,
        mode: "sftp_batch",
        merchantId: resolved.merchantId,
        offerId: "FULL_CATALOG",
        totalParentProducts: catalog.parentProducts.length,
        totalVariantSkus: catalog.expandedVariants.length,
        syncedCount: 0,
        failedCount: catalog.expandedVariants.length,
        bytesTransferred: feedBuffer.byteLength,
        remotePath: `${resolved.sftpHost}:${resolved.sftpPort}${remoteFile}`,
        status: "error",
        message: `SFTP upload failed: ${err?.message || String(err)}`,
        errors: [err?.message || String(err)],
        timestamp: new Date().toISOString(),
      };
      await appendGmcLog(logEntry);
      return { success: false, message: logEntry.message, log: logEntry };
    } finally {
      await sftp.end().catch(() => null);
    }
  }

  // --- Background Cron & Auto-Reconciliation Scheduler for SFTP Full-Catalog Sync ---
  async function runReconciliationCheck() {
    if (isScheduledSyncRunning) return;
    const vault = loadVault();
    const resolved = getResolvedCredentials(vault);
    if (!resolved.sftpUsername || (!resolved.sftpPassword && !resolved.sftpPrivateKey)) return;

    const hours = Number(vault.sftpScheduleHours || 0);
    const currentShipSig = getShippingRulesSignature(resolved.gmcShippingRules);
    const schemaOrShippingDrift =
      vault.lastSyncedSchemaVersion !== CURRENT_FEED_SCHEMA_VERSION ||
      vault.lastSyncedShippingSignature !== currentShipSig;

    const lastRunMs = vault.lastSftpSyncAt ? Date.parse(vault.lastSftpSyncAt) : 0;
    const intervalMs = hours * 3600 * 1000;
    const intervalDue = hours > 0 && (!lastRunMs || Date.now() - lastRunMs >= intervalMs);

    let catalogDrift = false;
    if (!schemaOrShippingDrift && !intervalDue && hours > 0) {
      try {
        const snap = await compileCompleteCatalog();
        if (
          typeof vault.lastSyncedVariantCount === "number" &&
          snap.expandedVariants.length !== vault.lastSyncedVariantCount
        ) {
          catalogDrift = true;
        }
      } catch {
        // non-fatal check
      }
    }

    if (schemaOrShippingDrift || catalogDrift || intervalDue) {
      const reason = schemaOrShippingDrift
        ? "shipping_schema_upgrade"
        : catalogDrift
        ? "catalog_or_seasonal_drift"
        : `scheduled_${hours}h`;
      isScheduledSyncRunning = true;
      try {
        console.log(`[GMC SFTP Auto-Reconcile] Triggering upload (${reason})...`);
        await runFullSftpSync(reason);
      } finally {
        isScheduledSyncRunning = false;
      }
    }
  }

  function startSftpScheduler() {
    if (sftpSchedulerTimer) clearInterval(sftpSchedulerTimer);
    setTimeout(() => {
      runReconciliationCheck().catch(() => null);
    }, 15 * 1000);
    sftpSchedulerTimer = setInterval(() => {
      runReconciliationCheck().catch(() => null);
    }, 10 * 60 * 1000);
  }
  startSftpScheduler();

  // --- Single Leg Dispatcher to Printful / Printify / Gelato ---
  async function dispatchSingleProviderLeg(
    provider: PodProvider,
    orderId: string,
    payload: any,
    itemCount: number,
    resolved: ReturnType<typeof getResolvedCredentials>,
    dryRunOverride?: boolean
  ): Promise<PodDispatchProviderResult> {
    const useDryRun = dryRunOverride !== undefined ? dryRunOverride : resolved.isDryRunMode;
    const nowIso = new Date().toISOString();

    if (provider === "printful") {
      const endpoint = "https://api.printful.com/orders";
      if (useDryRun || !resolved.printfulApiKey) {
        return {
          provider,
          status: "simulated",
          remoteOrderId: `SIM_PF_${Math.floor(100000 + Math.random() * 900000)}`,
          remoteStatus: "dry_run",
          endpoint,
          itemCount,
          payload,
          attemptedAt: nowIso,
          responseSnippet: {
            note: useDryRun
              ? "Dry-Run Mode active; payload validated without external Printful charge."
              : "Printful API key not configured; stored validated payload.",
          },
        };
      }

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resolved.printfulApiKey}`,
            "Content-Type": "application/json",
            ...(resolved.printfulStoreId ? { "X-PF-Store-Id": resolved.printfulStoreId } : {}),
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as any;
        if (res.ok) {
          return {
            provider,
            status: "dispatched",
            remoteOrderId: String(data.result?.id || data.data?.id || data.id || ""),
            remoteStatus: data.result?.status || data.status || "draft",
            endpoint,
            itemCount,
            payload,
            responseSnippet: data.result || data,
            attemptedAt: nowIso,
          };
        }

        // Try v2 fallback if v1 returns 404/400
        const v2Endpoint = "https://api.printful.com/v2/orders";
        const v2Res = await fetch(v2Endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resolved.printfulApiKey}`,
            "Content-Type": "application/json",
            ...(resolved.printfulStoreId ? { "X-PF-Store-Id": resolved.printfulStoreId } : {}),
          },
          body: JSON.stringify({ source: "api", ...payload }),
        });
        const v2Data = (await v2Res.json().catch(() => ({}))) as any;
        if (v2Res.ok) {
          return {
            provider,
            status: "dispatched",
            remoteOrderId: String(v2Data.data?.id || v2Data.result?.id || ""),
            remoteStatus: v2Data.data?.status || "draft",
            endpoint: v2Endpoint,
            itemCount,
            payload,
            responseSnippet: v2Data.data || v2Data,
            attemptedAt: nowIso,
          };
        }

        return {
          provider,
          status: "failed",
          endpoint,
          itemCount,
          payload,
          error: v2Data?.error?.message || data?.error?.message || data?.result || `Printful HTTP ${res.status}`,
          responseSnippet: v2Data || data,
          attemptedAt: nowIso,
        };
      } catch (err: any) {
        return {
          provider,
          status: "failed",
          endpoint,
          itemCount,
          payload,
          error: err?.message || String(err),
          attemptedAt: nowIso,
        };
      }
    }

    if (provider === "printify") {
      const shopId = resolved.printifyShopId;
      const endpoint = shopId
        ? `https://api.printify.com/v1/shops/${shopId}/orders.json`
        : "https://api.printify.com/v1/shops/{shop_id}/orders.json";

      if (useDryRun || !resolved.printifyApiKey) {
        return {
          provider,
          status: "simulated",
          remoteOrderId: `SIM_PY_${Math.floor(100000 + Math.random() * 900000)}`,
          remoteStatus: "dry_run",
          endpoint,
          itemCount,
          payload,
          attemptedAt: nowIso,
          responseSnippet: {
            note: useDryRun
              ? "Dry-Run Mode active; Printify order payload validated."
              : "Printify API key not configured; stored validated payload.",
          },
        };
      }

      try {
        let targetShopId = shopId;
        if (!targetShopId) {
          const shopsRes = await fetch("https://api.printify.com/v1/shops.json", {
            headers: { Authorization: `Bearer ${resolved.printifyApiKey}` },
          });
          if (shopsRes.ok) {
            const shopsData = (await shopsRes.json()) as any;
            const list = Array.isArray(shopsData) ? shopsData : shopsData.data || [];
            if (list.length > 0) targetShopId = String(list[0].id);
          }
        }
        if (!targetShopId) {
          return {
            provider,
            status: "failed",
            endpoint,
            itemCount,
            payload,
            error: "No active Printify shop ID resolved. Configure Printify Shop ID in Credentials Vault.",
            attemptedAt: nowIso,
          };
        }

        const resolvedEndpoint = `https://api.printify.com/v1/shops/${targetShopId}/orders.json`;
        const res = await fetch(resolvedEndpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resolved.printifyApiKey}`,
            "Content-Type": "application/json",
            "User-Agent": "FantasyForge-Middleware/1.0",
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as any;
        if (res.ok) {
          return {
            provider,
            status: "dispatched",
            remoteOrderId: String(data.id || ""),
            remoteStatus: data.status || "on-hold",
            endpoint: resolvedEndpoint,
            itemCount,
            payload,
            responseSnippet: data,
            attemptedAt: nowIso,
          };
        }
        return {
          provider,
          status: "failed",
          endpoint: resolvedEndpoint,
          itemCount,
          payload,
          error: data?.message || data?.errors?.reason || `Printify HTTP ${res.status}`,
          responseSnippet: data,
          attemptedAt: nowIso,
        };
      } catch (err: any) {
        return {
          provider,
          status: "failed",
          endpoint,
          itemCount,
          payload,
          error: err?.message || String(err),
          attemptedAt: nowIso,
        };
      }
    }

    // Gelato API v4 (with v1 fallback if required)
    const gelatoV4Url = "https://order.gelatoapis.com/v4/orders";
    if (useDryRun || !resolved.gelatoApiKey) {
      return {
        provider: "gelato",
        status: "simulated",
        remoteOrderId: `SIM_GL_${Math.floor(100000 + Math.random() * 900000)}`,
        remoteStatus: "dry_run",
        endpoint: gelatoV4Url,
        itemCount,
        payload,
        attemptedAt: nowIso,
        responseSnippet: {
          note: useDryRun
            ? "Dry-Run Mode active; Gelato v4 payload validated."
            : "Gelato API key not configured; stored validated payload.",
        },
      };
    }

    const keys = resolved.gelatoCandidateKeys.length > 0 ? resolved.gelatoCandidateKeys : [resolved.gelatoApiKey];
    let lastError = "Gelato dispatch failed";
    let lastData: any = {};

    for (const key of keys) {
      try {
        const res = await fetch(gelatoV4Url, {
          method: "POST",
          headers: {
            "X-API-KEY": key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as any;
        if (res.ok) {
          return {
            provider: "gelato",
            status: "dispatched",
            remoteOrderId: String(data.id || data.orderId || ""),
            remoteStatus: data.fulfillmentStatus || data.status || "created",
            endpoint: gelatoV4Url,
            itemCount,
            payload,
            responseSnippet: data,
            attemptedAt: nowIso,
          };
        }
        lastData = data;
        lastError = data?.message || data?.details || `Gelato HTTP ${res.status}`;
      } catch (err: any) {
        lastError = err?.message || String(err);
      }
    }

    return {
      provider: "gelato",
      status: "failed",
      endpoint: gelatoV4Url,
      itemCount,
      payload,
      error: lastError,
      responseSnippet: lastData,
      attemptedAt: nowIso,
    };
  }

  // --- Shared Smart POD Order Routing & Dispatch Service ---
  async function executeSmartPodOrderRouting(params: {
    orderId: string;
    lineItems: OrderLineItem[];
    recipient: ShippingAddress;
    source: string;
    rulesOverride?: PodRoutingRule[];
    dryRun?: boolean;
  }): Promise<PodDispatchLogEntry> {
    const vault = loadVault();
    const resolved = getResolvedCredentials(vault);
    const activeRules = params.rulesOverride || (await loadRoutingRules());

    const routingResult = routeOrder(params.orderId, params.lineItems, params.recipient, activeRules);
    const providerResults: Partial<Record<PodProvider, PodDispatchProviderResult>> = {};

    const providers: PodProvider[] = ["printful", "printify", "gelato"];
    for (const provider of providers) {
      const batchPayload = routingResult.batchPayloadsByProvider[provider];
      const legDecisions = routingResult.groupedByProvider[provider];
      if (!batchPayload || legDecisions.length === 0) continue;

      const legRes = await dispatchSingleProviderLeg(
        provider,
        params.orderId,
        batchPayload,
        legDecisions.length,
        resolved,
        params.dryRun
      );
      providerResults[provider] = legRes;
    }

    const statuses = Object.values(providerResults).map((r) => r?.status);
    let overallStatus: PodDispatchLogEntry["overallStatus"] = "simulated";
    if (statuses.some((s) => s === "failed") && statuses.some((s) => s === "dispatched")) {
      overallStatus = "partial";
    } else if (statuses.some((s) => s === "failed")) {
      overallStatus = "failed";
    } else if (statuses.some((s) => s === "dispatched")) {
      overallStatus = "dispatched";
    }

    const logEntry: PodDispatchLogEntry = {
      id: `pod_${params.orderId.replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now()}`,
      orderId: params.orderId,
      source: params.source,
      recipient: routingResult.recipient,
      itemCount: params.lineItems.length,
      decisions: routingResult.decisions.map((d) => ({
        lineItemId: d.lineItemId,
        itemName: d.itemName,
        sku: d.sku,
        quantity: d.quantity,
        assignedProvider: d.assignedProvider,
        fallbackProvider: d.fallbackProvider,
        matchedRuleId: d.matchedRuleId,
        matchedRuleName: d.matchedRuleName,
        confidence: d.confidence,
        reason: d.reason,
        status: providerResults[d.assignedProvider]?.status || d.status,
      })),
      providerResults,
      overallStatus,
      timestamp: new Date().toISOString(),
    };

    await appendPodLog(logEntry);
    return logEntry;
  }

  // --- Admin Auth Guard Helper ---
  async function requireAdmin(req: express.Request, res: express.Response): Promise<boolean> {
    const auth = await deps.verifyAdminAuth(req);
    if (!auth.ok) {
      res.status(401).json({ error: auth.error || "Unauthorized" });
      return false;
    }
    return true;
  }

  // ===========================================================================
  // ADMIN MIDDLEWARE ROUTES (Protected by verifyAdminAuth)
  // ===========================================================================

  deps.app.get("/api/admin/middleware/overview", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const vault = loadVault();
      const resolved = getResolvedCredentials(vault);
      const catalog = await compileCompleteCatalog();

      let readyCount = 0;
      let warningCount = 0;
      let errorCount = 0;
      catalog.expandedVariants.forEach((v) => {
        if (v.validation.status === "ready") readyCount++;
        else if (v.validation.status === "warning") warningCount++;
        else errorCount++;
      });

      const [gmcLogs, podLogs, rules] = await Promise.all([loadGmcLogs(15), loadPodLogs(15), loadRoutingRules()]);

      return res.json({
        success: true,
        catalogStats: {
          totalParentProducts: catalog.parentProducts.length,
          totalExpandedVariants: catalog.expandedVariants.length,
          readyCount,
          warningCount,
          errorCount,
          sourceBreakdown: catalog.sourceBreakdown,
        },
        seasonalSummary: catalog.seasonalSummary,
        syncStatus: {
          merchantId: resolved.merchantId,
          hasServiceAccount: Boolean(resolved.serviceAccountJson),
          hasSftpAuth: Boolean(resolved.sftpUsername && (resolved.sftpPassword || resolved.sftpPrivateKey)),
          sftpHost: resolved.sftpHost,
          sftpPort: resolved.sftpPort,
          sftpFormat: resolved.sftpFormat,
          sftpScheduleHours: resolved.sftpScheduleHours,
          enableSeasonalSyncGating: resolved.enableSeasonalSyncGating,
          includeCustomSeasonalItems: resolved.includeCustomSeasonalItems,
          gmcShippingRules: resolved.gmcShippingRules,
          lastSftpSyncAt: vault.lastSftpSyncAt || null,
          lastApiSyncAt: vault.lastApiSyncAt || null,
        },
        podStatus: {
          isDryRunMode: resolved.isDryRunMode,
          configuredProviders: {
            printful: Boolean(resolved.printfulApiKey),
            printify: Boolean(resolved.printifyApiKey),
            gelato: Boolean(resolved.gelatoApiKey),
          },
          activeRulesCount: rules.filter((r) => r.isActive).length,
          recentDispatches: podLogs.slice(0, 5).length,
        },
        recentGmcLogs: gmcLogs,
      });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to load middleware overview", details: err?.message });
    }
  });

  deps.app.get("/api/admin/middleware/catalog-audit", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const catalog = await compileCompleteCatalog();
      const filterStatus = String(req.query.status || "all");
      const q = String(req.query.q || "").toLowerCase().trim();
      const limit = Math.min(500, Math.max(10, Number(req.query.limit || 250)));

      let items = catalog.expandedVariants;
      if (filterStatus !== "all") {
        items = items.filter((i) => i.validation.status === filterStatus);
      }
      if (q) {
        items = items.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.offerId.toLowerCase().includes(q) ||
            i.itemGroupId.toLowerCase().includes(q) ||
            i.provider.toLowerCase().includes(q)
        );
      }

      return res.json({
        success: true,
        totalParentProducts: catalog.parentProducts.length,
        totalExpandedVariants: catalog.expandedVariants.length,
        filteredCount: items.length,
        items: items.slice(0, limit),
      });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to audit GMC catalog", details: err?.message });
    }
  });

  deps.app.post("/api/admin/middleware/fix-product-attribute", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const { parentId, updates } = req.body || {};
      if (!parentId || !updates || typeof updates !== "object") {
        return res.status(400).json({ error: "parentId and updates object are required." });
      }
      const existing = deps.serverProductOverrides.get(String(parentId)) || {};
      const merged = { ...existing, ...updates, id: String(parentId) };
      deps.serverProductOverrides.set(String(parentId), merged);

      try {
        const db = deps.getDb();
        if (db) {
          await fsSetDoc(
            fsDoc(db, "products", String(parentId)),
            stripUndefinedDeep({ ...merged, updatedAt: new Date().toISOString() }),
            { merge: true }
          );
        }
      } catch (err) {
        console.warn("[Fix Product Firestore Notice]:", err);
      }

      return res.json({ success: true, parentId, updated: merged });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to update product attributes", details: err?.message });
    }
  });

  deps.app.get("/api/admin/middleware/credentials", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const vault = loadVault();
    const resolved = getResolvedCredentials(vault);
    let saEmail = "";
    if (resolved.serviceAccountJson) {
      try {
        saEmail = JSON.parse(resolved.serviceAccountJson).client_email || "";
      } catch {
        saEmail = "";
      }
    }

    return res.json({
      success: true,
      credentials: {
        gmcMerchantId: resolved.merchantId,
        gmcDataSourceId: resolved.dataSourceId,
        hasServiceAccountJson: Boolean(resolved.serviceAccountJson),
        serviceAccountEmail: saEmail,
        sftpHost: resolved.sftpHost,
        sftpPort: resolved.sftpPort,
        sftpUsername: resolved.sftpUsername,
        hasSftpPassword: Boolean(resolved.sftpPassword),
        sftpPasswordMasked: maskSecret(resolved.sftpPassword),
        hasSftpPrivateKey: Boolean(resolved.sftpPrivateKey),
        sftpRemoteFilename: resolved.sftpRemoteFilename,
        sftpFormat: resolved.sftpFormat,
        sftpScheduleHours: resolved.sftpScheduleHours,
        lastSftpSyncAt: vault.lastSftpSyncAt || "",
        lastApiSyncAt: vault.lastApiSyncAt || "",
        hasPrintfulApiKey: Boolean(resolved.printfulApiKey),
        printfulApiKeyMasked: maskSecret(resolved.printfulApiKey),
        printfulStoreId: resolved.printfulStoreId,
        hasPrintifyApiKey: Boolean(resolved.printifyApiKey),
        printifyApiKeyMasked: maskSecret(resolved.printifyApiKey),
        printifyShopId: resolved.printifyShopId,
        hasGelatoApiKey: Boolean(resolved.gelatoApiKey),
        gelatoApiKeyMasked: maskSecret(resolved.gelatoApiKey),
        gelatoStoreId: resolved.gelatoStoreId,
        hasGenericWebhookSecret: Boolean(vault.encryptedGenericWebhookSecret),
        isDryRunMode: resolved.isDryRunMode,
        enableSeasonalSyncGating: resolved.enableSeasonalSyncGating,
        includeCustomSeasonalItems: resolved.includeCustomSeasonalItems,
        gmcShippingRules: resolved.gmcShippingRules,
      },
    });
  });

  deps.app.post("/api/admin/middleware/credentials", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const body = req.body || {};
      const vault = loadVault();

      if (body.gmcMerchantId !== undefined) vault.gmcMerchantId = String(body.gmcMerchantId).trim();
      if (body.gmcDataSourceId !== undefined) vault.gmcDataSourceId = String(body.gmcDataSourceId).trim();
      if (body.serviceAccountJson && String(body.serviceAccountJson).trim().startsWith("{")) {
        vault.encryptedServiceAccountJson = deps.encryptSecret(String(body.serviceAccountJson).trim());
        cachedGoogleToken = null;
      }

      if (body.sftpHost !== undefined) vault.sftpHost = String(body.sftpHost).trim() || "partnerupload.google.com";
      if (body.sftpPort !== undefined) vault.sftpPort = Number(body.sftpPort) || 19321;
      if (body.sftpUsername !== undefined) vault.sftpUsername = String(body.sftpUsername).trim();
      if (body.sftpPassword && !String(body.sftpPassword).startsWith("••••")) {
        vault.encryptedSftpPassword = deps.encryptSecret(String(body.sftpPassword));
      }
      if (body.sftpPrivateKey && String(body.sftpPrivateKey).includes("PRIVATE KEY")) {
        vault.encryptedSftpPrivateKey = deps.encryptSecret(String(body.sftpPrivateKey).trim());
      }
      if (body.sftpRemoteFilename !== undefined) {
        vault.sftpRemoteFilename = String(body.sftpRemoteFilename).trim() || "fantasyforge-catalog.xml";
      }
      if (body.sftpFormat === "xml" || body.sftpFormat === "tsv") {
        vault.sftpFormat = body.sftpFormat;
      }
      if (body.sftpScheduleHours !== undefined) {
        vault.sftpScheduleHours = Math.max(0, Number(body.sftpScheduleHours) || 0);
      }

      if (body.printfulApiKey && !String(body.printfulApiKey).startsWith("••••")) {
        vault.encryptedPrintfulApiKey = deps.encryptSecret(String(body.printfulApiKey).trim());
      }
      if (body.printfulStoreId !== undefined) vault.printfulStoreId = String(body.printfulStoreId).trim();

      if (body.printifyApiKey && !String(body.printifyApiKey).startsWith("••••")) {
        vault.encryptedPrintifyApiKey = deps.encryptSecret(String(body.printifyApiKey).trim());
      }
      if (body.printifyShopId !== undefined) vault.printifyShopId = String(body.printifyShopId).trim();

      if (body.gelatoApiKey && !String(body.gelatoApiKey).startsWith("••••")) {
        vault.encryptedGelatoApiKey = deps.encryptSecret(String(body.gelatoApiKey).trim());
      }
      if (body.gelatoStoreId !== undefined) vault.gelatoStoreId = String(body.gelatoStoreId).trim();

      if (body.genericWebhookSecret && !String(body.genericWebhookSecret).startsWith("••••")) {
        vault.encryptedGenericWebhookSecret = deps.encryptSecret(String(body.genericWebhookSecret).trim());
      }
      if (typeof body.isDryRunMode === "boolean") {
        vault.isDryRunMode = body.isDryRunMode;
      }
      if (typeof body.enableSeasonalSyncGating === "boolean") {
        vault.enableSeasonalSyncGating = body.enableSeasonalSyncGating;
      }
      if (typeof body.includeCustomSeasonalItems === "boolean") {
        vault.includeCustomSeasonalItems = body.includeCustomSeasonalItems;
      }
      const prevShipSig = getShippingRulesSignature(vault.gmcShippingRules || DEFAULT_GMC_SHIPPING_RULES);
      if (Array.isArray(body.gmcShippingRules)) {
        const cleanedRules = body.gmcShippingRules
          .filter((r: any) => r && String(r.country || "").trim().length === 2)
          .map((r: any) => ({
            country: String(r.country).trim().toUpperCase(),
            service: String(r.service || "Standard").trim() || "Standard",
            price: Math.max(0, Number(r.price) || 0),
            currency: String(r.currency || "USD").trim().toUpperCase() || "USD",
            minHandlingTime: r.minHandlingTime !== undefined ? Number(r.minHandlingTime) : 1,
            maxHandlingTime: r.maxHandlingTime !== undefined ? Number(r.maxHandlingTime) : 3,
            minTransitTime: r.minTransitTime !== undefined ? Number(r.minTransitTime) : (String(r.country).trim().toUpperCase() === "US" ? 3 : 5),
            maxTransitTime: r.maxTransitTime !== undefined ? Number(r.maxTransitTime) : (String(r.country).trim().toUpperCase() === "US" ? 7 : 10),
          }));
        vault.gmcShippingRules = cleanedRules.length > 0 ? cleanedRules : DEFAULT_GMC_SHIPPING_RULES;
      }

      saveVault(vault);
      const nextShipSig = getShippingRulesSignature(vault.gmcShippingRules || DEFAULT_GMC_SHIPPING_RULES);
      const resolvedAfter = getResolvedCredentials(vault);
      const canAutoUpload = Boolean(resolvedAfter.sftpUsername && (resolvedAfter.sftpPassword || resolvedAfter.sftpPrivateKey));
      if (canAutoUpload && (prevShipSig !== nextShipSig || typeof body.enableSeasonalSyncGating === "boolean")) {
        runFullSftpSync("shipping_or_seasonal_updated").catch(() => null);
      }

      return res.json({ success: true, updatedAt: vault.updatedAt, autoSftpTriggered: canAutoUpload && prevShipSig !== nextShipSig });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to store encrypted middleware credentials", details: err?.message });
    }
  });

  // --- GMC Sync Routes ---
  deps.app.post("/api/admin/gmc/sync-product", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const { product, merchantId, serviceAccountToken, expandVariants = true } = req.body || {};
      if (!product || (!product.name && !product.title)) {
        return res.status(400).json({ error: "Missing product payload" });
      }
      if (product.id !== undefined) {
        deps.serverProductOverrides.set(String(product.id), { ...product, id: String(product.id) });
      }

      const vault = loadVault();
      const resolved = getResolvedCredentials(vault);
      const mId = merchantId || resolved.merchantId;
      const oauthToken = serviceAccountToken || (await getGoogleMerchantAccessToken(resolved.serviceAccountJson));

      if (expandVariants) {
        const expanded = expandProductToGmcVariants(product, "https://fantasyforge.pro", {
          shippingRules: resolved.gmcShippingRules,
        });
        const results = [];
        for (const variantItem of expanded) {
          const r = await insertProductToGoogleMerchant(
            mId,
            variantItem.merchantApiInput,
            oauthToken || undefined,
            resolved.dataSourceId
          );
          results.push({ offerId: variantItem.offerId, ...r });
        }
        const succeeded = results.filter((r) => r.success).length;
        const failed = results.filter((r) => !r.success).length;
        const logEntry: GmcSyncLogEntry = {
          id: `gmc_api_prod_${Date.now()}`,
          action: `Merchant API productInputs:insert (${product.name || product.title})`,
          mode: "merchant_api_single",
          merchantId: mId,
          offerId: expanded[0]?.offerId || String(product.id),
          totalParentProducts: 1,
          totalVariantSkus: expanded.length,
          syncedCount: succeeded,
          failedCount: failed,
          status: results.every((r) => r.simulated) ? "simulated" : failed === 0 ? "success" : "partial",
          message: `${succeeded}/${expanded.length} variant SKUs pushed via Merchant API productInputs:insert`,
          timestamp: new Date().toISOString(),
        };
        await appendGmcLog(logEntry);

        return res.json({
          success: failed === 0,
          merchantId: mId,
          variantCount: expanded.length,
          gmcPayload:
            expanded[0]?.merchantApiInput ||
            transformProductToGoogleContentApi(product, "https://fantasyforge.pro", {
              shippingRules: resolved.gmcShippingRules,
            }),
          results,
          log: logEntry,
        });
      }

      const gmcPayload = transformProductToGoogleContentApi(product, "https://fantasyforge.pro", {
        shippingRules: resolved.gmcShippingRules,
      });
      const result = await insertProductToGoogleMerchant(mId, gmcPayload, oauthToken || undefined, resolved.dataSourceId);
      return res.json({ success: result.success, merchantId: mId, gmcPayload, result });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to push product to Google Merchant API", details: err?.message });
    }
  });

  deps.app.post("/api/admin/gmc/sync-all-api", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const { onlyValid = true, offerIds } = req.body || {};
      const vault = loadVault();
      const resolved = getResolvedCredentials(vault);
      const oauthToken = await getGoogleMerchantAccessToken(resolved.serviceAccountJson);

      const catalog = await compileCompleteCatalog();
      let targets = catalog.expandedVariants;
      if (Array.isArray(offerIds) && offerIds.length > 0) {
        const allowSet = new Set(offerIds.map(String));
        targets = targets.filter((t) => allowSet.has(t.offerId));
      }
      if (onlyValid) {
        targets = targets.filter((t) => t.validation.status !== "error");
      }

      let syncedCount = 0;
      let simulatedCount = 0;
      let failedCount = 0;
      const errors: string[] = [];

      // Throttled batch worker (5 concurrent requests per batch to respect Merchant API quotas)
      const BATCH_SIZE = 5;
      for (let i = 0; i < targets.length; i += BATCH_SIZE) {
        const chunk = targets.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.all(
          chunk.map((item) =>
            insertProductToGoogleMerchant(
              resolved.merchantId,
              item.merchantApiInput,
              oauthToken || undefined,
              resolved.dataSourceId
            ).then((r) => ({ item, r }))
          )
        );
        batchResults.forEach(({ item, r }) => {
          if (r.success && r.simulated) {
            simulatedCount++;
            syncedCount++;
          } else if (r.success) {
            syncedCount++;
          } else {
            failedCount++;
            if (errors.length < 15) {
              errors.push(`${item.offerId}: ${r.error || "API error"}`);
            }
          }
        });
      }

      vault.lastApiSyncAt = new Date().toISOString();
      saveVault(vault);

      // Automatically remove expired/off-season SKUs from Merchant API data source
      let deletedSeasonalCount = 0;
      const expiredOfferIds = catalog.seasonalSummary.expiredSeasonalOfferIds || [];
      if (oauthToken && resolved.merchantId && expiredOfferIds.length > 0) {
        const DEL_BATCH = 5;
        for (let i = 0; i < expiredOfferIds.length; i += DEL_BATCH) {
          const chunk = expiredOfferIds.slice(i, i + DEL_BATCH);
          const delResults = await Promise.all(
            chunk.map((oid) =>
              deleteProductFromGoogleMerchant(
                resolved.merchantId,
                oid,
                oauthToken,
                resolved.dataSourceId
              )
            )
          );
          deletedSeasonalCount += delResults.filter((r) => r.success).length;
        }
      }

      const isSimulated = simulatedCount === syncedCount && !oauthToken;
      const cleanupNote =
        expiredOfferIds.length > 0
          ? isSimulated
            ? ` (${expiredOfferIds.length} off-season SKU(s) excluded & queued for API removal)`
            : ` (${deletedSeasonalCount} off-season SKU(s) deleted from GMC)`
          : "";
      const logEntry: GmcSyncLogEntry = {
        id: `gmc_api_batch_${Date.now()}`,
        action: "Merchant API Batch productInputs:insert",
        mode: "merchant_api_batch",
        merchantId: resolved.merchantId,
        offerId: "FULL_CATALOG",
        totalParentProducts: catalog.parentProducts.length,
        totalVariantSkus: catalog.expandedVariants.length,
        syncedCount,
        failedCount,
        skippedCount: catalog.expandedVariants.length - targets.length,
        status: isSimulated ? "simulated" : failedCount === 0 ? "success" : syncedCount > 0 ? "partial" : "error",
        message: isSimulated
          ? `Validated & staged ${syncedCount} variant SKUs (${catalog.parentProducts.length} parent products)${cleanupNote}. Add Service Account JSON in Credentials Vault for live Google Merchant API transmission.`
          : `Pushed ${syncedCount}/${targets.length} variant SKUs via Google Merchant API v1 (${failedCount} failed)${cleanupNote}.`,
        errors: errors.length > 0 ? errors : undefined,
        timestamp: new Date().toISOString(),
      };

      await appendGmcLog(logEntry);
      return res.json({ success: failedCount === 0, simulated: isSimulated, deletedSeasonalCount, log: logEntry, errors });
    } catch (err: any) {
      return res.status(500).json({ error: "Batch Merchant API sync failed", details: err?.message });
    }
  });

  deps.app.post("/api/admin/gmc/sync-sftp", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const result = await runFullSftpSync("manual_admin");
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ error: "SFTP full-catalog upload failed", details: err?.message });
    }
  });

  deps.app.post("/api/admin/gmc/test-sftp", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const vault = loadVault();
    const resolved = getResolvedCredentials(vault);

    const host = req.body?.sftpHost || resolved.sftpHost;
    const port = Number(req.body?.sftpPort || resolved.sftpPort || 19321);
    const username = req.body?.sftpUsername || resolved.sftpUsername;
    const password =
      req.body?.sftpPassword && !String(req.body.sftpPassword).startsWith("••••")
        ? String(req.body.sftpPassword)
        : resolved.sftpPassword;
    const privateKey =
      req.body?.sftpPrivateKey && String(req.body.sftpPrivateKey).includes("PRIVATE KEY")
        ? String(req.body.sftpPrivateKey)
        : resolved.sftpPrivateKey;

    if (!username || (!password && !privateKey)) {
      return res.status(400).json({
        success: false,
        error: "SFTP Username and either Password or Private Key are required to test connection.",
      });
    }

    const sftp = new SftpClient();
    const startMs = Date.now();
    try {
      await sftp.connect({
        host,
        port,
        username,
        ...(password ? { password } : {}),
        ...(privateKey ? { privateKey } : {}),
        readyTimeout: 12000,
      });
      const files = await sftp.list("/").catch(() => []);
      const latencyMs = Date.now() - startMs;

      await appendGmcLog({
        id: `gmc_sftp_test_${Date.now()}`,
        action: "SFTP Connection Verified",
        mode: "sftp_test",
        merchantId: resolved.merchantId,
        offerId: "CONNECTION_TEST",
        remotePath: `${host}:${port}`,
        status: "success",
        message: `Authenticated cleanly to ${host}:${port} in ${latencyMs}ms (${files.length} remote entries visible).`,
        timestamp: new Date().toISOString(),
      });

      return res.json({
        success: true,
        host,
        port,
        latencyMs,
        remoteEntriesCount: files.length,
        message: `Connected cleanly to ${host}:${port} in ${latencyMs}ms.`,
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        host,
        port,
        error: err?.message || String(err),
      });
    } finally {
      await sftp.end().catch(() => null);
    }
  });

  deps.app.post("/api/admin/gmc/inventory-set", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const { offerId, availability, price, merchantId, serviceAccountToken } = req.body || {};
      if (!offerId) return res.status(400).json({ error: "Missing offerId" });

      const vault = loadVault();
      const resolved = getResolvedCredentials(vault);
      const mId = merchantId || resolved.merchantId;
      const oauthToken = serviceAccountToken || (await getGoogleMerchantAccessToken(resolved.serviceAccountJson));

      const result = await updateGoogleMerchantInventory(
        mId,
        offerId,
        availability || "in stock",
        price ? Number(price) : undefined,
        oauthToken || undefined
      );

      const normalizedAvail = String(availability || "in stock").toLowerCase();
      if (normalizedAvail.includes("in") && !normalizedAvail.includes("out")) {
        const numericId = String(offerId).replace(/^ffc_/i, "").replace(/^ff_/i, "").split("_")[0];
        deps.onInventoryRestocked?.(numericId || String(offerId));
      }

      await appendGmcLog({
        id: `gmc_inv_${Date.now()}`,
        action: "Rapid Inventory & Price Set",
        mode: "inventory_set",
        merchantId: mId,
        offerId,
        status: result.simulated ? "simulated" : result.success ? "success" : "error",
        message: `Updated ${offerId} -> ${result.availability}${price ? ` at $${Number(price).toFixed(2)}` : ""}`,
        timestamp: new Date().toISOString(),
      });

      return res.json({ success: result.success, merchantId: mId, result });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to set inventory", details: err?.message });
    }
  });

  deps.app.get("/api/admin/gmc/logs", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const logs = await loadGmcLogs(50);
    return res.json({ success: true, logs });
  });

  // ===========================================================================
  // SMART POD ROUTING & DISPATCH ROUTES
  // ===========================================================================

  deps.app.get("/api/admin/pod/rules", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const rules = await loadRoutingRules();
    return res.json({ success: true, rules });
  });

  deps.app.put("/api/admin/pod/rules", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const { rules } = req.body || {};
    if (!Array.isArray(rules)) {
      return res.status(400).json({ error: "rules array is required" });
    }
    await saveRoutingRulesServer(rules);
    return res.json({ success: true, rules });
  });

  deps.app.post("/api/admin/pod/route-order", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const { orderId, lineItems, recipient, rules, dispatchLive = false } = req.body || {};
      if (!lineItems || !Array.isArray(lineItems) || lineItems.length === 0) {
        return res.status(400).json({ error: "Missing or invalid lineItems array" });
      }

      const targetRecipient: ShippingAddress = recipient || {
        name: "Thorin Oakenshield",
        address1: "42 Mountain Forge Way",
        city: "Erebor",
        state: "CA",
        zip: "90210",
        country: "US",
        email: "thorin@fantasyforge.pro",
      };

      const targetOrderId = orderId || `SIM-${Date.now()}`;
      if (dispatchLive) {
        const dispatchLog = await executeSmartPodOrderRouting({
          orderId: targetOrderId,
          lineItems,
          recipient: targetRecipient,
          source: "admin_manual_dispatch",
          rulesOverride: rules,
          dryRun: false,
        });
        return res.json({ success: true, dispatched: true, dispatchLog });
      }

      const activeRules = rules || (await loadRoutingRules());
      const routingResult = routeOrder(targetOrderId, lineItems, targetRecipient, activeRules);
      return res.json({ success: true, dispatched: false, routingResult });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to route order", details: err?.message });
    }
  });

  deps.app.get("/api/admin/pod/logs", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    const logs = await loadPodLogs(60);
    return res.json({ success: true, logs });
  });

  deps.app.post("/api/admin/pod/logs/:logId/retry", async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    try {
      const { logId } = req.params;
      const { provider } = req.body || {};
      const logs = await loadPodLogs(150);
      const entry = logs.find((l) => l.id === logId);
      if (!entry) {
        return res.status(404).json({ error: "Dispatch log entry not found" });
      }

      const vault = loadVault();
      const resolved = getResolvedCredentials(vault);
      const targetProviders: PodProvider[] = provider
        ? [provider]
        : (Object.keys(entry.providerResults) as PodProvider[]).filter(
            (p) => entry.providerResults[p]?.status === "failed"
          );

      if (targetProviders.length === 0) {
        return res.status(400).json({ error: "No failed provider legs found to retry." });
      }

      for (const p of targetProviders) {
        const prevLeg = entry.providerResults[p];
        if (!prevLeg) continue;
        const retried = await dispatchSingleProviderLeg(
          p,
          entry.orderId,
          prevLeg.payload,
          prevLeg.itemCount,
          resolved,
          false
        );
        entry.providerResults[p] = retried;
        entry.decisions = entry.decisions.map((d: any) =>
          d.assignedProvider === p ? { ...d, status: retried.status } : d
        );
      }

      const statuses = Object.values(entry.providerResults).map((r) => r?.status);
      entry.overallStatus = statuses.some((s) => s === "failed")
        ? statuses.some((s) => s === "dispatched")
          ? "partial"
          : "failed"
        : statuses.some((s) => s === "dispatched")
        ? "dispatched"
        : "simulated";
      entry.timestamp = new Date().toISOString();

      await appendPodLog(entry);
      return res.json({ success: true, log: entry });
    } catch (err: any) {
      return res.status(500).json({ error: "Retry failed", details: err?.message });
    }
  });

  // ===========================================================================
  // EXTERNAL ORDER WEBHOOK (Signed External Sales Channel Ingress)
  // ===========================================================================

  // Generic external sales channel webhook (Etsy / WooCommerce / Custom REST API)
  deps.app.post("/api/webhooks/orders", async (req, res) => {
    try {
      const vault = loadVault();
      const resolved = getResolvedCredentials(vault);
      const sigHeader = (req.headers["x-webhook-signature"] as string) || "";
      const rawBody = (req as any).rawBody
        ? (req as any).rawBody.toString("utf8")
        : Buffer.isBuffer(req.body)
        ? req.body.toString("utf8")
        : JSON.stringify(req.body || {});

      if (sigHeader) {
        if (!resolved.genericWebhookSecret) {
          return res.status(401).json({ error: "Order webhook secret is not configured." });
        }
        const expectedHex = crypto
          .createHmac("sha256", resolved.genericWebhookSecret)
          .update(rawBody)
          .digest("hex");
        const cleanSig = sigHeader.replace(/^sha256=/i, "");
        const expectedBuf = Buffer.from(expectedHex, "utf8");
        const providedBuf = Buffer.from(cleanSig, "utf8");
        if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
          return res.status(401).json({ error: "Invalid webhook HMAC-SHA256 signature" });
        }
      } else {
        const adminCheck = await deps.verifyAdminAuth(req);
        if (!adminCheck.ok) {
          return res.status(401).json({ error: "Missing X-Webhook-Signature header or valid administrative authorization" });
        }
      }

      const payload = typeof req.body === "object" && !Buffer.isBuffer(req.body) ? req.body : JSON.parse(rawBody);
      const orderId = String(payload.orderId || payload.id || `EXT-${Date.now()}`);
      const rawItems = payload.lineItems || payload.line_items || payload.items || [];
      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        return res.status(400).json({ error: "Order webhook payload must include a non-empty items/lineItems array" });
      }

      const lineItems: OrderLineItem[] = rawItems.map((it: any) => ({
        id: it.productId || it.product_id || it.id,
        variantId: it.variantId || it.variant_id,
        name: it.name || it.title || "Custom POD Item",
        sku: it.sku || "",
        quantity: Number(it.quantity || 1),
        price: it.price || "24.99",
        tags: Array.isArray(it.tags) ? it.tags : typeof it.tags === "string" ? it.tags.split(",").map((s: string) => s.trim()) : [],
        provider: it.provider || it.vendor,
        printFileUrl: it.printFileUrl || it.artworkUrl,
        productUid: it.productUid,
      }));

      const rawShip = payload.recipient || payload.shippingAddress || payload.shipping_address || {};
      const recipient: ShippingAddress = {
        name: rawShip.name || `${rawShip.firstName || ""} ${rawShip.lastName || ""}`.trim() || "Customer",
        address1: rawShip.address1 || rawShip.addressLine1 || rawShip.address || "",
        address2: rawShip.address2 || rawShip.addressLine2 || "",
        city: rawShip.city || "",
        state: rawShip.state || rawShip.state_code || rawShip.province_code || "",
        zip: rawShip.zip || rawShip.postCode || rawShip.postalCode || "",
        country: rawShip.country || rawShip.country_code || rawShip.countryIsoCode || "US",
        email: rawShip.email || payload.email || "customer@fantasyforge.pro",
        phone: rawShip.phone || "",
      };

      const dispatchLog = await executeSmartPodOrderRouting({
        orderId,
        lineItems,
        recipient,
        source: String(payload.channel || "external_webhook"),
      });

      return res.json({ success: true, dispatchLog });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to ingest external order webhook", details: err?.message });
    }
  });

  return {
    compileCompleteCatalog,
    executeSmartPodOrderRouting,
    runFullSftpSync,
    loadVault,
    getResolvedCredentials,
  };
}
