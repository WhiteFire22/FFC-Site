import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  AiSeoConfig,
  IndexNowHistoryEntry,
  SocialLinksConfig,
  buildCatalogCollectionJsonLd,
  buildWebPageJsonLd,
} from "../src/utils/seoUtils";
import { escapeXml } from "../src/lib/productFeeds";

const AI_SEO_CONFIG_PATH = path.join(process.cwd(), "data", "ai-seo-config.json");
const INDEXNOW_KEY_REGEX = /^[a-zA-Z0-9-]{8,128}$/;
const SOCIAL_KEYS: Array<keyof SocialLinksConfig> = [
  "instagram",
  "tiktok",
  "facebook",
  "youtube",
  "twitter",
  "pinterest",
  "discord",
];

let cachedAiSeoConfig: AiSeoConfig | null = null;
let cachedAiSeoFetchedAt = 0;
const AI_SEO_CACHE_TTL_MS = 60 * 1000;

export function generateIndexNowKey(): string {
  return crypto.randomBytes(16).toString("hex");
}

export function sanitizeBingVerificationCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Allow admin to paste either the raw token OR the full <meta name="msvalidate.01" content="..."> tag
  const metaMatch = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  const extracted = (metaMatch ? metaMatch[1] : trimmed).trim();
  // Restrict to safe alphanumeric / hex / underscore / hyphen tokens
  return extracted.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
}

export function sanitizeSocialLinks(raw: unknown): SocialLinksConfig {
  const clean: SocialLinksConfig = {};
  if (!raw || typeof raw !== "object") return clean;
  for (const key of SOCIAL_KEYS) {
    const val = (raw as Record<string, unknown>)[key];
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed && /^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
        clean[key] = trimmed.slice(0, 300);
      }
    }
  }
  return clean;
}

function readLocalAiSeoConfig(): Partial<AiSeoConfig> | null {
  try {
    if (fs.existsSync(AI_SEO_CONFIG_PATH)) {
      const raw = fs.readFileSync(AI_SEO_CONFIG_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch (err) {
    console.warn("[AiSeoConfig Local Read Warning]:", err);
  }
  return null;
}

function writeLocalAiSeoConfig(config: AiSeoConfig): void {
  try {
    const dir = path.dirname(AI_SEO_CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(AI_SEO_CONFIG_PATH, JSON.stringify(config, null, 2), "utf-8");
  } catch (err) {
    console.warn("[AiSeoConfig Local Write Warning]:", err);
  }
}

function decodeSimpleFirestoreValue(val: any): any {
  if (!val || typeof val !== "object") return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return Array.isArray(val.arrayValue?.values)
      ? val.arrayValue.values.map(decodeSimpleFirestoreValue)
      : [];
  }
  if ("mapValue" in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeSimpleFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchFirestoreAiSeoConfig(
  firebaseProjectId?: string,
  firestoreDatabaseId?: string
): Promise<Partial<AiSeoConfig> | null> {
  if (!firebaseProjectId || !firestoreDatabaseId) return null;
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/${firestoreDatabaseId}/documents/site_settings/ai_seo_config`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    const resp = await fetch(docUrl, { signal: controller.signal });
    clearTimeout(timeout);
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!data?.fields) return null;
    const decoded: Record<string, any> = {};
    for (const [k, v] of Object.entries(data.fields)) {
      decoded[k] = decodeSimpleFirestoreValue(v);
    }
    return decoded as Partial<AiSeoConfig>;
  } catch {
    return null;
  }
}

export async function getAiSeoConfig(options?: {
  forceRefresh?: boolean;
  firebaseProjectId?: string;
  firestoreDatabaseId?: string;
}): Promise<AiSeoConfig> {
  const now = Date.now();
  if (!options?.forceRefresh && cachedAiSeoConfig && now - cachedAiSeoFetchedAt < AI_SEO_CACHE_TTL_MS) {
    return cachedAiSeoConfig;
  }

  const local = readLocalAiSeoConfig() || {};
  const remote = (await fetchFirestoreAiSeoConfig(options?.firebaseProjectId, options?.firestoreDatabaseId)) || {};

  // Prefer whichever was updated more recently if both exist, while keeping local IndexNow history merged
  const localTs = Date.parse(String(local.updatedAt || "")) || 0;
  const remoteTs = Date.parse(String(remote.updatedAt || "")) || 0;
  const primary = remoteTs > localTs ? remote : local;
  const secondary = remoteTs > localTs ? local : remote;

  const rawKey =
    (typeof primary.indexNowKey === "string" && INDEXNOW_KEY_REGEX.test(primary.indexNowKey.trim())
      ? primary.indexNowKey.trim()
      : null) ||
    (typeof secondary.indexNowKey === "string" && INDEXNOW_KEY_REGEX.test(secondary.indexNowKey.trim())
      ? secondary.indexNowKey.trim()
      : null) ||
    generateIndexNowKey();

  const bingVerificationCode = sanitizeBingVerificationCode(
    primary.bingVerificationCode ?? secondary.bingVerificationCode ?? ""
  );

  const socialLinks = sanitizeSocialLinks(
    primary.socialLinks && Object.keys(primary.socialLinks).length > 0
      ? primary.socialLinks
      : secondary.socialLinks
  );

  const autoPingIndexNow =
    typeof primary.autoPingIndexNow === "boolean"
      ? primary.autoPingIndexNow
      : typeof secondary.autoPingIndexNow === "boolean"
        ? secondary.autoPingIndexNow
        : true;

  const combinedHistory: IndexNowHistoryEntry[] = [];
  const seenKeys = new Set<string>();
  const rawHistories = [
    ...(Array.isArray(local.indexNowHistory) ? local.indexNowHistory : []),
    ...(Array.isArray(remote.indexNowHistory) ? remote.indexNowHistory : []),
  ];
  for (const entry of rawHistories) {
    if (!entry || !entry.timestamp) continue;
    const dedupeKey = `${entry.timestamp}_${entry.urlCount}_${entry.statusCode}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    combinedHistory.push(entry);
  }
  combinedHistory.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  const resolved: AiSeoConfig = {
    indexNowKey: rawKey,
    bingVerificationCode,
    socialLinks,
    autoPingIndexNow,
    indexNowHistory: combinedHistory.slice(0, 25),
    updatedAt: String(primary.updatedAt || secondary.updatedAt || new Date().toISOString()),
  };

  // Persist locally if newly auto-generated or synced from remote
  if (!local.indexNowKey || local.indexNowKey !== resolved.indexNowKey || remoteTs > localTs) {
    writeLocalAiSeoConfig(resolved);
  }

  cachedAiSeoConfig = resolved;
  cachedAiSeoFetchedAt = now;
  return resolved;
}

export async function saveAiSeoConfig(
  patch: Partial<AiSeoConfig>,
  options?: { firebaseProjectId?: string; firestoreDatabaseId?: string }
): Promise<AiSeoConfig> {
  const current = await getAiSeoConfig(options);
  const nextKey =
    typeof patch.indexNowKey === "string" && INDEXNOW_KEY_REGEX.test(patch.indexNowKey.trim())
      ? patch.indexNowKey.trim()
      : current.indexNowKey;

  const next: AiSeoConfig = {
    indexNowKey: nextKey,
    bingVerificationCode:
      patch.bingVerificationCode !== undefined
        ? sanitizeBingVerificationCode(patch.bingVerificationCode)
        : current.bingVerificationCode,
    socialLinks:
      patch.socialLinks !== undefined
        ? sanitizeSocialLinks(patch.socialLinks)
        : current.socialLinks,
    autoPingIndexNow:
      typeof patch.autoPingIndexNow === "boolean"
        ? patch.autoPingIndexNow
        : current.autoPingIndexNow,
    indexNowHistory: Array.isArray(patch.indexNowHistory)
      ? patch.indexNowHistory.slice(0, 25)
      : current.indexNowHistory,
    updatedAt: new Date().toISOString(),
  };

  writeLocalAiSeoConfig(next);
  cachedAiSeoConfig = next;
  cachedAiSeoFetchedAt = Date.now();
  return next;
}

export async function rotateIndexNowKey(options?: {
  firebaseProjectId?: string;
  firestoreDatabaseId?: string;
}): Promise<AiSeoConfig> {
  return saveAiSeoConfig({ indexNowKey: generateIndexNowKey() }, options);
}

export async function submitUrlsToIndexNow(
  urls: string[],
  trigger: "manual" | "auto" = "manual",
  options?: {
    host?: string;
    firebaseProjectId?: string;
    firestoreDatabaseId?: string;
  }
): Promise<{ ok: boolean; statusCode: number; message: string; entry: IndexNowHistoryEntry; config: AiSeoConfig }> {
  const host = (options?.host || "fantasyforge.pro").replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  const config = await getAiSeoConfig(options);
  const key = config.indexNowKey;
  const keyLocation = `https://${host}/${key}.txt`;

  const cleanedUrls = Array.from(
    new Set(
      (Array.isArray(urls) ? urls : [])
        .map((u) => String(u || "").trim())
        .filter((u) => {
          try {
            const parsed = new URL(u);
            return parsed.protocol === "https:" && parsed.hostname.toLowerCase() === host.toLowerCase();
          } catch {
            return false;
          }
        })
    )
  ).slice(0, 10000);

  if (cleanedUrls.length === 0) {
    const emptyEntry: IndexNowHistoryEntry = {
      timestamp: new Date().toISOString(),
      urlCount: 0,
      statusCode: 400,
      ok: false,
      trigger,
      sampleUrls: [],
      message: `No valid https://${host}/ URLs were provided for submission.`,
    };
    return { ok: false, statusCode: 400, message: emptyEntry.message, entry: emptyEntry, config };
  }

  let statusCode = 0;
  let ok = false;
  let message = "";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const resp = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "User-Agent": "FantasyForgeCreations-IndexNow/1.0 (+https://fantasyforge.pro)",
      },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList: cleanedUrls,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    statusCode = resp.status;
    ok = statusCode === 200 || statusCode === 202;
    if (statusCode === 200) {
      message = `Accepted immediately by IndexNow (Bing, Copilot, Yandex, Naver, Seznam) for ${cleanedUrls.length} URL${cleanedUrls.length === 1 ? "" : "s"}.`;
    } else if (statusCode === 202) {
      message = `Queued by IndexNow (202 Accepted — pending key verification at ${keyLocation}) for ${cleanedUrls.length} URL${cleanedUrls.length === 1 ? "" : "s"}.`;
    } else {
      const errBody = await resp.text().catch(() => "");
      message = `IndexNow returned HTTP ${statusCode}${errBody ? `: ${errBody.slice(0, 180)}` : "."}`;
    }
  } catch (err: any) {
    statusCode = 502;
    ok = false;
    message = `IndexNow network request failed: ${err?.message || "Connection error"}`;
  }

  const entry: IndexNowHistoryEntry = {
    timestamp: new Date().toISOString(),
    urlCount: cleanedUrls.length,
    statusCode,
    ok,
    trigger,
    sampleUrls: cleanedUrls.slice(0, 5),
    message,
  };

  const updatedHistory = [entry, ...(config.indexNowHistory || [])].slice(0, 25);
  const updatedConfig = await saveAiSeoConfig({ indexNowHistory: updatedHistory }, options);
  return { ok, statusCode, message, entry, config: updatedConfig };
}

export function buildBlogRssXml(posts: any[] = [], storeUrl = "https://fantasyforge.pro"): string {
  const cleanUrl = storeUrl.replace(/\/+$/, "");
  const publishedPosts = (Array.isArray(posts) ? posts : [])
    .filter((p) => p && p.status !== "draft" && p.published !== false)
    .slice(0, 40);

  const itemsXml = publishedPosts
    .map((post, idx) => {
      const slug = String(post.slug || post.id || `chronicle-${idx + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const postUrl = `${cleanUrl}/blogs/anvil-and-scroll/${slug}`;
      const title = escapeXml(post.title || "Tabletop RPG Chronicle");
      const desc = escapeXml(
        String(post.excerpt || post.metaDescription || "Tabletop RPG lore and fantasy apparel craftsmanship from Fantasy Forge Creations.")
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      );
      const author = escapeXml(post.author || "Guild Chronicler");
      const category = escapeXml(post.category || "Tabletop RPG");
      const rawDate = post.createdAt || post.date || new Date().toISOString();
      const parsedDate = new Date(rawDate);
      const pubDate = isNaN(parsedDate.getTime()) ? new Date().toUTCString() : parsedDate.toUTCString();
      const rawImg = post.coverImage || post.imageUrl || post.image || "";
      const absImg = rawImg
        ? String(rawImg).startsWith("/")
          ? `${cleanUrl}${rawImg}`
          : String(rawImg)
        : "";
      const enclosureXml = absImg
        ? `\n      <enclosure url="${escapeXml(absImg)}" type="image/jpeg" length="0" />`
        : "";

      return `    <item>
      <title>${title}</title>
      <link>${escapeXml(postUrl)}</link>
      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>
      <pubDate>${pubDate}</pubDate>
      <category>${category}</category>
      <author>support@fantasyforge.pro (${author})</author>
      <description>${desc}</description>${enclosureXml}
    </item>`;
    })
    .join("\n");

  const lastBuildDate = new Date().toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Anvil &amp; Scroll Chronicles | Fantasy Forge Creations</title>
    <link>${escapeXml(`${cleanUrl}/blogs/anvil-and-scroll`)}</link>
    <atom:link href="${escapeXml(`${cleanUrl}/blogs/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>Tabletop RPG campaign guides, fantasy weapon lore, DTG garment craftsmanship, and party sizing strategies from Fantasy Forge Creations.</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
${itemsXml}
  </channel>
</rss>`;
}

function escapeHtmlText(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderStoreNavFooter(storeUrl: string): string {
  return `
    <nav aria-label="Storefront Navigation" class="pt-8 mt-10 border-t border-stone-800 text-sm text-stone-300">
      <h2 class="text-lg font-bold text-white mb-3">Explore Fantasy Forge Creations</h2>
      <ul class="flex flex-wrap gap-5">
        <li><a href="${storeUrl}/" class="text-amber-400 underline">Home</a></li>
        <li><a href="${storeUrl}/catalog" class="text-amber-400 underline">Armory Catalog</a></li>
        <li><a href="${storeUrl}/customizer" class="text-amber-400 underline">Build Your Party Kit</a></li>
        <li><a href="${storeUrl}/blogs/anvil-and-scroll" class="text-amber-400 underline">Anvil &amp; Scroll Blog</a></li>
        <li><a href="${storeUrl}/pages/faq" class="text-amber-400 underline">Guild FAQ &amp; Sizing</a></li>
        <li><a href="${storeUrl}/pages/story" class="text-amber-400 underline">Our Forge Story</a></li>
        <li><a href="${storeUrl}/gallery" class="text-amber-400 underline">Artifacts Gallery</a></li>
        <li><a href="${storeUrl}/shipping" class="text-amber-400 underline">Shipping &amp; Tracking</a></li>
        <li><a href="${storeUrl}/pages/contact" class="text-amber-400 underline">Contact Support</a></li>
      </ul>
    </nav>`;
}

function renderBreadcrumbHtml(items: Array<{ name: string; url: string }>): string {
  const parts = items
    .map((item, idx) =>
      idx === items.length - 1
        ? `<span aria-current="page" class="text-stone-300">${escapeHtmlText(item.name)}</span>`
        : `<a href="${escapeHtmlText(item.url)}" class="text-amber-400 underline">${escapeHtmlText(item.name)}</a>`
    )
    .join(` <span aria-hidden="true" class="text-stone-500">/</span> `);
  return `<nav aria-label="Breadcrumb" class="text-xs mb-6">${parts}</nav>`;
}

function renderProductCardsHtml(products: any[], storeUrl: string, limit = 24): string {
  return (Array.isArray(products) ? products : [])
    .slice(0, limit)
    .map((p) => {
      const name = String(p.name || p.title || "Fantasy Apparel");
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || String(p.id);
      const url = `${storeUrl}/products/${slug}`;
      const priceNum = Number(p.retail_price ?? p.price ?? p.variants?.[0]?.retail_price ?? p.variants?.[0]?.price ?? 24.99);
      const priceStr = !isNaN(priceNum) && priceNum > 0 ? `$${priceNum.toFixed(2)}` : "$24.99";
      const desc = String(p.description || "Original tabletop RPG graphic apparel crafted on soft ringspun cotton.")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 140);
      return `
        <article class="p-5 rounded-xl bg-stone-900 border border-stone-800">
          <h3 class="text-lg font-bold text-white mb-1"><a href="${url}" class="hover:text-amber-400 underline">${escapeHtmlText(name)}</a></h3>
          <p class="text-amber-400 font-semibold text-sm mb-2">${priceStr} USD • In Stock</p>
          <p class="text-stone-300 text-sm leading-relaxed">${escapeHtmlText(desc)}</p>
        </article>`;
    })
    .join("\n");
}

export const CORE_FAQ_ITEMS: Array<{ q: string; a: string }> = [
  {
    q: "How do Fantasy Forge shirts and hoodies fit compared to standard retail sizing?",
    a: "Our garments feature a modern unisex retail fit from XS through 5XL, alongside matching youth (S-XL), toddler (2T-5T), and infant onesies (0-24M). Pre-shrunk cotton keeps sizing consistent; size up one level for an extra-relaxed tabletop fit.",
  },
  {
    q: "How does the Mix & Match Build Your Party Adventure Kit work?",
    a: "Handpick custom tees, heavy fleece hoodies, bags of holding, or tavern mugs for every player in your tabletop campaign. Bundling 2 items unlocks 10% off, 3 items unlocks 15% off plus Free Courier Delivery, and 4 or more items unlocks 20% off plus 100 bonus Forge Embers.",
  },
  {
    q: "What fabric materials and printing standards do you use?",
    a: "We print on 100% Airlume combed and ring-spun cotton (Bella+Canvas 3001, Comfort Colors 1717) and heavyweight 50/50 fleece hoodies using high-definition Direct-to-Garment (DTG) printing with OEKO-TEX certified, kid-safe water-based inks.",
  },
  {
    q: "How long does shipping take and how much does it cost?",
    a: "Orders are custom printed on demand and dispatched within 1-3 business days. Realm Standard Courier takes 5-8 business days ($5.99, or FREE on orders $50+). Griffin Express Courier takes 3-5 business days ($12.99).",
  },
  {
    q: "What is your 30-Day Guild Happiness Guarantee and return policy?",
    a: "Every order is backed by our 30-Day Guild Happiness Guarantee. If your gear arrives defective, misprinted, damaged in transit, or needs a sizing exchange, contact support@fantasyforge.pro for a free replacement or full refund.",
  },
  {
    q: "How do Forge Embers rewards work?",
    a: "Earn 1 Forge Ember for every $1 spent on merchandise, plus 100 free bonus Forge Embers when creating a guild account. Every 10 Forge Embers redeem for $1.00 in store credit at checkout.",
  },
];

export interface PublicRouteSsrResult {
  bodyHtml: string;
  routeJsonLd: any | null;
  removeFaqJsonLd: boolean;
}

/**
 * Generates semantic server-rendered HTML and route-specific Schema.org JSON-LD
 * for every public storefront route so non-JavaScript AI crawlers (OAI-SearchBot,
 * Claude-SearchBot, ClaudeBot, PerplexityBot) and Bingbot index full real content.
 */
export function buildPublicRouteSsrContent(params: {
  cleanPath: string;
  storeUrl: string;
  products: any[];
  posts: any[];
  seoTitle: string;
  seoDescription: string;
}): PublicRouteSsrResult {
  const { cleanPath, storeUrl, products, posts, seoTitle, seoDescription } = params;
  const cleanUrl = storeUrl.replace(/\/+$/, "");

  // 1. Homepage (/)
  if (cleanPath === "/") {
    const featuredCards = renderProductCardsHtml(products, cleanUrl, 12);
    const recentPosts = (Array.isArray(posts) ? posts : [])
      .filter((p) => p && p.status !== "draft" && p.published !== false)
      .slice(0, 6);
    const postLinksHtml = recentPosts
      .map((post) => {
        const slug = String(post.slug || post.id || "article").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
        return `<li><a href="${cleanUrl}/blogs/anvil-and-scroll/${slug}" class="text-amber-400 underline">${escapeHtmlText(post.title)}</a> — ${escapeHtmlText(String(post.excerpt || "").slice(0, 140))}</li>`;
      })
      .join("\n");

    return {
      removeFaqJsonLd: false,
      routeJsonLd: null,
      bodyHtml: `
        <main class="max-w-6xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          <header class="mb-12">
            <p class="text-amber-400 text-xs font-bold uppercase tracking-widest mb-2">Fantasy Forge Creations • Original Tabletop RPG Apparel</p>
            <h1 class="text-4xl font-bold text-white mb-4">Original Fantasy Art Tees &amp; Heavyweight Hoodies for Tabletop RPG Players</h1>
            <p class="text-stone-300 text-base leading-relaxed max-w-4xl">
              Fantasy Forge Creations crafts original fantasy artwork graphic tees, heavy fleece hoodies, bags of holding, and ceramic tavern mugs designed by an active tabletop RPG player. Every garment is printed on demand with OEKO-TEX certified water-based inks on 100% Airlume combed ringspun cotton in Adult Unisex XS–5XL, Women's Relaxed Fit, Youth S–XL, Toddler 2T–5T, and Baby 0–24M sizes.
            </p>
          </header>
          <section class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            <div class="p-5 rounded-xl bg-stone-900 border border-stone-800">
              <h2 class="text-lg font-bold text-white mb-2">Party Adventure Kit Bundles</h2>
              <p class="text-stone-300 text-sm">Bundle 2 items for 10% off, 3 items for 15% off + Free Shipping, or 4+ items for 20% off + 100 bonus Forge Embers.</p>
            </div>
            <div class="p-5 rounded-xl bg-stone-900 border border-stone-800">
              <h2 class="text-lg font-bold text-white mb-2">Fast On-Demand Fulfillment</h2>
              <p class="text-stone-300 text-sm">Printed and dispatched in 1–3 business days. Standard US Courier is $5.99 (FREE on orders $50+) with doorstep tracking.</p>
            </div>
            <div class="p-5 rounded-xl bg-stone-900 border border-stone-800">
              <h2 class="text-lg font-bold text-white mb-2">30-Day Guild Happiness Guarantee</h2>
              <p class="text-stone-300 text-sm">Free replacement or full refund within 30 days on any defective print, shipping damage, or sizing exchange.</p>
            </div>
          </section>
          <section class="mb-12">
            <h2 class="text-2xl font-bold text-white mb-6">Featured Armory Drops (${products.length} Live Products)</h2>
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              ${featuredCards}
            </div>
          </section>
          ${postLinksHtml ? `<section class="mb-12"><h2 class="text-2xl font-bold text-white mb-4">Latest from Anvil &amp; Scroll Chronicles</h2><ul class="space-y-2 text-stone-300 text-sm list-disc pl-5">${postLinksHtml}</ul></section>` : ""}
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 2. Armory Catalog (/catalog)
  if (cleanPath === "/catalog") {
    return {
      removeFaqJsonLd: true,
      routeJsonLd: buildCatalogCollectionJsonLd(products, cleanUrl, {
        name: "Armory Catalog | Fantasy Forge Creations",
        description: seoDescription,
        canonicalPath: "/catalog",
      }),
      bodyHtml: `
        <main class="max-w-6xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: "Armory Catalog", url: `${cleanUrl}/catalog` }])}
          <header class="mb-10">
            <h1 class="text-4xl font-bold text-white mb-3">Fantasy Forge Armory Catalog</h1>
            <p class="text-stone-300 text-base leading-relaxed max-w-4xl">
              Browse all ${products.length} original fantasy art graphic tees, heavyweight fleece hoodies, canvas bags of holding, and ceramic tavern mugs designed for Dungeons &amp; Dragons and tabletop RPG players. Available in unisex XS–5XL, youth, toddler, and infant sizes with free US standard shipping on orders $50+.
            </p>
          </header>
          <section class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            ${renderProductCardsHtml(products, cleanUrl, 48)}
          </section>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 3. Collection Pages (/collections/:handle)
  if (cleanPath.startsWith("/collections/")) {
    const colHandle = cleanPath.replace("/collections/", "").split("/")[0] || "all";
    const colTitle = colHandle.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const colToken = colHandle.replace(/-/g, " ").toLowerCase();
    const filtered = products.filter((p) => {
      if (colHandle === "all" || colHandle === "seasonal") return true;
      const hay = `${p.name || ""} ${p.category || ""} ${p.description || ""} ${(p.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(colToken) || colToken.split(" ").some((w) => w.length > 3 && hay.includes(w));
    });
    const listToShow = filtered.length > 0 ? filtered : products;

    return {
      removeFaqJsonLd: true,
      routeJsonLd: buildCatalogCollectionJsonLd(listToShow, cleanUrl, {
        name: `${colTitle} Collection | Fantasy Forge Creations`,
        description: seoDescription,
        canonicalPath: cleanPath,
      }),
      bodyHtml: `
        <main class="max-w-6xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([
            { name: "Home", url: `${cleanUrl}/` },
            { name: "Catalog", url: `${cleanUrl}/catalog` },
            { name: `${colTitle} Collection`, url: `${cleanUrl}${cleanPath}` },
          ])}
          <header class="mb-10">
            <h1 class="text-4xl font-bold text-white mb-3">${escapeHtmlText(colTitle)} Collection</h1>
            <p class="text-stone-300 text-base leading-relaxed max-w-4xl">${escapeHtmlText(seoDescription)}</p>
          </header>
          <section class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            ${renderProductCardsHtml(listToShow, cleanUrl, 36)}
          </section>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 4. Guild FAQ & Sizing Codex (/pages/faq, /faq)
  if (cleanPath === "/pages/faq" || cleanPath === "/faq") {
    const faqHtml = CORE_FAQ_ITEMS.map(
      (item) => `
        <article class="p-5 rounded-xl bg-stone-900 border border-stone-800">
          <h2 class="text-lg font-bold text-white mb-2">${escapeHtmlText(item.q)}</h2>
          <p class="text-stone-300 text-sm leading-relaxed">${escapeHtmlText(item.a)}</p>
        </article>`
    ).join("\n");

    return {
      removeFaqJsonLd: false,
      routeJsonLd: buildWebPageJsonLd({
        title: seoTitle,
        description: seoDescription,
        canonicalUrl: `${cleanUrl}/pages/faq`,
        breadcrumbs: [
          { name: "Home", url: `${cleanUrl}/` },
          { name: "Guild FAQ & Sizing Codex", url: `${cleanUrl}/pages/faq` },
        ],
        storeUrl: cleanUrl,
        pageType: "WebPage",
      }),
      bodyHtml: `
        <main class="max-w-5xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: "Guild FAQ & Sizing Codex", url: `${cleanUrl}/pages/faq` }])}
          <header class="mb-10">
            <h1 class="text-4xl font-bold text-white mb-3">Guild FAQ &amp; Sizing Codex</h1>
            <p class="text-stone-300 text-base leading-relaxed">Complete answers on Fantasy Forge Creations retail sizing (XS–5XL, Youth, Toddler, Baby), 100% Airlume cotton fabrics, OEKO-TEX DTG print care, Party Adventure Kit discounts, shipping rates, Forge Embers rewards, and our 30-Day Guild Happiness Guarantee.</p>
          </header>
          <section class="space-y-4">${faqHtml}</section>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 5. Build Your Party Adventure Kit (/customizer, /party-kit)
  if (cleanPath === "/customizer" || cleanPath === "/party-kit") {
    return {
      removeFaqJsonLd: true,
      routeJsonLd: buildWebPageJsonLd({
        title: seoTitle,
        description: seoDescription,
        canonicalUrl: `${cleanUrl}/customizer`,
        breadcrumbs: [
          { name: "Home", url: `${cleanUrl}/` },
          { name: "Build Your Party Adventure Kit", url: `${cleanUrl}/customizer` },
        ],
        storeUrl: cleanUrl,
      }),
      bodyHtml: `
        <main class="max-w-5xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: "Build Your Party Adventure Kit", url: `${cleanUrl}/customizer` }])}
          <header class="mb-10">
            <h1 class="text-4xl font-bold text-white mb-3">Build Your Party Adventure Kit</h1>
            <p class="text-stone-300 text-base leading-relaxed">Mix and match custom fantasy graphic tees, heavyweight hoodies, canvas bags of holding, and ceramic tavern mugs for every member of your tabletop RPG party or gaming family. Assign hero roles (Dungeon Master, Spellcaster, Warrior, Rogue, Paladin, Bard, Healer, Apprentice) and unlock automatic tiered bundle discounts.</p>
          </header>
          <section class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
            <div class="p-5 rounded-xl bg-stone-900 border border-stone-800"><h2 class="text-lg font-bold text-white mb-1">2 Items — 10% Off</h2><p class="text-stone-300 text-sm">Instant automatic duo savings on any two garments or artifacts.</p></div>
            <div class="p-5 rounded-xl bg-stone-900 border border-stone-800"><h2 class="text-lg font-bold text-white mb-1">3 Items — 15% Off + Free Shipping</h2><p class="text-stone-300 text-sm">Outfit a trio and unlock complimentary US standard courier delivery.</p></div>
            <div class="p-5 rounded-xl bg-stone-900 border border-stone-800"><h2 class="text-lg font-bold text-white mb-1">4+ Items — 20% Off + 100 Embers</h2><p class="text-stone-300 text-sm">Full adventuring party discount plus 100 bonus Forge Ember loyalty points.</p></div>
          </section>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 6. Our Forge Story (/pages/story, /story)
  if (cleanPath === "/pages/story" || cleanPath === "/story") {
    return {
      removeFaqJsonLd: true,
      routeJsonLd: buildWebPageJsonLd({
        title: seoTitle,
        description: seoDescription,
        canonicalUrl: `${cleanUrl}/pages/story`,
        breadcrumbs: [
          { name: "Home", url: `${cleanUrl}/` },
          { name: "Our Forge Story", url: `${cleanUrl}/pages/story` },
        ],
        storeUrl: cleanUrl,
        pageType: "AboutPage",
      }),
      bodyHtml: `
        <main class="max-w-5xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: "Our Forge Story", url: `${cleanUrl}/pages/story` }])}
          <header class="mb-8">
            <h1 class="text-4xl font-bold text-white mb-3">Our Forge Story — Crafted by Active Tabletop RPG Players</h1>
            <p class="text-stone-300 text-base leading-relaxed">Fantasy Forge Creations was born around the tabletop gaming table. Tired of stiff, cracking novelty tees, our founder—an active tabletop RPG player and graphic artist—set out to pair original fantasy illustration with heirloom-soft 100% Airlume ringspun cotton, heavyweight fleece hoodies, inclusive XS–5XL and family sizing, and eco-friendly OEKO-TEX water-based DTG inks.</p>
          </header>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 7. Wholesale / Artisan Pitch (/pages/wholesale)
  if (cleanPath === "/pages/wholesale") {
    return {
      removeFaqJsonLd: true,
      routeJsonLd: buildWebPageJsonLd({
        title: seoTitle,
        description: seoDescription,
        canonicalUrl: `${cleanUrl}/pages/wholesale`,
        breadcrumbs: [
          { name: "Home", url: `${cleanUrl}/` },
          { name: "Wholesale & Guild Partnerships", url: `${cleanUrl}/pages/wholesale` },
        ],
        storeUrl: cleanUrl,
      }),
      bodyHtml: `
        <main class="max-w-5xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: "Wholesale & Guild Partnerships", url: `${cleanUrl}/pages/wholesale` }])}
          <header class="mb-8">
            <h1 class="text-4xl font-bold text-white mb-3">Artisan Guild Wholesale &amp; Custom Tabletop Merch</h1>
            <p class="text-stone-300 text-base leading-relaxed">Partner with Fantasy Forge Creations for local game stores (FLGS), tabletop conventions, live-play podcasts, and gaming clubs. Email <a href="mailto:guildmaster@fantasyforge.pro" class="text-amber-400 underline">guildmaster@fantasyforge.pro</a> for bulk pricing and co-branded fantasy apparel runs.</p>
          </header>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 8. Privacy Policy (/pages/privacy, /privacy)
  if (cleanPath === "/pages/privacy" || cleanPath === "/privacy") {
    return {
      removeFaqJsonLd: true,
      routeJsonLd: buildWebPageJsonLd({
        title: seoTitle,
        description: seoDescription,
        canonicalUrl: `${cleanUrl}/pages/privacy`,
        breadcrumbs: [
          { name: "Home", url: `${cleanUrl}/` },
          { name: "Privacy Policy", url: `${cleanUrl}/pages/privacy` },
        ],
        storeUrl: cleanUrl,
      }),
      bodyHtml: `
        <main class="max-w-5xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: "Privacy Policy", url: `${cleanUrl}/pages/privacy` }])}
          <header class="mb-8">
            <h1 class="text-4xl font-bold text-white mb-3">Fantasy Forge Creations Privacy Policy</h1>
            <p class="text-stone-300 text-base leading-relaxed">We protect player confidentiality and process payments securely via Stripe, Apple Pay, and Google Pay without storing raw credit card numbers. Order shipping details are shared strictly with our fulfillment and courier partners to deliver your merchandise. For privacy requests, email <a href="mailto:support@fantasyforge.pro" class="text-amber-400 underline">support@fantasyforge.pro</a>.</p>
          </header>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 9. Terms of Service (/pages/terms, /terms)
  if (cleanPath === "/pages/terms" || cleanPath === "/terms") {
    return {
      removeFaqJsonLd: true,
      routeJsonLd: buildWebPageJsonLd({
        title: seoTitle,
        description: seoDescription,
        canonicalUrl: `${cleanUrl}/pages/terms`,
        breadcrumbs: [
          { name: "Home", url: `${cleanUrl}/` },
          { name: "Terms of Service & Returns", url: `${cleanUrl}/pages/terms` },
        ],
        storeUrl: cleanUrl,
      }),
      bodyHtml: `
        <main class="max-w-5xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
          ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: "Terms of Service", url: `${cleanUrl}/pages/terms` }])}
          <header class="mb-8">
            <h1 class="text-4xl font-bold text-white mb-3">Terms of Service &amp; 30-Day Guild Happiness Guarantee</h1>
            <p class="text-stone-300 text-base leading-relaxed">All Fantasy Forge Creations orders are printed on demand within 1–3 business days and protected by our 30-Day Guild Happiness Guarantee. Defective prints, transit damage, or sizing issues qualify for a free replacement or full refund within 30 days of delivery. Contact <a href="mailto:support@fantasyforge.pro" class="text-amber-400 underline">support@fantasyforge.pro</a> for immediate assistance.</p>
          </header>
          ${renderStoreNavFooter(cleanUrl)}
        </main>`,
    };
  }

  // 10. Remaining public routes (/gallery, /shipping, /affiliate, /young-artists, /landing/:slug, custom)
  const routeCopyMap: Record<string, { heading: string; intro: string; crumb: string }> = {
    "/gallery": {
      heading: "Legendary Artifacts Community Gallery",
      crumb: "Artifacts Gallery",
      intro: "Explore community photos of tabletop RPG players, Dungeon Masters, and adventuring families wearing original Fantasy Forge Creations tees and heavyweight hoodies.",
    },
    "/shipping": {
      heading: "Realm Shipping Rates & Live Order Tracker",
      crumb: "Shipping & Tracking",
      intro: "Orders are custom printed on demand in 1–3 business days. Realm Standard Courier arrives in 5–8 business days ($5.99, or FREE on orders $50+). Griffin Express Courier arrives in 3–5 business days ($12.99) with full doorstep tracking.",
    },
    "/affiliate": {
      heading: "Guild Affiliate & Tabletop Ambassador Program",
      crumb: "Affiliate Program",
      intro: "Earn commissions and Forge Embers by sharing original fantasy apparel with your Dungeons & Dragons campaign, YouTube channel, Twitch stream, or tabletop gaming community.",
    },
    "/young-artists": {
      heading: "Young Artists Showcase & Guild Apprenticeship",
      crumb: "Young Artists",
      intro: "Celebrating original fantasy artwork created by young guild apprentices and featured on official Fantasy Forge Creations apparel.",
    },
  };

  const matched = routeCopyMap[cleanPath] || {
    heading: seoTitle.replace(/\s*\|\s*Fantasy Forge Creations$/i, "") || "Fantasy Forge Creations",
    crumb: seoTitle.replace(/\s*\|\s*Fantasy Forge Creations$/i, "") || "Storefront",
    intro: seoDescription,
  };

  const canonicalUrl = `${cleanUrl}${cleanPath === "/" ? "/" : cleanPath}`;
  return {
    removeFaqJsonLd: true,
    routeJsonLd: buildWebPageJsonLd({
      title: seoTitle,
      description: seoDescription,
      canonicalUrl,
      breadcrumbs: [
        { name: "Home", url: `${cleanUrl}/` },
        { name: matched.crumb, url: canonicalUrl },
      ],
      storeUrl: cleanUrl,
    }),
    bodyHtml: `
      <main class="max-w-5xl mx-auto px-6 py-16 text-stone-100 bg-stone-950">
        ${renderBreadcrumbHtml([{ name: "Home", url: `${cleanUrl}/` }, { name: matched.crumb, url: canonicalUrl }])}
        <header class="mb-8">
          <h1 class="text-4xl font-bold text-white mb-3">${escapeHtmlText(matched.heading)}</h1>
          <p class="text-stone-300 text-base leading-relaxed">${escapeHtmlText(matched.intro)}</p>
        </header>
        ${renderStoreNavFooter(cleanUrl)}
      </main>`,
  };
}
