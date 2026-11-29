import crypto from "crypto";
import fs from "fs";
import path from "path";
import type express from "express";
import {
  collection as fsCollection,
  doc as fsDoc,
  getDocs as fsGetDocs,
  setDoc as fsSetDoc,
  updateDoc as fsUpdateDoc,
  deleteDoc as fsDeleteDoc,
  query as fsQuery,
  where as fsWhere,
} from "firebase/firestore";
import firebaseAppletConfig from "../firebase-applet-config.json";

export type AutomationTriggerType =
  | "welcome_series"
  | "abandoned_cart"
  | "post_purchase"
  | "win_back"
  | "order_cancelled"
  | "back_in_stock";

export type DelayUnit = "minutes" | "hours" | "days";

export interface EmailFlowStep {
  id: string;
  stepOrder: number;
  name: string;
  delayValue: number;
  delayUnit: DelayUnit;
  skipIfConverted: boolean;
  subject: string;
  preheader: string;
  eyebrow: string;
  headline: string;
  bodyHtml: string;
  ctaText: string;
  ctaUrl: string;
  attachCoupon: boolean;
  couponPrefix: string;
  couponType: "percent" | "flat";
  couponValue: number;
  couponExpiryDays: number;
  startDate?: string;
  endDate?: string;
}

export interface EmailFlow {
  id: string;
  name: string;
  description: string;
  triggerType: AutomationTriggerType;
  status: "active" | "paused";
  inactivityDays?: number;
  abandonThresholdMinutes?: number;
  startDate?: string;
  endDate?: string;
  steps: EmailFlowStep[];
  enrolledCount: number;
  sentCount: number;
  convertedCount: number;
  updatedAt?: string;
}

export interface KlaviyoSyncEventToggles {
  welcome: boolean;
  cart: boolean;
  checkout: boolean;
  orderPlaced: boolean;
  orderCancelled: boolean;
  backInStock: boolean;
  winBack: boolean;
}

interface StoredKlaviyoConfig {
  enabled: boolean;
  encryptedPrivateApiKey: string;
  publicSiteId: string;
  defaultListId: string;
  revision: string;
  subscribeOnNewsletter: boolean;
  syncEvents: KlaviyoSyncEventToggles;
  updatedAt: string;
}

export interface AutomationEngineDeps {
  app: express.Express;
  getDb: () => any;
  verifyAdminAuth: (req: express.Request) => Promise<{ ok: boolean; email?: string; error?: string }>;
  verifyUserAuth: (req: express.Request) => Promise<{ ok: boolean; uid?: string; email?: string; error?: string }>;
  getGmailTransporter: () => { user: string; transporter: any } | null;
  encryptSecret: (plainText: string) => string;
  decryptSecret: (cipherText: string) => string;
  isValidEmailAddress: (email: string) => boolean;
}

const KLAVIYO_CONFIG_FILE = path.join(process.cwd(), "data", "klaviyo-config.json");
const KLAVIYO_BASE_URL = "https://a.klaviyo.com/api";

const DEFAULT_SYNC_EVENTS: KlaviyoSyncEventToggles = {
  welcome: true,
  cart: true,
  checkout: true,
  orderPlaced: true,
  orderCancelled: true,
  backInStock: true,
  winBack: true,
};

export const DEFAULT_AUTOMATION_FLOWS: EmailFlow[] = [
  {
    id: "flow_welcome_series",
    name: "Welcome Series",
    description: "Multi-step onboarding sequence for new newsletter opt-ins and registered accounts.",
    triggerType: "welcome_series",
    status: "active",
    steps: [
      {
        id: "step_welcome_1",
        stepOrder: 1,
        name: "Welcome Gift & Store Intro",
        delayValue: 1,
        delayUnit: "hours",
        skipIfConverted: true,
        subject: "Welcome to Fantasy Forge, {{first_name}} — Here is {{discount_label}}",
        preheader: "Claim your single-use starter code and explore our signature collections.",
        eyebrow: "ADVENTURER WELCOME",
        headline: "Welcome to the Guild, {{first_name}}!",
        bodyHtml:
          "Thanks for joining Fantasy Forge Creations. Whether you are gearing up your tabletop party or picking out a daily heavyweight tee, here is an exclusive single-use code for your first order.",
        ctaText: "Shop Featured Gear",
        ctaUrl: "/?coupon={{promo_code}}",
        attachCoupon: true,
        couponPrefix: "FFWEL",
        couponType: "percent",
        couponValue: 15,
        couponExpiryDays: 14,
      },
      {
        id: "step_welcome_2",
        stepOrder: 2,
        name: "3-Day Best Sellers & Loyalty Reminder",
        delayValue: 3,
        delayUnit: "days",
        skipIfConverted: true,
        subject: "Still deciding, {{first_name}}? Our community favorites await",
        preheader: "Every order earns Forge Embers toward future store credit.",
        eyebrow: "GUILD HIGHLIGHTS",
        headline: "Built for Table Nights & Everyday Wear",
        bodyHtml:
          "Every purchase at Fantasy Forge automatically earns Forge Embers store credit you can stack at checkout. Browse customer favorites and Party Adventure Kits before your starter offer expires.",
        ctaText: "Explore Bestsellers",
        ctaUrl: "/catalog",
        attachCoupon: false,
        couponPrefix: "FFWEL",
        couponType: "percent",
        couponValue: 15,
        couponExpiryDays: 14,
      },
    ],
    enrolledCount: 0,
    sentCount: 0,
    convertedCount: 0,
  },
  {
    id: "flow_abandoned_cart",
    name: "Abandoned Cart Recovery",
    description: "Follows up when a shopper leaves items in their cart or enters checkout email without purchasing.",
    triggerType: "abandoned_cart",
    status: "active",
    abandonThresholdMinutes: 30,
    steps: [
      {
        id: "step_cart_1",
        stepOrder: 1,
        name: "Friendly Bag Reminder",
        delayValue: 1,
        delayUnit: "hours",
        skipIfConverted: true,
        subject: "You left gear in your bag, {{first_name}}",
        preheader: "Your selected sizes and colors are still waiting.",
        eyebrow: "BAG REMINDER",
        headline: "Your Cart Is Waiting",
        bodyHtml:
          "Looks like you stepped away before completing your order. Here is a quick summary of what you picked out:{{cart_items_html}}Return anytime to finish your checkout in seconds.",
        ctaText: "Return to My Cart",
        ctaUrl: "/checkout",
        attachCoupon: false,
        couponPrefix: "FFCART",
        couponType: "percent",
        couponValue: 10,
        couponExpiryDays: 3,
      },
      {
        id: "step_cart_2",
        stepOrder: 2,
        name: "24-Hour Incentive Offer",
        delayValue: 24,
        delayUnit: "hours",
        skipIfConverted: true,
        subject: "Take {{discount_label}} off your cart before items sell out",
        preheader: "Use your personal single-use code at checkout.",
        eyebrow: "CART INCENTIVE",
        headline: "A Little Extra Incentive, {{first_name}}",
        bodyHtml:
          "Your cart items are still saved. Complete your order within the next few days using the personal code below to take {{discount_label}} right off your subtotal:{{cart_items_html}}",
        ctaText: "Apply Code & Checkout",
        ctaUrl: "/checkout?coupon={{promo_code}}",
        attachCoupon: true,
        couponPrefix: "FFCART",
        couponType: "percent",
        couponValue: 10,
        couponExpiryDays: 3,
      },
    ],
    enrolledCount: 0,
    sentCount: 0,
    convertedCount: 0,
  },
  {
    id: "flow_post_purchase",
    name: "Post-Purchase & Review Request",
    description: "Thanks customers shortly after ordering and follows up 7 days later to request a product review.",
    triggerType: "post_purchase",
    status: "active",
    steps: [
      {
        id: "step_post_1",
        stepOrder: 1,
        name: "Order Appreciation & Care Tips",
        delayValue: 15,
        delayUnit: "minutes",
        skipIfConverted: false,
        subject: "Thank you for order {{order_id}}, {{first_name}}!",
        preheader: "Your items are queued for crafting and dispatch.",
        eyebrow: "ORDER CONFIRMED",
        headline: "Thank You for Supporting the Forge",
        bodyHtml:
          "We received your order ({{order_id}}) for {{order_total}}. Our print partners will craft and ship your gear shortly—you can track live production and carrier scans anytime from your Account Orders page.\n\nCare tip: Wash printed garments inside-out in cold water to keep artwork crisp for years.",
        ctaText: "Track My Order",
        ctaUrl: "/account",
        attachCoupon: false,
        couponPrefix: "FFTHX",
        couponType: "percent",
        couponValue: 10,
        couponExpiryDays: 30,
      },
      {
        id: "step_post_2",
        stepOrder: 2,
        name: "7-Day Product Review Request",
        delayValue: 7,
        delayUnit: "days",
        skipIfConverted: false,
        subject: "How was your Fantasy Forge gear, {{first_name}}?",
        preheader: "Share a quick review + unlock {{discount_label}} toward your next quest.",
        eyebrow: "REVIEW REQUEST",
        headline: "Tell Us How Your Gear Fits & Feels",
        bodyHtml:
          "By now order {{order_id}} should be on its way or in your hands! Honest feedback helps fellow shoppers pick the right sizes and designs. Leave a verified review on our site and enjoy this thank-you perk for your next visit.",
        ctaText: "Leave a Review",
        ctaUrl: "/catalog",
        attachCoupon: true,
        couponPrefix: "FFREV",
        couponType: "percent",
        couponValue: 10,
        couponExpiryDays: 30,
      },
    ],
    enrolledCount: 0,
    sentCount: 0,
    convertedCount: 0,
  },
  {
    id: "flow_win_back",
    name: "Customer Win-Back",
    description: "Automatically re-engages past buyers who have not placed a new order within your inactivity window.",
    triggerType: "win_back",
    status: "active",
    inactivityDays: 45,
    steps: [
      {
        id: "step_winback_1",
        stepOrder: 1,
        name: "We Miss You Offer",
        delayValue: 0,
        delayUnit: "minutes",
        skipIfConverted: true,
        subject: "We miss you, {{first_name}} — Enjoy {{discount_label}} back at the Forge",
        preheader: "New designs and seasonal drops have arrived since your last order.",
        eyebrow: "WELCOME BACK",
        headline: "New Drops Since Your Last Visit",
        bodyHtml:
          "It has been a while since your last order with Fantasy Forge Creations. We have added fresh designs and limited seasonal gear—use this personal comeback code to take {{discount_label}} off your next order.",
        ctaText: "Claim Comeback Offer",
        ctaUrl: "/?coupon={{promo_code}}",
        attachCoupon: true,
        couponPrefix: "FFBACK",
        couponType: "percent",
        couponValue: 15,
        couponExpiryDays: 10,
      },
      {
        id: "step_winback_2",
        stepOrder: 2,
        name: "5-Day Final Reminder",
        delayValue: 5,
        delayUnit: "days",
        skipIfConverted: true,
        subject: "Reminder: Your {{discount_label}} comeback code expires soon",
        preheader: "Last chance to redeem before expiration.",
        eyebrow: "FINAL REMINDER",
        headline: "Don't Let Your Store Perk Expire",
        bodyHtml:
          "Just a quick heads-up that your personal comeback discount is still active for a few more days. Tap below to browse what is new.",
        ctaText: "Shop Now",
        ctaUrl: "/catalog",
        attachCoupon: true,
        couponPrefix: "FFBACK",
        couponType: "percent",
        couponValue: 15,
        couponExpiryDays: 5,
      },
    ],
    enrolledCount: 0,
    sentCount: 0,
    convertedCount: 0,
  },
  {
    id: "flow_order_cancelled",
    name: "Order Cancelled Follow-Up",
    description: "Reassures shoppers after an order cancellation and optionally extends a courtesy reorder discount.",
    triggerType: "order_cancelled",
    status: "active",
    steps: [
      {
        id: "step_cancel_1",
        stepOrder: 1,
        name: "Cancellation Follow-Up & Courtesy Code",
        delayValue: 5,
        delayUnit: "minutes",
        skipIfConverted: false,
        subject: "Your order {{order_id}} cancellation + a {{discount_label}} courtesy credit",
        preheader: "Whenever you are ready to reorder, we have you covered.",
        eyebrow: "ORDER SUPPORT",
        headline: "Need a Different Size or Design?",
        bodyHtml:
          "We confirmed the cancellation of order {{order_id}}. If you cancelled because of sizing, address changes, or design preferences, feel free to reply anytime—or use this courtesy single-use code whenever you are ready to place a replacement order.",
        ctaText: "Browse Catalog",
        ctaUrl: "/catalog?coupon={{promo_code}}",
        attachCoupon: true,
        couponPrefix: "FFCARE",
        couponType: "percent",
        couponValue: 10,
        couponExpiryDays: 14,
      },
    ],
    enrolledCount: 0,
    sentCount: 0,
    convertedCount: 0,
  },
  {
    id: "flow_back_in_stock",
    name: "Back in Stock Alerts",
    description: "Automatically notifies waitlist shoppers when an out-of-stock item becomes available again.",
    triggerType: "back_in_stock",
    status: "active",
    steps: [
      {
        id: "step_stock_1",
        stepOrder: 1,
        name: "Instant Restock Alert",
        delayValue: 0,
        delayUnit: "minutes",
        skipIfConverted: false,
        subject: "Back in stock: {{product_title}} is available now!",
        preheader: "Grab yours before this restock sells out again.",
        eyebrow: "RESTOCK ALERT",
        headline: "{{product_title}} Is Back!",
        bodyHtml:
          "Great news, {{first_name}}! You asked us to notify you when <strong>{{product_title}}</strong> returned to stock. Inventory is now live and ready to order.",
        ctaText: "Order Now Before It Sells Out",
        ctaUrl: "/catalog",
        attachCoupon: false,
        couponPrefix: "FFSTOCK",
        couponType: "percent",
        couponValue: 10,
        couponExpiryDays: 7,
      },
    ],
    enrolledCount: 0,
    sentCount: 0,
    convertedCount: 0,
  },
];

function computeDelayMs(value: number, unit: DelayUnit): number {
  const safeVal = Math.max(0, Number(value) || 0);
  if (unit === "days") return safeVal * 24 * 60 * 60 * 1000;
  if (unit === "hours") return safeVal * 60 * 60 * 1000;
  return safeVal * 60 * 1000;
}

function normalizeYmdDate(val: unknown): string {
  const s = String(val || "").trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function getLocalDateYmd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function evaluateRunDateRange(
  range?: { startDate?: string; endDate?: string } | null,
  targetDate: Date = new Date()
): { inRange: boolean; state: "always" | "active" | "upcoming" | "ended"; reason?: string } {
  const start = normalizeYmdDate(range?.startDate);
  const end = normalizeYmdDate(range?.endDate);
  if (!start && !end) {
    return { inRange: true, state: "always" };
  }
  const today = getLocalDateYmd(targetDate);
  if (start && today < start) {
    return { inRange: false, state: "upcoming", reason: `Scheduled to start ${start}` };
  }
  if (end && today > end) {
    return { inRange: false, state: "ended", reason: `Run date range ended ${end}` };
  }
  return { inRange: true, state: "active" };
}

function maskApiKey(key: string): string | null {
  const clean = String(key || "").trim();
  if (!clean) return null;
  if (clean.length <= 10) return `${clean.slice(0, 3)}***`;
  return `${clean.slice(0, 6)}••••••${clean.slice(-4)}`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function registerEmailAutomationEngine(deps: AutomationEngineDeps) {
  const {
    app,
    getDb,
    verifyAdminAuth,
    verifyUserAuth,
    getGmailTransporter,
    encryptSecret,
    decryptSecret,
    isValidEmailAddress,
  } = deps;

  let isProcessingQueue = false;
  let lastWinBackSweepAt = 0;

  async function ensureSeededFlows(): Promise<EmailFlow[]> {
    const db = getDb();
    if (!db) return DEFAULT_AUTOMATION_FLOWS;

    try {
      const snap = await fsGetDocs(fsCollection(db, "email_flows"));
      const existingMap = new Map<string, EmailFlow>();
      snap.docs.forEach((d) => {
        existingMap.set(d.id, { id: d.id, ...(d.data() as any) } as EmailFlow);
      });

      const missing = DEFAULT_AUTOMATION_FLOWS.filter((def) => !existingMap.has(def.id));
      for (const flow of missing) {
        const record = { ...flow, updatedAt: new Date().toISOString() };
        await fsSetDoc(fsDoc(db, "email_flows", flow.id), record).catch(() => null);
        existingMap.set(flow.id, record);
      }

      const ordered: EmailFlow[] = [];
      for (const def of DEFAULT_AUTOMATION_FLOWS) {
        if (existingMap.has(def.id)) {
          ordered.push(existingMap.get(def.id)!);
          existingMap.delete(def.id);
        }
      }
      existingMap.forEach((extra) => ordered.push(extra));
      return ordered;
    } catch (err) {
      console.warn("[EmailAutomations] Could not read email_flows, using defaults:", err);
      return DEFAULT_AUTOMATION_FLOWS;
    }
  }

  function extractBearerToken(req?: express.Request): string | undefined {
    const authHeader = req?.headers?.authorization;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) return token;
    }
    return undefined;
  }

  function decodeFirestoreRestValue(val: any): any {
    if (!val || typeof val !== "object") return undefined;
    if ("stringValue" in val) return val.stringValue;
    if ("booleanValue" in val) return val.booleanValue;
    if ("integerValue" in val) return Number(val.integerValue);
    if ("doubleValue" in val) return Number(val.doubleValue);
    if ("nullValue" in val) return null;
    if ("arrayValue" in val) {
      return Array.isArray(val.arrayValue?.values)
        ? val.arrayValue.values.map(decodeFirestoreRestValue)
        : [];
    }
    if ("mapValue" in val) {
      const out: Record<string, any> = {};
      const fields = val.mapValue?.fields || {};
      for (const [k, v] of Object.entries(fields)) {
        out[k] = decodeFirestoreRestValue(v);
      }
      return out;
    }
    return undefined;
  }

  function encodeFirestoreRestValue(val: any): any {
    if (val === null || val === undefined) return { nullValue: null };
    if (typeof val === "boolean") return { booleanValue: val };
    if (typeof val === "number") {
      return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
    }
    if (typeof val === "string") return { stringValue: val };
    if (Array.isArray(val)) {
      return { arrayValue: { values: val.map(encodeFirestoreRestValue) } };
    }
    if (typeof val === "object") {
      const fields: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        if (v !== undefined) {
          fields[k] = encodeFirestoreRestValue(v);
        }
      }
      return { mapValue: { fields } };
    }
    return { stringValue: String(val) };
  }

  function getKlaviyoVaultFirestoreUrl(): string | null {
    const projectId = (firebaseAppletConfig as any)?.projectId;
    const databaseId = (firebaseAppletConfig as any)?.firestoreDatabaseId || "(default)";
    if (!projectId) return null;
    return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/settings/klaviyo_vault`;
  }

  async function readKlaviyoVaultFromFirestoreWithToken(
    bearerToken: string
  ): Promise<Partial<StoredKlaviyoConfig> | null> {
    const url = getKlaviyoVaultFirestoreUrl();
    if (!url || !bearerToken) return null;
    try {
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${bearerToken}` },
      });
      if (!resp.ok) return null;
      const docJson = await resp.json();
      if (!docJson?.fields) return null;
      const decoded: Record<string, any> = {};
      for (const [k, v] of Object.entries(docJson.fields)) {
        decoded[k] = decodeFirestoreRestValue(v);
      }
      return decoded as Partial<StoredKlaviyoConfig>;
    } catch {
      return null;
    }
  }

  async function writeKlaviyoVaultToFirestoreWithToken(
    bearerToken: string,
    record: StoredKlaviyoConfig
  ): Promise<boolean> {
    const url = getKlaviyoVaultFirestoreUrl();
    if (!url || !bearerToken) return false;
    try {
      const fields: Record<string, any> = {};
      for (const [k, v] of Object.entries(record)) {
        if (v !== undefined) {
          fields[k] = encodeFirestoreRestValue(v);
        }
      }
      const resp = await fetch(url, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${bearerToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fields }),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  async function getStoredKlaviyoConfig(adminBearerToken?: string): Promise<{
    config: StoredKlaviyoConfig;
    privateApiKey: string;
  }> {
    const defaultCfg: StoredKlaviyoConfig = {
      enabled: false,
      encryptedPrivateApiKey: "",
      publicSiteId: "",
      defaultListId: "",
      revision: "2026-10-15",
      subscribeOnNewsletter: true,
      syncEvents: { ...DEFAULT_SYNC_EVENTS },
      updatedAt: "",
    };

    const envKey = String(process.env.KLAVIYO_PRIVATE_API_KEY || "").trim();

    // Only read admin-protected settings/klaviyo_vault from Firestore when an authenticated
    // admin Bearer token is available; never make unauthenticated reads that fail security rules.
    if (adminBearerToken) {
      const remoteData = await readKlaviyoVaultFromFirestoreWithToken(adminBearerToken);
      if (remoteData) {
        const merged: StoredKlaviyoConfig = {
          ...defaultCfg,
          ...remoteData,
          syncEvents: { ...DEFAULT_SYNC_EVENTS, ...(remoteData.syncEvents || {}) },
        };
        // Mirror encrypted vault to disk so background jobs have server-side access
        try {
          const dataDir = path.dirname(KLAVIYO_CONFIG_FILE);
          if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
          fs.writeFileSync(KLAVIYO_CONFIG_FILE, JSON.stringify(merged, null, 2), {
            encoding: "utf-8",
            mode: 0o600,
          });
        } catch (_) {}

        const decrypted = merged.encryptedPrivateApiKey ? decryptSecret(merged.encryptedPrivateApiKey) : "";
        const privateApiKey = decrypted || envKey;
        return { config: merged, privateApiKey };
      }
    }

    if (fs.existsSync(KLAVIYO_CONFIG_FILE)) {
      try {
        const disk = JSON.parse(fs.readFileSync(KLAVIYO_CONFIG_FILE, "utf-8"));
        const decryptedDisk = disk.encryptedPrivateApiKey ? decryptSecret(disk.encryptedPrivateApiKey) : "";
        const privateApiKey = decryptedDisk || envKey;
        return {
          config: {
            ...defaultCfg,
            ...disk,
            syncEvents: { ...DEFAULT_SYNC_EVENTS, ...(disk.syncEvents || {}) },
          },
          privateApiKey,
        };
      } catch (_) {}
    }

    return {
      config: { ...defaultCfg, enabled: Boolean(envKey) },
      privateApiKey: envKey,
    };
  }

  async function logKlaviyoSync(entry: {
    action: string;
    email?: string;
    metricName?: string;
    status: "success" | "error" | "skipped";
    httpStatus?: number;
    message: string;
  }) {
    const db = getDb();
    if (!db) return;
    try {
      const id = `klav_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
      await fsSetDoc(
        fsDoc(db, "klaviyo_sync_logs", id),
        stripUndefinedDeep({
          id,
          ...entry,
          timestamp: new Date().toISOString(),
        })
      );
    } catch (_) {}
  }

  async function klaviyoFetch(
    method: "GET" | "POST" | "PATCH",
    endpoint: string,
    body?: any,
    overrideKey?: string,
    overrideRevision?: string
  ): Promise<{ ok: boolean; status: number; data: any; error?: string }> {
    const { config, privateApiKey } = await getStoredKlaviyoConfig();
    const apiKey = (overrideKey || privateApiKey || "").trim();
    const revision = (overrideRevision || config.revision || "2026-10-15").trim();

    if (!apiKey) {
      return { ok: false, status: 400, data: null, error: "Klaviyo Private API Key is not configured." };
    }

    try {
      const res = await fetch(`${KLAVIYO_BASE_URL}${endpoint}`, {
        method,
        headers: {
          Authorization: `Klaviyo-API-Key ${apiKey}`,
          revision,
          accept: "application/json",
          "content-type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

      const rawText = await res.text();
      let parsed: any = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = rawText;
      }

      if (!res.ok) {
        const errDetail =
          parsed?.errors?.[0]?.detail ||
          parsed?.errors?.[0]?.title ||
          (typeof parsed === "string" ? parsed : `HTTP ${res.status}`);
        return { ok: false, status: res.status, data: parsed, error: errDetail };
      }

      return { ok: true, status: res.status, data: parsed };
    } catch (err: any) {
      return { ok: false, status: 500, data: null, error: err?.message || "Network error calling Klaviyo API" };
    }
  }

  async function syncProfileAndEventToKlaviyo(params: {
    eventToggleKey: keyof KlaviyoSyncEventToggles;
    metricName: string;
    email: string;
    name?: string;
    value?: number;
    properties?: Record<string, any>;
    subscribeToList?: boolean;
    uniqueId?: string;
  }) {
    const cleanEmail = String(params.email || "").trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) return;

    const { config, privateApiKey } = await getStoredKlaviyoConfig();
    if (!config.enabled || !privateApiKey) return;
    if (config.syncEvents && config.syncEvents[params.eventToggleKey] === false) return;

    const nameParts = String(params.name || "").trim().split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || undefined;
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined;

    // 1. Track Event (also auto-upserts profile in Klaviyo)
    const eventPayload = {
      data: {
        type: "event",
        attributes: {
          properties: {
            ...(params.properties || {}),
            source: "fantasy_forge_storefront",
          },
          metric: {
            data: {
              type: "metric",
              attributes: { name: params.metricName },
            },
          },
          profile: {
            data: {
              type: "profile",
              attributes: {
                email: cleanEmail,
                ...(firstName ? { first_name: firstName } : {}),
                ...(lastName ? { last_name: lastName } : {}),
              },
            },
          },
          time: new Date().toISOString(),
          ...(typeof params.value === "number" && !Number.isNaN(params.value)
            ? { value: Number(params.value.toFixed(2)) }
            : {}),
          ...(params.uniqueId ? { unique_id: params.uniqueId } : {}),
        },
      },
    };

    const eventRes = await klaviyoFetch("POST", "/events/", eventPayload);
    await logKlaviyoSync({
      action: "track_event",
      email: cleanEmail,
      metricName: params.metricName,
      status: eventRes.ok ? "success" : "error",
      httpStatus: eventRes.status,
      message: eventRes.ok
        ? `Tracked '${params.metricName}' in Klaviyo`
        : eventRes.error || "Failed to track event",
    });

    // 2. Optionally subscribe profile to Default List
    if (params.subscribeToList && config.subscribeOnNewsletter && config.defaultListId) {
      const subPayload = {
        data: {
          type: "profile-subscription-bulk-create-job",
          attributes: {
            profiles: {
              data: [
                {
                  type: "profile",
                  attributes: {
                    email: cleanEmail,
                    subscriptions: {
                      email: {
                        marketing: {
                          consent: "SUBSCRIBED",
                        },
                      },
                    },
                  },
                },
              ],
            },
          },
          relationships: {
            list: {
              data: {
                type: "list",
                id: config.defaultListId.trim(),
              },
            },
          },
        },
      };

      const subRes = await klaviyoFetch("POST", "/profile-subscription-bulk-create-jobs/", subPayload);
      await logKlaviyoSync({
        action: "subscribe_list",
        email: cleanEmail,
        metricName: `List ${config.defaultListId}`,
        status: subRes.ok ? "success" : "error",
        httpStatus: subRes.status,
        message: subRes.ok
          ? `Subscribed ${cleanEmail} to list ${config.defaultListId}`
          : subRes.error || "List subscription failed",
      });
    }
  }

  async function isRecipientUnsubscribed(email: string): Promise<boolean> {
    const db = getDb();
    if (!db) return false;
    const clean = String(email || "").trim().toLowerCase();
    if (!clean) return false;
    try {
      const subSnap = await fsGetDocs(
        fsQuery(fsCollection(db, "newsletter_subscribers"), fsWhere("email", "==", clean))
      );
      if (!subSnap.empty) {
        const unsub = subSnap.docs.some((d) => {
          const data = d.data() as any;
          return data.emailOptIn === false || data.status === "unsubscribed";
        });
        if (unsub) return true;
      }

      const usrSnap = await fsGetDocs(
        fsQuery(fsCollection(db, "users"), fsWhere("email", "==", clean))
      );
      if (!usrSnap.empty) {
        const unsub = usrSnap.docs.some((d) => {
          const data = d.data() as any;
          return data.emailOptIn === false;
        });
        if (unsub) return true;
      }
    } catch (_) {}
    return false;
  }

  async function hasCustomerConvertedSince(email: string, sinceIso: string): Promise<boolean> {
    const db = getDb();
    if (!db) return false;
    const clean = String(email || "").trim().toLowerCase();
    const sinceMs = new Date(sinceIso).getTime() || 0;
    try {
      const allOrders = await fsGetDocs(fsCollection(db, "orders"));
      for (const docSnap of allOrders.docs) {
        const ord = docSnap.data() as any;
        const ordEmail = String(ord.shipping?.email || ord.customerEmail || "").trim().toLowerCase();
        if (ordEmail !== clean) continue;
        const status = String(ord.status || "paid").toLowerCase();
        if (["cancelled", "canceled", "refunded", "failed"].includes(status)) continue;
        let ts = 0;
        if (ord.createdAt?.seconds) ts = ord.createdAt.seconds * 1000;
        else if (typeof ord.createdAt === "string") ts = new Date(ord.createdAt).getTime();
        else if (typeof ord.createdAtIso === "string") ts = new Date(ord.createdAtIso).getTime();
        if (ts >= sinceMs) return true;
      }
    } catch (_) {}
    return false;
  }

  async function mintAutoCouponForStep(
    step: EmailFlowStep,
    recipientEmail: string,
    flowName: string
  ): Promise<string> {
    const prefix = (step.couponPrefix || "FORGE").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "FORGE";
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const code = `${prefix}-${suffix}`;
    const expiryDays = Math.max(1, Number(step.couponExpiryDays) || 7);
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
    const discountValue = Number(step.couponValue) || 10;
    const discountType = step.couponType === "flat" ? "flat" : "percent";

    const db = getDb();
    if (db) {
      const couponDoc = {
        id: code,
        code,
        discountType,
        discountValue,
        isActive: true,
        isOneTime: true,
        status: "unused",
        recipientEmail: recipientEmail.toLowerCase(),
        minOrderSubtotal: 0,
        minItemCount: 1,
        requiredCategory: "all",
        targetType: "all",
        freeShipping: false,
        allowStacking: false,
        source: "email_automation",
        campaignName: flowName,
        expiresAt,
        createdAt: new Date().toISOString(),
      };
      await fsSetDoc(fsDoc(db, "coupons", code), couponDoc).catch(() => null);
      await fsSetDoc(fsDoc(db, "one_time_codes", code), {
        code,
        recipientEmail: recipientEmail.toLowerCase(),
        discountType,
        discountValue,
        isActive: true,
        status: "unused",
        campaignName: flowName,
        expiresAt,
        createdAt: new Date().toISOString(),
      }).catch(() => null);
    }

    return code;
  }

  function renderEmailHtmlFromStep(
    step: EmailFlowStep,
    flow: EmailFlow,
    vars: {
      email: string;
      firstName: string;
      promoCode?: string;
      orderId?: string;
      orderTotal?: string;
      productTitle?: string;
      cartItemsHtml?: string;
      baseUrl: string;
    }
  ): { subject: string; html: string } {
    const promoCode = vars.promoCode || "";
    const discountLabel =
      step.couponType === "flat"
        ? `$${Number(step.couponValue || 10).toFixed(2)} OFF`
        : `${Number(step.couponValue || 15)}% OFF`;

    const applyTokens = (input: string) =>
      String(input || "")
        .replace(/\{\{\s*first_name\s*\}\}/gi, vars.firstName || "Adventurer")
        .replace(/\{\{\s*email\s*\}\}/gi, vars.email)
        .replace(/\{\{\s*promo_code\s*\}\}/gi, promoCode)
        .replace(/\{\{\s*discount_label\s*\}\}/gi, discountLabel)
        .replace(/\{\{\s*order_id\s*\}\}/gi, vars.orderId || "")
        .replace(/\{\{\s*order_total\s*\}\}/gi, vars.orderTotal || "")
        .replace(/\{\{\s*product_title\s*\}\}/gi, vars.productTitle || "")
        .replace(/\{\{\s*cart_items_html\s*\}\}/gi, vars.cartItemsHtml || "");

    const subject = applyTokens(step.subject);
    const headline = applyTokens(step.headline);
    const bodyHtml = applyTokens(step.bodyHtml).replace(/\n/g, "<br/>");
    const eyebrow = applyTokens(step.eyebrow || flow.name);
    const ctaText = applyTokens(step.ctaText || "Visit Store");
    const rawUrl = applyTokens(step.ctaUrl || "/");
    const ctaHref = rawUrl.startsWith("http")
      ? rawUrl
      : `${vars.baseUrl}${rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`}`;
    const unsubUrl = `${vars.baseUrl}/api/unsubscribe?email=${encodeURIComponent(vars.email)}`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #141210; color: #f5f5f4; border-radius: 18px; border: 1px solid rgba(245, 158, 11, 0.35); overflow: hidden;">
        <div style="padding: 32px 28px;">
          <div style="text-align: center; margin-bottom: 22px;">
            <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: #fbbf24; margin-bottom: 10px;">
              ${eyebrow}
            </div>
            <h1 style="color: #fef3c7; font-size: 24px; font-weight: 800; margin: 0 0 12px; line-height: 1.25;">
              ${headline}
            </h1>
            <div style="color: #d6d3d1; font-size: 14px; line-height: 1.65; text-align: left;">
              ${bodyHtml}
            </div>
          </div>

          ${
            step.attachCoupon && promoCode
              ? `
            <div style="background: #1f1a16; border: 2px dashed #f59e0b; border-radius: 14px; padding: 20px; text-align: center; margin: 22px 0;">
              <div style="font-size: 11px; color: #fbbf24; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 6px;">
                ${discountLabel} · SINGLE-USE CODE
              </div>
              <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 26px; font-weight: 800; color: #ffffff; letter-spacing: 4px; margin: 6px 0;">
                ${promoCode}
              </div>
              <div style="font-size: 12px; color: #a8a29e; margin-top: 4px;">
                Valid for ${step.couponExpiryDays || 7} days · Locked to ${vars.email}
              </div>
            </div>`
              : ""
          }

          <div style="text-align: center; margin: 26px 0 18px;">
            <a href="${ctaHref}" style="display: inline-block; background: #d97706; color: #ffffff; font-weight: 700; font-size: 14px; padding: 13px 28px; border-radius: 10px; text-decoration: none;">
              ${ctaText}
            </a>
          </div>

          <div style="border-top: 1px solid #292524; margin-top: 24px; padding-top: 16px; text-align: center; font-size: 11px; color: #78716c; line-height: 1.6;">
            Fantasy Forge Creations · Automated Customer Dispatch<br/>
            <a href="${unsubUrl}" style="color: #fbbf24; text-decoration: underline;">Unsubscribe in 1-click</a>
          </div>
        </div>
      </div>
    `;

    return { subject, html };
  }

  function buildCartItemsHtml(items: any[]): string {
    if (!Array.isArray(items) || items.length === 0) return "";
    const lines = items.slice(0, 5).map((item: any) => {
      const title = item.name || item.title || "Custom Item";
      const variant = [item.selectedVariant?.size, item.selectedVariant?.color].filter(Boolean).join(" · ");
      const qty = Number(item.quantity || 1);
      const price = Number(item.selectedVariant?.price || item.price || 24.99);
      return `<div style="font-size:13px;color:#e7e5e4;line-height:1.5;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);">${qty}x ${title}${variant ? ` (${variant})` : ""} — $${(qty * price).toFixed(2)}</div>`;
    });
    return `<div style="background:#1c1917;border:1px solid #3f3a36;border-radius:12px;padding:14px 16px;margin:16px 0;text-align:left;"><div style="font-size:12px;color:#fbbf24;font-weight:700;margin-bottom:6px;">Items waiting in your bag</div>${lines.join("")}</div>`;
  }

  async function cancelPendingJobsForRecipient(params: {
    email: string;
    triggerTypes: AutomationTriggerType[];
    reason: string;
  }) {
    const db = getDb();
    if (!db) return 0;
    const cleanEmail = String(params.email || "").trim().toLowerCase();
    if (!cleanEmail) return 0;
    let count = 0;
    try {
      const snap = await fsGetDocs(
        fsQuery(fsCollection(db, "automation_jobs"), fsWhere("recipientEmail", "==", cleanEmail))
      );
      for (const docSnap of snap.docs) {
        const job = docSnap.data() as any;
        if (job.status === "scheduled" && params.triggerTypes.includes(job.triggerType)) {
          await fsUpdateDoc(docSnap.ref, {
            status: "cancelled",
            skipReason: params.reason,
            executedAt: new Date().toISOString(),
          }).catch(() => null);
          count++;
        }
      }
    } catch (err) {
      console.warn("[EmailAutomations] Error cancelling pending jobs:", err);
    }
    return count;
  }

  async function enrollInEmailFlow(
    triggerType: AutomationTriggerType,
    params: {
      email: string;
      name?: string;
      contextData?: Record<string, any>;
    }
  ): Promise<{ enrolled: number; hasImmediate: boolean }> {
    const cleanEmail = String(params.email || "").trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) return { enrolled: 0, hasImmediate: false };

    if (await isRecipientUnsubscribed(cleanEmail)) {
      return { enrolled: 0, hasImmediate: false };
    }

    const db = getDb();
    if (!db) return { enrolled: 0, hasImmediate: false };

    const nowMs = Date.now();
    const nowDate = new Date(nowMs);
    const flows = await ensureSeededFlows();
    const matchingFlows = flows.filter(
      (f) => f.triggerType === triggerType && f.status === "active" && evaluateRunDateRange(f, nowDate).inRange
    );
    if (matchingFlows.length === 0) return { enrolled: 0, hasImmediate: false };

    const firstName =
      String(params.name || "").trim().split(/\s+/)[0] ||
      cleanEmail.split("@")[0] ||
      "Adventurer";

    let enrolled = 0;
    let hasImmediate = false;

    for (const flow of matchingFlows) {
      if (!Array.isArray(flow.steps) || flow.steps.length === 0) continue;

      let cumulativeDelayMs = 0;
      let flowStepsScheduled = 0;
      const sortedSteps = [...flow.steps].sort((a, b) => (a.stepOrder || 0) - (b.stepOrder || 0));

      for (const step of sortedSteps) {
        cumulativeDelayMs += computeDelayMs(step.delayValue, step.delayUnit);
        const runAtDate = new Date(nowMs + cumulativeDelayMs);

        // Skip scheduling this email if the projected send date falls outside the flow or step run date range
        if (!evaluateRunDateRange(flow, runAtDate).inRange || !evaluateRunDateRange(step, runAtDate).inRange) {
          continue;
        }

        if (cumulativeDelayMs === 0) hasImmediate = true;

        const jobId = `job_${nowMs}_${crypto.randomBytes(4).toString("hex")}`;
        const runAtIso = runAtDate.toISOString();
        const jobDoc = {
          id: jobId,
          flowId: flow.id,
          flowName: flow.name,
          stepId: step.id,
          stepName: step.name,
          stepOrder: step.stepOrder,
          recipientEmail: cleanEmail,
          recipientName: firstName,
          triggerType,
          status: "scheduled",
          contextData: params.contextData || {},
          runAt: runAtIso,
          createdAt: nowDate.toISOString(),
        };
        await fsSetDoc(fsDoc(db, "automation_jobs", jobId), stripUndefinedDeep(jobDoc));
        enrolled++;
        flowStepsScheduled++;
      }

      if (flowStepsScheduled > 0) {
        await fsUpdateDoc(fsDoc(db, "email_flows", flow.id), {
          enrolledCount: (Number(flow.enrolledCount) || 0) + 1,
          updatedAt: new Date().toISOString(),
        }).catch(() => null);
      }
    }

    if (hasImmediate) {
      setTimeout(() => {
        processDueAutomationJobs().catch(() => null);
      }, 400);
    }

    return { enrolled, hasImmediate };
  }

  async function sweepAbandonedCarts(flows: EmailFlow[]) {
    const db = getDb();
    if (!db) return 0;
    const cartFlow = flows.find(
      (f) => f.triggerType === "abandoned_cart" && f.status === "active" && evaluateRunDateRange(f).inRange
    );
    if (!cartFlow) return 0;

    const thresholdMinutes = Math.max(5, Number(cartFlow.abandonThresholdMinutes) || 30);
    const cutoffMs = Date.now() - thresholdMinutes * 60 * 1000;
    let enrolledCount = 0;

    try {
      const snap = await fsGetDocs(fsCollection(db, "cart_sessions"));
      for (const docSnap of snap.docs) {
        const session = docSnap.data() as any;
        if (session.recoveredAt || session.abandonedEnrolledAt) continue;
        if (!Array.isArray(session.items) || session.items.length === 0) continue;
        const email = String(session.email || "").trim().toLowerCase();
        if (!isValidEmailAddress(email)) continue;

        const updatedMs = new Date(session.updatedAt || 0).getTime();
        if (!updatedMs || updatedMs > cutoffMs) continue;

        const converted = await hasCustomerConvertedSince(email, session.updatedAt);
        if (converted) {
          await fsUpdateDoc(docSnap.ref, { recoveredAt: new Date().toISOString() }).catch(() => null);
          continue;
        }

        await fsUpdateDoc(docSnap.ref, { abandonedEnrolledAt: new Date().toISOString() }).catch(() => null);
        await enrollInEmailFlow("abandoned_cart", {
          email,
          name: session.displayName || "",
          contextData: {
            cartItemsHtml: buildCartItemsHtml(session.items),
            subtotal: session.subtotal || 0,
            itemCount: session.items.length,
          },
        });
        await syncProfileAndEventToKlaviyo({
          eventToggleKey: "cart",
          metricName: "Abandoned Cart Detected",
          email,
          name: session.displayName || "",
          value: Number(session.subtotal || 0),
          properties: {
            ItemCount: session.items.length,
            Items: session.items.slice(0, 5).map((i: any) => i.name || i.title || "Item"),
          },
          uniqueId: `abandoned_${docSnap.id}_${session.updatedAt}`,
        });
        enrolledCount++;
      }
    } catch (err) {
      console.warn("[EmailAutomations] Abandoned cart sweep notice:", err);
    }

    return enrolledCount;
  }

  async function runWinBackSweep(flows?: EmailFlow[]): Promise<number> {
    const db = getDb();
    if (!db) return 0;
    const activeFlows = flows || (await ensureSeededFlows());
    const winBackFlow = activeFlows.find(
      (f) => f.triggerType === "win_back" && f.status === "active" && evaluateRunDateRange(f).inRange
    );
    if (!winBackFlow) return 0;

    const inactivityDays = Math.max(7, Number(winBackFlow.inactivityDays) || 45);
    const cutoffMs = Date.now() - inactivityDays * 24 * 60 * 60 * 1000;
    const cooldownMs = Date.now() - Math.max(30, inactivityDays) * 24 * 60 * 60 * 1000;
    let enrolled = 0;

    try {
      const ordersSnap = await fsGetDocs(fsCollection(db, "orders"));
      const customerLastOrder = new Map<string, { lastOrderMs: number; name: string }>();

      ordersSnap.docs.forEach((d) => {
        const ord = d.data() as any;
        const email = String(ord.shipping?.email || ord.customerEmail || "").trim().toLowerCase();
        if (!isValidEmailAddress(email)) return;
        const status = String(ord.status || "paid").toLowerCase();
        if (["cancelled", "canceled", "refunded", "failed"].includes(status)) return;

        let ts = 0;
        if (ord.createdAt?.seconds) ts = ord.createdAt.seconds * 1000;
        else if (typeof ord.createdAt === "string") ts = new Date(ord.createdAt).getTime();
        else if (typeof ord.createdAtIso === "string") ts = new Date(ord.createdAtIso).getTime();

        const name =
          ord.shipping?.name ||
          ord.shipping?.fullName ||
          `${ord.shipping?.firstName || ""} ${ord.shipping?.lastName || ""}`.trim();

        const prev = customerLastOrder.get(email);
        if (!prev || ts > prev.lastOrderMs) {
          customerLastOrder.set(email, { lastOrderMs: ts, name });
        }
      });

      const jobsSnap = await fsGetDocs(
        fsQuery(fsCollection(db, "automation_jobs"), fsWhere("triggerType", "==", "win_back"))
      );
      const recentWinBackEmails = new Set<string>();
      jobsSnap.docs.forEach((d) => {
        const j = d.data() as any;
        const createdMs = new Date(j.createdAt || 0).getTime();
        if (createdMs >= cooldownMs && j.recipientEmail) {
          recentWinBackEmails.add(String(j.recipientEmail).toLowerCase());
        }
      });

      for (const [email, info] of customerLastOrder.entries()) {
        if (info.lastOrderMs === 0 || info.lastOrderMs > cutoffMs) continue;
        if (recentWinBackEmails.has(email)) continue;

        const res = await enrollInEmailFlow("win_back", {
          email,
          name: info.name,
          contextData: { lastOrderAt: new Date(info.lastOrderMs).toISOString() },
        });
        if (res.enrolled > 0) {
          enrolled++;
          await syncProfileAndEventToKlaviyo({
            eventToggleKey: "winBack",
            metricName: "Win-Back Flow Entered",
            email,
            name: info.name,
            properties: {
              InactivityDays: inactivityDays,
              LastOrderAt: new Date(info.lastOrderMs).toISOString(),
            },
          });
        }
      }
    } catch (err) {
      console.warn("[EmailAutomations] Win-Back sweep notice:", err);
    }

    return enrolled;
  }

  async function processDueAutomationJobs(baseUrlOverride?: string): Promise<{
    processed: number;
    sent: number;
    skipped: number;
    failed: number;
    abandonedEnrolled: number;
  }> {
    if (isProcessingQueue) {
      return { processed: 0, sent: 0, skipped: 0, failed: 0, abandonedEnrolled: 0 };
    }

    const db = getDb();
    if (!db) {
      return { processed: 0, sent: 0, skipped: 0, failed: 0, abandonedEnrolled: 0 };
    }

    isProcessingQueue = true;
    let processed = 0;
    let sent = 0;
    let skipped = 0;
    let failed = 0;
    let abandonedEnrolled = 0;

    try {
      const flows = await ensureSeededFlows();
      const flowMap = new Map(flows.map((f) => [f.id, f]));

      abandonedEnrolled = await sweepAbandonedCarts(flows);

      if (Date.now() - lastWinBackSweepAt > 60 * 60 * 1000) {
        lastWinBackSweepAt = Date.now();
        await runWinBackSweep(flows).catch(() => 0);
      }

      const scheduledSnap = await fsGetDocs(
        fsQuery(fsCollection(db, "automation_jobs"), fsWhere("status", "==", "scheduled"))
      );
      const nowMs = Date.now();
      const baseUrl =
        baseUrlOverride ||
        process.env.APP_URL ||
        "http://localhost:3000";

      const dueDocs = scheduledSnap.docs
        .map((d) => ({ ref: d.ref, data: d.data() as any }))
        .filter((item) => new Date(item.data.runAt || 0).getTime() <= nowMs)
        .sort((a, b) => new Date(a.data.runAt).getTime() - new Date(b.data.runAt).getTime())
        .slice(0, 25);

      const mailConfig = getGmailTransporter();

      for (const { ref, data: job } of dueDocs) {
        processed++;
        const flow = flowMap.get(job.flowId);
        const step = flow?.steps?.find((s) => s.id === job.stepId);

        if (!flow || !step || flow.status !== "active") {
          await fsUpdateDoc(ref, {
            status: "skipped",
            skipReason: !flow || !step ? "Flow or step no longer exists" : "Flow paused before execution",
            executedAt: new Date().toISOString(),
          }).catch(() => null);
          skipped++;
          continue;
        }

        const nowDate = new Date(nowMs);
        const flowRangeEval = evaluateRunDateRange(flow, nowDate);
        if (!flowRangeEval.inRange) {
          await fsUpdateDoc(ref, {
            status: "skipped",
            skipReason: `Outside flow run date range (${flowRangeEval.reason || "inactive window"})`,
            executedAt: new Date().toISOString(),
          }).catch(() => null);
          skipped++;
          continue;
        }

        const stepRangeEval = evaluateRunDateRange(step, nowDate);
        if (!stepRangeEval.inRange) {
          await fsUpdateDoc(ref, {
            status: "skipped",
            skipReason: `Outside email step run date range (${stepRangeEval.reason || "inactive window"})`,
            executedAt: new Date().toISOString(),
          }).catch(() => null);
          skipped++;
          continue;
        }

        const recipientEmail = String(job.recipientEmail || "").trim().toLowerCase();
        if (!isValidEmailAddress(recipientEmail)) {
          await fsUpdateDoc(ref, {
            status: "failed",
            errorMessage: "Invalid recipient email address",
            executedAt: new Date().toISOString(),
          }).catch(() => null);
          failed++;
          continue;
        }

        if (await isRecipientUnsubscribed(recipientEmail)) {
          await fsUpdateDoc(ref, {
            status: "skipped",
            skipReason: "Recipient unsubscribed from marketing emails",
            executedAt: new Date().toISOString(),
          }).catch(() => null);
          skipped++;
          continue;
        }

        if (step.skipIfConverted && (await hasCustomerConvertedSince(recipientEmail, job.createdAt))) {
          await fsUpdateDoc(ref, {
            status: "skipped",
            skipReason: "Customer placed an order after entering flow",
            executedAt: new Date().toISOString(),
          }).catch(() => null);
          await fsUpdateDoc(fsDoc(db, "email_flows", flow.id), {
            convertedCount: (Number(flow.convertedCount) || 0) + 1,
            updatedAt: new Date().toISOString(),
          }).catch(() => null);
          skipped++;
          continue;
        }

        let promoCode = "";
        if (step.attachCoupon) {
          promoCode = await mintAutoCouponForStep(step, recipientEmail, flow.name);
        }

        const ctx = job.contextData || {};
        const { subject, html } = renderEmailHtmlFromStep(step, flow, {
          email: recipientEmail,
          firstName: job.recipientName || "Adventurer",
          promoCode,
          orderId: ctx.orderId,
          orderTotal: ctx.orderTotal,
          productTitle: ctx.productTitle,
          cartItemsHtml: ctx.cartItemsHtml,
          baseUrl,
        });

        const unsubUrl = `${baseUrl}/api/unsubscribe?email=${encodeURIComponent(recipientEmail)}`;
        let messageId = `sim_auto_${Date.now().toString(36)}`;
        let deliveryNote = "Logged (Gmail SMTP not configured)";

        if (mailConfig) {
          try {
            const info = await mailConfig.transporter.sendMail({
              from: `"Fantasy Forge Creations" <${mailConfig.user}>`,
              to: recipientEmail,
              subject,
              headers: {
                "List-Unsubscribe": `<${unsubUrl}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              },
              html,
            });
            messageId = info.messageId || messageId;
            deliveryNote = "Delivered via Gmail SMTP";
          } catch (mailErr: any) {
            await fsUpdateDoc(ref, {
              status: "failed",
              errorMessage: mailErr?.message || "SMTP delivery failed",
              executedAt: new Date().toISOString(),
            }).catch(() => null);
            failed++;
            continue;
          }
        }

        await fsUpdateDoc(ref, {
          status: "sent",
          promoCodeGenerated: promoCode || null,
          messageId,
          skipReason: mailConfig ? null : deliveryNote,
          executedAt: new Date().toISOString(),
        }).catch(() => null);

        await fsSetDoc(
          fsDoc(db, "email_logs", `auto_${job.id}`),
          stripUndefinedDeep({
            id: `auto_${job.id}`,
            triggerEvent: `flow:${flow.triggerType}`,
            recipientEmail,
            templateId: flow.id,
            templateName: `${flow.name} · ${step.name}`,
            subject,
            renderedHtml: html,
            ...(promoCode ? { perkGranted: `ONE-TIME CODE: ${promoCode}` } : {}),
            status: mailConfig ? "delivered" : "test",
            sentAt: new Date().toISOString(),
          })
        ).catch(() => null);

        flow.sentCount = (Number(flow.sentCount) || 0) + 1;
        await fsUpdateDoc(fsDoc(db, "email_flows", flow.id), {
          sentCount: flow.sentCount,
          updatedAt: new Date().toISOString(),
        }).catch(() => null);

        sent++;
      }
    } catch (err) {
      console.error("[EmailAutomations] Worker error:", err);
    } finally {
      isProcessingQueue = false;
    }

    return { processed, sent, skipped, failed, abandonedEnrolled };
  }

  // Background 60s queue worker
  const timer = setInterval(() => {
    processDueAutomationJobs().catch(() => null);
  }, 60 * 1000);
  if (typeof timer.unref === "function") timer.unref();

  // ---------------- ADMIN FLOWS ENDPOINTS ----------------
  app.get("/api/automations/flows", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const flows = await ensureSeededFlows();
    return res.json({ success: true, flows });
  });

  app.post("/api/automations/flows", async (req, res) => {
    try {
      const adminAuth = await verifyAdminAuth(req);
      if (!adminAuth.ok) {
        return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
      }

      const db = getDb();
      const payload = req.body as Partial<EmailFlow>;
      if (!payload || !payload.id || !payload.name || !payload.triggerType) {
        return res.status(400).json({ success: false, error: "Flow id, name, and triggerType are required." });
      }

      const flowStart = normalizeYmdDate(payload.startDate);
      const flowEnd = normalizeYmdDate(payload.endDate);
      if (flowStart && flowEnd && flowStart > flowEnd) {
        return res.status(400).json({
          success: false,
          error: `Flow start date (${flowStart}) cannot be after end date (${flowEnd}).`,
        });
      }

      const rawSteps = Array.isArray(payload.steps) ? payload.steps : [];
      for (let i = 0; i < rawSteps.length; i++) {
        const stepStart = normalizeYmdDate(rawSteps[i]?.startDate);
        const stepEnd = normalizeYmdDate(rawSteps[i]?.endDate);
        if (stepStart && stepEnd && stepStart > stepEnd) {
          return res.status(400).json({
            success: false,
            error: `Step "${rawSteps[i]?.name || i + 1}" start date (${stepStart}) cannot be after end date (${stepEnd}).`,
          });
        }
      }

      const normalizedSteps = rawSteps.map((s, idx) =>
        stripUndefinedDeep({
          ...s,
          id: s.id || `step_${Date.now()}_${idx}`,
          stepOrder: idx + 1,
          delayValue: Math.max(0, Number(s.delayValue) || 0),
          delayUnit: (["minutes", "hours", "days"].includes(s.delayUnit) ? s.delayUnit : "hours") as DelayUnit,
          couponValue: Math.max(0, Number(s.couponValue) || 10),
          couponExpiryDays: Math.max(1, Number(s.couponExpiryDays) || 7),
          startDate: normalizeYmdDate(s.startDate),
          endDate: normalizeYmdDate(s.endDate),
        })
      );

      const savedFlow: EmailFlow = stripUndefinedDeep({
        id: String(payload.id).trim(),
        name: String(payload.name).trim(),
        description: String(payload.description || "").trim(),
        triggerType: payload.triggerType,
        status: payload.status === "paused" ? "paused" : "active",
        startDate: flowStart,
        endDate: flowEnd,
        ...(payload.inactivityDays !== undefined && payload.inactivityDays !== null
          ? { inactivityDays: Math.max(7, Number(payload.inactivityDays) || 45) }
          : {}),
        ...(payload.abandonThresholdMinutes !== undefined && payload.abandonThresholdMinutes !== null
          ? { abandonThresholdMinutes: Math.max(5, Number(payload.abandonThresholdMinutes) || 30) }
          : {}),
        steps: normalizedSteps,
        enrolledCount: Number(payload.enrolledCount) || 0,
        sentCount: Number(payload.sentCount) || 0,
        convertedCount: Number(payload.convertedCount) || 0,
        updatedAt: new Date().toISOString(),
      });

      if (db) {
        await fsSetDoc(fsDoc(db, "email_flows", savedFlow.id), savedFlow, { merge: true });
      }

      return res.json({ success: true, flow: savedFlow });
    } catch (err: any) {
      console.error("[EmailAutomations] Save flow error:", err);
      return res.status(500).json({ success: false, error: err?.message || "Failed to save email flow." });
    }
  });

  app.post("/api/automations/flows/:id/toggle", async (req, res) => {
    try {
      const adminAuth = await verifyAdminAuth(req);
      if (!adminAuth.ok) {
        return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
      }
      const db = getDb();
      const flowId = String(req.params.id || "").trim();
      const desiredStatus = req.body?.status === "paused" ? "paused" : "active";
      if (db && flowId) {
        await fsUpdateDoc(fsDoc(db, "email_flows", flowId), {
          status: desiredStatus,
          updatedAt: new Date().toISOString(),
        }).catch(async () => {
          const flows = await ensureSeededFlows();
          const found = flows.find((f) => f.id === flowId);
          if (found) {
            await fsSetDoc(
              fsDoc(db, "email_flows", flowId),
              stripUndefinedDeep({
                ...found,
                status: desiredStatus,
                updatedAt: new Date().toISOString(),
              })
            );
          }
        });
      }
      return res.json({ success: true, id: flowId, status: desiredStatus });
    } catch (err: any) {
      console.error("[EmailAutomations] Toggle flow error:", err);
      return res.status(500).json({ success: false, error: err?.message || "Failed to toggle flow status." });
    }
  });

  app.post("/api/automations/flows/:id/test-step", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }

    const { stepId, testEmail, mintLiveCoupon } = req.body || {};
    const cleanEmail = String(testEmail || "").trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) {
      return res.status(400).json({ success: false, error: "Enter a valid test recipient email." });
    }

    const flows = await ensureSeededFlows();
    const flow = flows.find((f) => f.id === req.params.id);
    if (!flow) return res.status(404).json({ success: false, error: "Flow not found." });

    const step = flow.steps.find((s) => s.id === stepId) || flow.steps[0];
    if (!step) return res.status(400).json({ success: false, error: "Flow has no email steps." });

    let promoCode = "";
    if (step.attachCoupon) {
      promoCode = mintLiveCoupon
        ? await mintAutoCouponForStep(step, cleanEmail, `${flow.name} (Test)`)
        : `${(step.couponPrefix || "FORGE").toUpperCase()}-TEST`;
    }

    const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:3000";
    const proto = req.headers["x-forwarded-proto"] || "http";
    const baseUrl = `${proto}://${host}`;

    const { subject, html } = renderEmailHtmlFromStep(step, flow, {
      email: cleanEmail,
      firstName: "Adventurer",
      promoCode,
      orderId: "ORD-TEST-4821",
      orderTotal: "$64.50",
      productTitle: "Dragonscale Heavyweight Hoodie",
      cartItemsHtml: buildCartItemsHtml([
        { name: "Dragonscale Heavyweight Hoodie", quantity: 1, selectedVariant: { size: "L", color: "Obsidian", price: 54 } },
      ]),
      baseUrl,
    });

    const mailConfig = getGmailTransporter();
    if (mailConfig) {
      try {
        const info = await mailConfig.transporter.sendMail({
          from: `"Fantasy Forge Creations" <${mailConfig.user}>`,
          to: cleanEmail,
          subject: `[TEST] ${subject}`,
          html,
        });
        return res.json({
          success: true,
          simulated: false,
          promoCode: promoCode || undefined,
          messageId: info.messageId,
          message: `Test step delivered to ${cleanEmail}${promoCode ? ` with code ${promoCode}` : ""}.`,
        });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || "SMTP send error" });
      }
    }

    return res.json({
      success: true,
      simulated: true,
      promoCode: promoCode || undefined,
      message: `Test preview validated for ${cleanEmail} (Gmail SMTP not configured on server; configure GMAIL_USER & GMAIL_APP_PASSWORD to deliver to external inboxes).`,
    });
  });

  // ---------------- QUEUE & STOCK ALERTS ADMIN ENDPOINTS ----------------
  app.get("/api/automations/jobs", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const db = getDb();
    if (!db) return res.json({ success: true, jobs: [], stockAlerts: [] });

    try {
      const [jobsSnap, alertsSnap] = await Promise.all([
        fsGetDocs(fsCollection(db, "automation_jobs")),
        fsGetDocs(fsCollection(db, "stock_alerts")),
      ]);

      const jobs = jobsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 150);

      const stockAlerts = alertsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as any) }))
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 150);

      return res.json({ success: true, jobs, stockAlerts });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to load queue jobs." });
    }
  });

  app.post("/api/automations/jobs/:id/cancel", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const db = getDb();
    if (db) {
      await fsUpdateDoc(fsDoc(db, "automation_jobs", String(req.params.id)), {
        status: "cancelled",
        skipReason: "Manually cancelled by admin",
        executedAt: new Date().toISOString(),
      }).catch(() => null);
    }
    return res.json({ success: true });
  });

  app.post("/api/automations/process-queue", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:3000";
    const proto = req.headers["x-forwarded-proto"] || "http";
    const result = await processDueAutomationJobs(`${proto}://${host}`);
    return res.json({ success: true, ...result });
  });

  app.post("/api/automations/win-back-sweep", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const enrolled = await runWinBackSweep();
    return res.json({ success: true, enrolled });
  });

  app.post("/api/stock-alerts/notify", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const { productId, productTitle } = req.body || {};
    if (!productId) {
      return res.status(400).json({ success: false, error: "productId is required." });
    }
    const notified = await triggerRestockAlertsForProduct(String(productId), String(productTitle || ""));
    return res.json({ success: true, notified });
  });

  app.delete("/api/stock-alerts/:id", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const db = getDb();
    if (db) {
      await fsDeleteDoc(fsDoc(db, "stock_alerts", String(req.params.id))).catch(() => null);
    }
    return res.json({ success: true });
  });

  // ---------------- KLAVIYO CONFIGURATION & SYNC ENDPOINTS ----------------
  app.get("/api/klaviyo/config", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const bearerToken = extractBearerToken(req);
    const { config, privateApiKey } = await getStoredKlaviyoConfig(bearerToken);
    const db = getDb();
    let logs: any[] = [];
    if (db) {
      try {
        const snap = await fsGetDocs(fsCollection(db, "klaviyo_sync_logs"));
        logs = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }))
          .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime())
          .slice(0, 40);
      } catch (_) {}
    }

    return res.json({
      success: true,
      config: {
        enabled: config.enabled,
        configured: Boolean(privateApiKey),
        maskedPrivateKey: maskApiKey(privateApiKey),
        publicSiteId: config.publicSiteId || "",
        defaultListId: config.defaultListId || "",
        revision: config.revision || "2026-10-15",
        subscribeOnNewsletter: config.subscribeOnNewsletter !== false,
        syncEvents: { ...DEFAULT_SYNC_EVENTS, ...(config.syncEvents || {}) },
        updatedAt: config.updatedAt || "",
      },
      logs,
    });
  });

  app.post("/api/klaviyo/config", async (req, res) => {
    try {
      const adminAuth = await verifyAdminAuth(req);
      if (!adminAuth.ok) {
        return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
      }
      const bearerToken = extractBearerToken(req);

      const {
        enabled,
        privateApiKey,
        clearPrivateKey,
        publicSiteId,
        defaultListId,
        revision,
        subscribeOnNewsletter,
        syncEvents,
      } = req.body || {};

      const existing = await getStoredKlaviyoConfig(bearerToken);
      const resolvedKey = clearPrivateKey
        ? ""
        : typeof privateApiKey === "string" && privateApiKey.trim()
        ? privateApiKey.trim()
        : existing.privateApiKey;

      const updatedRecord: StoredKlaviyoConfig = stripUndefinedDeep({
        enabled: Boolean(enabled) && Boolean(resolvedKey),
        encryptedPrivateApiKey: resolvedKey ? encryptSecret(resolvedKey) : "",
        publicSiteId: typeof publicSiteId === "string" ? publicSiteId.trim() : existing.config.publicSiteId || "",
        defaultListId: typeof defaultListId === "string" ? defaultListId.trim() : existing.config.defaultListId || "",
        revision: typeof revision === "string" && revision.trim() ? revision.trim() : existing.config.revision || "2026-10-15",
        subscribeOnNewsletter:
          typeof subscribeOnNewsletter === "boolean"
            ? subscribeOnNewsletter
            : existing.config.subscribeOnNewsletter,
        syncEvents: {
          ...DEFAULT_SYNC_EVENTS,
          ...(existing.config.syncEvents || {}),
          ...(syncEvents && typeof syncEvents === "object" ? syncEvents : {}),
        },
        updatedAt: new Date().toISOString(),
      });

      try {
        const dataDir = path.dirname(KLAVIYO_CONFIG_FILE);
        if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
        fs.writeFileSync(
          KLAVIYO_CONFIG_FILE,
          JSON.stringify(updatedRecord, null, 2),
          { encoding: "utf-8", mode: 0o600 }
        );
      } catch (_) {}

      if (bearerToken) {
        await writeKlaviyoVaultToFirestoreWithToken(bearerToken, updatedRecord);
      }

      return res.json({
        success: true,
        config: {
          enabled: updatedRecord.enabled,
          configured: Boolean(resolvedKey),
          maskedPrivateKey: maskApiKey(resolvedKey),
          publicSiteId: updatedRecord.publicSiteId,
          defaultListId: updatedRecord.defaultListId,
          revision: updatedRecord.revision,
          subscribeOnNewsletter: updatedRecord.subscribeOnNewsletter,
          syncEvents: updatedRecord.syncEvents,
          updatedAt: updatedRecord.updatedAt,
        },
      });
    } catch (err: any) {
      console.error("[Klaviyo Config Error]:", err);
      return res.status(500).json({ success: false, error: err?.message || "Failed saving Klaviyo configuration." });
    }
  });

  app.post("/api/klaviyo/test", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const { privateApiKey, revision } = req.body || {};
    const listRes = await klaviyoFetch(
      "GET",
      "/lists/",
      undefined,
      typeof privateApiKey === "string" && privateApiKey.trim() ? privateApiKey.trim() : undefined,
      typeof revision === "string" && revision.trim() ? revision.trim() : undefined
    );

    if (!listRes.ok) {
      await logKlaviyoSync({
        action: "test_connection",
        status: "error",
        httpStatus: listRes.status,
        message: listRes.error || "Klaviyo authentication failed",
      });
      return res.status(listRes.status >= 400 ? listRes.status : 400).json({
        success: false,
        error: listRes.error || "Unable to connect to Klaviyo API.",
      });
    }

    const lists = Array.isArray(listRes.data?.data)
      ? listRes.data.data.map((l: any) => ({
          id: l.id,
          name: l.attributes?.name || l.id,
        }))
      : [];

    await logKlaviyoSync({
      action: "test_connection",
      status: "success",
      httpStatus: listRes.status,
      message: `Verified Klaviyo connection (${lists.length} list${lists.length === 1 ? "" : "s"} found)`,
    });

    return res.json({
      success: true,
      lists,
      message: `Connected to Klaviyo API (${lists.length} list${lists.length === 1 ? "" : "s"} retrieved).`,
    });
  });

  app.post("/api/klaviyo/backfill", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }

    const { config, privateApiKey } = await getStoredKlaviyoConfig();
    if (!privateApiKey) {
      return res.status(400).json({ success: false, error: "Save a Klaviyo Private API Key first." });
    }

    const db = getDb();
    if (!db) return res.json({ success: true, synced: 0 });

    const seen = new Map<string, { email: string; name?: string; optedIn: boolean }>();

    try {
      const subSnap = await fsGetDocs(fsCollection(db, "newsletter_subscribers"));
      subSnap.docs.forEach((d) => {
        const data = d.data() as any;
        const email = String(data.email || "").trim().toLowerCase();
        if (isValidEmailAddress(email) && data.emailOptIn !== false && data.status !== "unsubscribed") {
          seen.set(email, { email, name: data.displayName || "", optedIn: true });
        }
      });

      const usersSnap = await fsGetDocs(fsCollection(db, "users"));
      usersSnap.docs.forEach((d) => {
        const data = d.data() as any;
        const email = String(data.email || "").trim().toLowerCase();
        if (isValidEmailAddress(email) && data.emailOptIn !== false) {
          const prev = seen.get(email);
          seen.set(email, {
            email,
            name: data.displayName || prev?.name || "",
            optedIn: prev?.optedIn || Boolean(data.emailOptIn),
          });
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed reading contacts." });
    }

    let synced = 0;
    let errors = 0;
    const contacts = Array.from(seen.values()).slice(0, 100);
    for (const contact of contacts) {
      const nameParts = String(contact.name || "").trim().split(/\s+/).filter(Boolean);
      const profRes = await klaviyoFetch("POST", "/profiles/", {
        data: {
          type: "profile",
          attributes: {
            email: contact.email,
            ...(nameParts[0] ? { first_name: nameParts[0] } : {}),
            ...(nameParts.length > 1 ? { last_name: nameParts.slice(1).join(" ") } : {}),
          },
        },
      });
      if (profRes.ok || profRes.status === 409) {
        synced++;
      } else {
        errors++;
      }
    }

    if (config.defaultListId && contacts.some((c) => c.optedIn)) {
      const optedInProfiles = contacts
        .filter((c) => c.optedIn)
        .map((c) => ({
          type: "profile",
          attributes: {
            email: c.email,
            subscriptions: { email: { marketing: { consent: "SUBSCRIBED" } } },
          },
        }));

      await klaviyoFetch("POST", "/profile-subscription-bulk-create-jobs/", {
        data: {
          type: "profile-subscription-bulk-create-job",
          attributes: { profiles: { data: optedInProfiles } },
          relationships: { list: { data: { type: "list", id: config.defaultListId.trim() } } },
        },
      });
    }

    await logKlaviyoSync({
      action: "backfill_contacts",
      status: errors === 0 ? "success" : "error",
      message: `Synced ${synced} contacts to Klaviyo (${errors} failed)`,
    });

    return res.json({ success: true, synced, errors });
  });

  // ---------------- STOREFRONT EVENT ENDPOINTS ----------------
  app.post("/api/automations/cart-activity", async (req, res) => {
    try {
      const { email, displayName, items, subtotal, source } = req.body || {};
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!isValidEmailAddress(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid email required for cart session." });
      }

      const db = getDb();
      const safeItems = Array.isArray(items) ? items.slice(0, 30) : [];
      const sessionKey = cleanEmail.replace(/[^a-z0-9]/g, "_");

      if (db) {
        if (safeItems.length === 0) {
          await fsSetDoc(
            fsDoc(db, "cart_sessions", sessionKey),
            {
              id: sessionKey,
              email: cleanEmail,
              items: [],
              subtotal: 0,
              recoveredAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => null);
          return res.json({ success: true, cleared: true });
        }

        await fsSetDoc(
          fsDoc(db, "cart_sessions", sessionKey),
          {
            id: sessionKey,
            email: cleanEmail,
            displayName: String(displayName || "").trim(),
            items: safeItems,
            subtotal: Number(subtotal || 0),
            updatedAt: new Date().toISOString(),
            abandonedEnrolledAt: null,
            recoveredAt: null,
          },
          { merge: true }
        ).catch(() => null);
      }

      if (safeItems.length > 0 && source === "checkout") {
        await syncProfileAndEventToKlaviyo({
          eventToggleKey: "checkout",
          metricName: "Started Checkout",
          email: cleanEmail,
          name: displayName,
          value: Number(subtotal || 0),
          properties: {
            ItemCount: safeItems.length,
            Items: safeItems.slice(0, 5).map((i: any) => i.name || i.title || "Item"),
          },
        }).catch(() => null);
      }

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Cart activity update failed" });
    }
  });

  app.post("/api/automations/events/order-placed", async (req, res) => {
    try {
      const { orderId, email, name, total, items } = req.body || {};
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!isValidEmailAddress(cleanEmail)) {
        return res.status(400).json({ success: false, error: "Valid email is required." });
      }

      // Optionally verify signed-in caller if Authorization header is passed
      if (req.headers.authorization) {
        await verifyUserAuth(req).catch(() => null);
      }

      await triggerOrderPlacedAutomations({
        orderId: String(orderId || `ORD-${Date.now().toString(36).toUpperCase()}`),
        email: cleanEmail,
        name: String(name || "").trim(),
        total: Number(total || 0),
        items: Array.isArray(items) ? items : [],
      });

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to trigger order automations" });
    }
  });

  app.post("/api/stock-alerts", async (req, res) => {
    try {
      const { email, productId, productTitle, variantLabel, productUrl } = req.body || {};
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!isValidEmailAddress(cleanEmail) || !productId) {
        return res.status(400).json({ success: false, error: "Valid email and productId are required." });
      }

      const db = getDb();
      const alertId = `stk_${String(productId).replace(/[^a-zA-Z0-9_-]/g, "")}_${cleanEmail.replace(/[^a-z0-9]/g, "_")}`;
      if (db) {
        await fsSetDoc(fsDoc(db, "stock_alerts", alertId), {
          id: alertId,
          email: cleanEmail,
          productId: String(productId),
          productTitle: String(productTitle || "Product"),
          variantLabel: String(variantLabel || ""),
          productUrl: String(productUrl || "/catalog"),
          status: "waiting",
          createdAt: new Date().toISOString(),
        });
      }

      await syncProfileAndEventToKlaviyo({
        eventToggleKey: "backInStock",
        metricName: "Subscribed to Back in Stock",
        email: cleanEmail,
        properties: {
          ProductId: String(productId),
          ProductTitle: String(productTitle || "Product"),
          Variant: String(variantLabel || ""),
        },
        uniqueId: alertId,
      }).catch(() => null);

      return res.json({
        success: true,
        message: "You are on the restock alert list! We will email you the moment it is back in stock.",
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to register stock alert." });
    }
  });

  // ---------------- LIFECYCLE HELPERS CALLED BY EXISTING SERVER ROUTES ----------------
  async function triggerWelcomeAutomations(params: {
    email: string;
    name?: string;
    source?: string;
    subscribeToList?: boolean;
  }) {
    const cleanEmail = String(params.email || "").trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) return;
    await enrollInEmailFlow("welcome_series", {
      email: cleanEmail,
      name: params.name,
      contextData: { source: params.source || "website" },
    }).catch(() => null);

    await syncProfileAndEventToKlaviyo({
      eventToggleKey: "welcome",
      metricName: "Joined Newsletter",
      email: cleanEmail,
      name: params.name,
      subscribeToList: params.subscribeToList !== false,
      properties: { Source: params.source || "website" },
    }).catch(() => null);
  }

  async function triggerOrderPlacedAutomations(params: {
    orderId: string;
    email: string;
    name?: string;
    total: number;
    items?: any[];
  }) {
    const cleanEmail = String(params.email || "").trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) return;

    const db = getDb();
    if (db) {
      const sessionKey = cleanEmail.replace(/[^a-z0-9]/g, "_");
      await fsSetDoc(
        fsDoc(db, "cart_sessions", sessionKey),
        {
          id: sessionKey,
          email: cleanEmail,
          recoveredAt: new Date().toISOString(),
          items: [],
          subtotal: 0,
        },
        { merge: true }
      ).catch(() => null);
    }

    await cancelPendingJobsForRecipient({
      email: cleanEmail,
      triggerTypes: ["abandoned_cart", "win_back", "welcome_series"],
      reason: `Converted with order ${params.orderId}`,
    });

    await enrollInEmailFlow("post_purchase", {
      email: cleanEmail,
      name: params.name,
      contextData: {
        orderId: `#${String(params.orderId).slice(0, 8).toUpperCase()}`,
        rawOrderId: params.orderId,
        orderTotal: `$${Number(params.total || 0).toFixed(2)}`,
      },
    }).catch(() => null);

    await syncProfileAndEventToKlaviyo({
      eventToggleKey: "orderPlaced",
      metricName: "Placed Order",
      email: cleanEmail,
      name: params.name,
      value: Number(params.total || 0),
      uniqueId: `order_${params.orderId}`,
      properties: {
        OrderId: params.orderId,
        ItemCount: Array.isArray(params.items) ? params.items.length : 0,
        ItemNames: Array.isArray(params.items)
          ? params.items.slice(0, 10).map((i: any) => i.name || i.title || "Item")
          : [],
      },
    }).catch(() => null);
  }

  async function triggerOrderCancelledAutomations(params: {
    orderId: string;
    email: string;
    name?: string;
    total: number;
    reason?: string;
  }) {
    const cleanEmail = String(params.email || "").trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) return;

    await cancelPendingJobsForRecipient({
      email: cleanEmail,
      triggerTypes: ["post_purchase"],
      reason: `Order ${params.orderId} cancelled`,
    });

    await enrollInEmailFlow("order_cancelled", {
      email: cleanEmail,
      name: params.name,
      contextData: {
        orderId: `#${String(params.orderId).slice(0, 8).toUpperCase()}`,
        rawOrderId: params.orderId,
        orderTotal: `$${Number(params.total || 0).toFixed(2)}`,
        cancelReason: params.reason || "",
      },
    }).catch(() => null);

    await syncProfileAndEventToKlaviyo({
      eventToggleKey: "orderCancelled",
      metricName: "Cancelled Order",
      email: cleanEmail,
      name: params.name,
      value: Number(params.total || 0),
      uniqueId: `cancel_${params.orderId}`,
      properties: {
        OrderId: params.orderId,
        Reason: params.reason || "Cancelled",
      },
    }).catch(() => null);
  }

  async function triggerRestockAlertsForProduct(productId: string, productTitle?: string): Promise<number> {
    const db = getDb();
    if (!db) return 0;
    let notified = 0;

    try {
      const snap = await fsGetDocs(
        fsQuery(fsCollection(db, "stock_alerts"), fsWhere("status", "==", "waiting"))
      );
      for (const docSnap of snap.docs) {
        const alert = docSnap.data() as any;
        if (String(alert.productId) !== String(productId)) continue;
        const email = String(alert.email || "").trim().toLowerCase();
        if (!isValidEmailAddress(email)) continue;

        await fsUpdateDoc(docSnap.ref, {
          status: "notified",
          notifiedAt: new Date().toISOString(),
        }).catch(() => null);

        await enrollInEmailFlow("back_in_stock", {
          email,
          contextData: {
            productId,
            productTitle: productTitle || alert.productTitle || "Popular Item",
            variantLabel: alert.variantLabel || "",
          },
        });

        await syncProfileAndEventToKlaviyo({
          eventToggleKey: "backInStock",
          metricName: "Back in Stock Alert Sent",
          email,
          properties: {
            ProductId: productId,
            ProductTitle: productTitle || alert.productTitle || "Product",
          },
          uniqueId: `restock_${docSnap.id}_${Date.now()}`,
        }).catch(() => null);

        notified++;
      }
    } catch (err) {
      console.warn("[EmailAutomations] Restock alert error:", err);
    }

    return notified;
  }

  return {
    triggerWelcomeAutomations,
    triggerOrderPlacedAutomations,
    triggerOrderCancelledAutomations,
    triggerRestockAlertsForProduct,
    processDueAutomationJobs,
  };
}
