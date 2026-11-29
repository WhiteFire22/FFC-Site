import crypto from "crypto";
import fs from "fs";
import path from "path";
import type express from "express";
import type { SandboxManager } from "./sandboxService";

export type AntigravityBridgeScope =
  | "catalog:read"
  | "blog:read"
  | "blog:write"
  | "seo:read"
  | "checkout:create"
  | "analytics:read";

export type AntigravityTokenMode = "sandbox" | "live";

export const ALL_BRIDGE_SCOPES: AntigravityBridgeScope[] = [
  "catalog:read",
  "blog:read",
  "blog:write",
  "seo:read",
  "checkout:create",
  "analytics:read",
];

interface StoredBridgeToken {
  id: string;
  label: string;
  prefix: string;
  salt: string;
  hash: string;
  mode: AntigravityTokenMode;
  scopes: AntigravityBridgeScope[];
  createdAt: string;
  createdBy: string;
  lastUsedAt: string | null;
  usageCount: number;
  active: boolean;
}

interface BridgeAuditEntry {
  id: string;
  timestamp: string;
  transport: "mcp" | "rest" | "self_test";
  mode: AntigravityTokenMode;
  action: string;
  tokenLabel: string;
  status: number;
  durationMs: number;
  ok: boolean;
  error?: string;
}

export interface AntigravityBridgeDeps {
  app: express.Express;
  verifyAdminAuth: (req: express.Request) => Promise<{ ok: boolean; email?: string; error?: string }>;
  getAgentCatalog: (baseUrl: string) => Promise<any[]>;
  createCheckoutSession: (
    baseUrl: string,
    payload: {
      items: Array<{ id?: string | number; productId?: string | number; variantId?: string | number; quantity?: number }>;
      couponCode?: string;
      customerEmail?: string;
      shippingAddress?: any;
      shippingMethod?: string;
    }
  ) => Promise<any>;
  getBlogPosts: () => any[];
  saveBlogPost: (post: any) => void;
  getSeoConfig: () => Promise<any>;
  sandbox?: SandboxManager;
}

const DATA_DIR = path.join(process.cwd(), "data");
const TOKENS_FILE = path.join(DATA_DIR, "antigravity-bridge-tokens.json");
const LOGS_FILE = path.join(DATA_DIR, "antigravity-bridge-logs.json");
const MCP_PROTOCOL_VERSION = "2025-03-26";
const SERVER_VERSION = "1.0.0";

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashToken(rawToken: string, salt: string): string {
  return crypto.createHash("sha256").update(`${salt}:${rawToken}`).digest("hex");
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf-8");
  const bufB = Buffer.from(b, "utf-8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function loadTokens(): StoredBridgeToken[] {
  try {
    if (!fs.existsSync(TOKENS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(TOKENS_FILE, "utf-8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistTokens(tokens: StoredBridgeToken[]) {
  ensureDataDir();
  fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2), "utf-8");
}

function loadAuditLogs(): BridgeAuditEntry[] {
  try {
    if (!fs.existsSync(LOGS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(LOGS_FILE, "utf-8"));
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch {
    return [];
  }
}

function appendAuditLog(entry: Omit<BridgeAuditEntry, "id" | "timestamp">) {
  try {
    const logs = loadAuditLogs();
    const record: BridgeAuditEntry = {
      id: `aglog_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const next = [record, ...logs].slice(0, 100);
    ensureDataDir();
    fs.writeFileSync(LOGS_FILE, JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // Non-blocking audit persistence
  }
}

function resolveBaseUrl(req: express.Request): string {
  const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "localhost:3000")
    .split(",")[0]
    .trim()
    .replace(/[^a-zA-Z0-9.:-]/g, "");
  const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
    .split(",")[0]
    .trim();
  const proto = rawProto === "http" ? "http" : "https";
  return `${proto}://${rawHost || "localhost:3000"}`;
}

function sanitizeSlug(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 120);
}

function stripDangerousHtml(input: string): string {
  return String(input || "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function createSlidingWindowLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return {
    check(key: string): { allowed: boolean; retryAfterSec: number } {
      const now = Date.now();
      const windowStart = now - windowMs;
      const timestamps = (buckets.get(key) || []).filter((t) => t > windowStart);
      if (timestamps.length >= maxRequests) {
        const retryAfterMs = Math.max(1000, timestamps[0] + windowMs - now);
        buckets.set(key, timestamps);
        return { allowed: false, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
      }
      timestamps.push(now);
      buckets.set(key, timestamps);
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

export function registerAntigravityBridge(deps: AntigravityBridgeDeps) {
  const {
    app,
    verifyAdminAuth,
    getAgentCatalog,
    createCheckoutSession,
    getBlogPosts,
    saveBlogPost,
    getSeoConfig,
    sandbox,
  } = deps;

  const rateLimiter = createSlidingWindowLimiter(60, 60_000);

  interface BridgeAuthContext {
    ok: boolean;
    status?: number;
    error?: string;
    tokenId?: string;
    tokenLabel?: string;
    mode?: AntigravityTokenMode;
    scopes?: AntigravityBridgeScope[];
  }

  function resolveEffectiveMode(req: express.Request, tokenMode: AntigravityTokenMode): AntigravityTokenMode {
    // A sandbox token can NEVER escalate to live
    if (tokenMode === "sandbox") return "sandbox";
    // Global sandbox lock forces all Antigravity requests into sandbox
    if (sandbox?.isAntigravitySandboxForced()) return "sandbox";
    // Callers can explicitly opt into sandbox dry-run via header or query
    const headerFlag = String(req.headers["x-sandbox-mode"] || "").trim().toLowerCase();
    const queryFlag = String(req.query.sandbox || "").trim().toLowerCase();
    if (headerFlag === "true" || headerFlag === "1" || queryFlag === "true" || queryFlag === "1") {
      return "sandbox";
    }
    return "live";
  }

  function authenticateBridgeRequest(
    req: express.Request,
    requiredScope?: AntigravityBridgeScope
  ): BridgeAuthContext {
    const clientIp =
      String(req.headers["x-forwarded-for"] || req.ip || "unknown")
        .split(",")[0]
        .trim();

    const authHeader = String(req.headers.authorization || "");
    const altHeader = String(req.headers["x-antigravity-key"] || "").trim();
    const rawToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : altHeader;

    if (!rawToken) {
      return {
        ok: false,
        status: 401,
        error: "Missing Bearer token. Provide 'Authorization: Bearer <token>' or 'X-Antigravity-Key: <token>'.",
      };
    }

    const rateKey = `${clientIp}:${rawToken.slice(0, 12)}`;
    const rateCheck = rateLimiter.check(rateKey);
    if (!rateCheck.allowed) {
      return {
        ok: false,
        status: 429,
        error: `Rate limit exceeded. Retry after ${rateCheck.retryAfterSec}s.`,
      };
    }

    // 1. Check server-managed environment token (ANTIGRAVITY_BRIDGE_TOKEN)
    const envToken = (process.env.ANTIGRAVITY_BRIDGE_TOKEN || "").trim();
    if (envToken && envToken.length >= 16 && safeEqualStrings(rawToken, envToken)) {
      return {
        ok: true,
        tokenId: "env-master",
        tokenLabel: "ENV: ANTIGRAVITY_BRIDGE_TOKEN",
        mode: resolveEffectiveMode(req, "live"),
        scopes: [...ALL_BRIDGE_SCOPES],
      };
    }

    // 2. Check admin-issued hashed bridge tokens
    const tokens = loadTokens();
    for (let i = 0; i < tokens.length; i++) {
      const candidate = tokens[i];
      if (!candidate.active) continue;
      const computed = hashToken(rawToken, candidate.salt);
      if (safeEqualStrings(computed, candidate.hash)) {
        const tokenMode: AntigravityTokenMode = candidate.mode === "live" ? "live" : "sandbox";
        const effectiveMode = resolveEffectiveMode(req, tokenMode);
        if (requiredScope && !candidate.scopes.includes(requiredScope)) {
          return {
            ok: false,
            status: 403,
            tokenId: candidate.id,
            tokenLabel: candidate.label,
            mode: effectiveMode,
            error: `Token '${candidate.label}' does not include required scope '${requiredScope}'.`,
          };
        }
        tokens[i] = {
          ...candidate,
          lastUsedAt: new Date().toISOString(),
          usageCount: (candidate.usageCount || 0) + 1,
        };
        try {
          persistTokens(tokens);
        } catch {
          // Non-blocking usage timestamp update
        }
        return {
          ok: true,
          tokenId: candidate.id,
          tokenLabel: candidate.label,
          mode: effectiveMode,
          scopes: candidate.scopes,
        };
      }
    }

    return {
      ok: false,
      status: 401,
      error: "Invalid or revoked Antigravity Bridge token.",
    };
  }

  // --- Shared Execution Handlers (used by both MCP tools and REST endpoints) ---

  async function executeStoreOverview(baseUrl: string, mode: AntigravityTokenMode = "live") {
    const [catalog, seoCfg] = await Promise.all([
      getAgentCatalog(baseUrl),
      getSeoConfig().catch(() => null),
    ]);
    const posts = getBlogPosts();
    const stagedPosts = sandbox ? sandbox.getSandboxBlogPosts() : [];
    const publishedPosts = posts.filter((p) => p && p.status !== "draft" && p.published !== false);
    const draftPosts = posts.filter((p) => p && (p.status === "draft" || p.published === false));
    const categoryCounts: Record<string, number> = {};
    for (const item of catalog) {
      const cat = String(item.category || "Apparel");
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }
    return {
      store: "Fantasy Forge Creations",
      mode,
      sandbox: mode === "sandbox",
      baseUrl,
      bridgeVersion: SERVER_VERSION,
      mcpProtocolVersion: MCP_PROTOCOL_VERSION,
      catalog: {
        totalProducts: catalog.length,
        inStockProducts: catalog.filter((p) => p.inStock !== false).length,
        categories: categoryCounts,
      },
      blog: {
        totalPosts: posts.length,
        publishedCount: publishedPosts.length,
        draftCount: draftPosts.length,
        sandboxStagedCount: stagedPosts.length,
      },
      seo: {
        autoPingIndexNow: Boolean(seoCfg?.autoPingIndexNow),
        llmsTxtUrl: `${baseUrl}/llms.txt`,
        sitemapUrl: `${baseUrl}/sitemap.xml`,
        rssUrl: `${baseUrl}/blogs/rss.xml`,
      },
      endpoints: {
        mcp: `${baseUrl}/api/antigravity/mcp`,
        openApi: `${baseUrl}/api/antigravity/openapi.json`,
        health: `${baseUrl}/api/antigravity/health`,
      },
    };
  }

  async function executeSearchProducts(
    baseUrl: string,
    args: { q?: string; category?: string; maxPrice?: number; limit?: number }
  ) {
    const catalog = await getAgentCatalog(baseUrl);
    let filtered = catalog;
    const q = String(args.q || "").toLowerCase().trim();
    if (q) {
      filtered = filtered.filter(
        (p) =>
          String(p.name || "").toLowerCase().includes(q) ||
          String(p.description || "").toLowerCase().includes(q) ||
          String(p.category || "").toLowerCase().includes(q)
      );
    }
    const category = String(args.category || "").toLowerCase().trim();
    if (category) {
      filtered = filtered.filter((p) => String(p.category || "").toLowerCase().includes(category));
    }
    const maxPrice = Number(args.maxPrice);
    if (!isNaN(maxPrice) && maxPrice > 0) {
      filtered = filtered.filter((p) => Number(p.price) <= maxPrice);
    }
    const limit = Math.min(50, Math.max(1, parseInt(String(args.limit ?? 20), 10) || 20));
    return {
      totalMatched: filtered.length,
      returned: Math.min(filtered.length, limit),
      products: filtered.slice(0, limit),
    };
  }

  async function executeGetProduct(baseUrl: string, productId: string) {
    const cleanId = String(productId || "").trim();
    if (!cleanId) return null;
    const catalog = await getAgentCatalog(baseUrl);
    return catalog.find((p) => String(p.id) === cleanId) || null;
  }

  function executeListBlogPosts(
    args: { status?: string; q?: string; limit?: number },
    mode: AntigravityTokenMode = "live"
  ) {
    const livePosts = getBlogPosts();
    const stagedPosts = mode === "sandbox" && sandbox ? sandbox.getSandboxBlogPosts() : [];
    let posts = [...stagedPosts, ...livePosts];
    const status = String(args.status || "all").toLowerCase().trim();
    if (status === "published") {
      posts = posts.filter((p) => p && p.status !== "draft" && p.published !== false);
    } else if (status === "draft") {
      posts = posts.filter((p) => p && (p.status === "draft" || p.published === false));
    }
    const q = String(args.q || "").toLowerCase().trim();
    if (q) {
      posts = posts.filter(
        (p) =>
          String(p.title || "").toLowerCase().includes(q) ||
          String(p.excerpt || "").toLowerCase().includes(q) ||
          String(p.category || "").toLowerCase().includes(q)
      );
    }
    const limit = Math.min(50, Math.max(1, parseInt(String(args.limit ?? 20), 10) || 20));
    return {
      mode,
      sandbox: mode === "sandbox",
      totalMatched: posts.length,
      returned: Math.min(posts.length, limit),
      posts: posts.slice(0, limit).map((p) => ({
        id: p.id,
        slug: p.slug || sanitizeSlug(p.title || p.id),
        title: p.title,
        excerpt: p.excerpt || "",
        category: p.category || "Chronicles",
        tags: Array.isArray(p.tags) ? p.tags : [],
        status: p.status || (p.published === false ? "draft" : "published"),
        sandbox: Boolean(p.sandbox),
        author: p.author || "Fantasy Forge Guild",
        date: p.date || p.publishedAt || p.updatedAt || null,
        image: p.image || p.coverImage || null,
      })),
    };
  }

  function executeGetBlogPost(idOrSlug: string, mode: AntigravityTokenMode = "live") {
    const key = String(idOrSlug || "").trim().toLowerCase();
    if (!key) return null;
    const pool = [
      ...(mode === "sandbox" && sandbox ? sandbox.getSandboxBlogPosts() : []),
      ...getBlogPosts(),
    ];
    return (
      pool.find(
        (p) =>
          p &&
          (String(p.id || "").trim().toLowerCase() === key ||
            String(p.slug || "").trim().toLowerCase() === key)
      ) || null
    );
  }

  function executeUpsertBlogPost(
    payload: {
      id?: string;
      title?: string;
      slug?: string;
      excerpt?: string;
      content?: string;
      category?: string;
      tags?: string[];
      author?: string;
      publish?: boolean;
    },
    mode: AntigravityTokenMode = "sandbox"
  ) {
    const title = String(payload.title || "").trim().slice(0, 200);
    const content = stripDangerousHtml(String(payload.content || "").trim()).slice(0, 80_000);
    if (!title || !content) {
      throw new Error("Both 'title' and 'content' are required to save a blog post.");
    }
    const slug = sanitizeSlug(payload.slug || title) || `antigravity-post-${Date.now()}`;
    const isPublished = mode === "live" && payload.publish === true;
    const nowIso = new Date().toISOString();

    if (mode === "sandbox" && sandbox) {
      const id = String(payload.id || `sb_post_${slug}`).trim().slice(0, 120);
      const staged = sandbox.saveSandboxBlogPost({
        id,
        slug,
        title,
        excerpt: String(
          payload.excerpt || content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220)
        ).slice(0, 400),
        content,
        category: String(payload.category || "Chronicles").trim().slice(0, 60),
        tags: Array.isArray(payload.tags)
          ? payload.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
          : [],
        author: String(payload.author || "Antigravity Agent (Sandbox)").trim().slice(0, 80),
        status: "draft",
        published: false,
        date: nowIso.split("T")[0],
        updatedAt: nowIso,
        source: "antigravity-bridge-sandbox",
      });
      return {
        ...staged,
        sandbox: true,
        sandboxNotice:
          "Saved to isolated Sandbox Staging Queue (live website untouched). Review or promote in Admin > Sandbox Mode.",
      };
    }

    const id = String(payload.id || slug).trim().slice(0, 120);
    const post = {
      id,
      slug,
      title,
      excerpt: String(payload.excerpt || content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220)).slice(0, 400),
      content,
      category: String(payload.category || "Chronicles").trim().slice(0, 60),
      tags: Array.isArray(payload.tags)
        ? payload.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
        : [],
      author: String(payload.author || "Antigravity Agent").trim().slice(0, 80),
      status: isPublished ? "published" : "draft",
      published: isPublished,
      date: nowIso.split("T")[0],
      updatedAt: nowIso,
      source: "antigravity-bridge",
    };
    saveBlogPost(post);
    return { ...post, sandbox: false };
  }

  async function executeCheckout(
    baseUrl: string,
    payload: {
      items: Array<{ id?: string | number; productId?: string | number; variantId?: string | number; quantity?: number }>;
      couponCode?: string;
      customerEmail?: string;
      shippingAddress?: any;
      shippingMethod?: string;
    },
    mode: AntigravityTokenMode,
    tokenLabel?: string
  ) {
    if (mode === "sandbox") {
      if (!Array.isArray(payload.items) || payload.items.length === 0) {
        const err: any = new Error("Checkout requires a non-empty 'items' array.");
        err.statusCode = 400;
        throw err;
      }
      const catalog = await getAgentCatalog(baseUrl);
      const prepared: any[] = [];
      let subtotal = 0;

      for (const reqItem of payload.items) {
        const prod = catalog.find((p) => String(p.id) === String(reqItem.id || reqItem.productId));
        if (!prod) {
          const err: any = new Error(`Product ID ${reqItem.id || reqItem.productId} was not found in active catalog.`);
          err.statusCode = 400;
          throw err;
        }
        const selectedVariant =
          (reqItem.variantId && prod.variants?.find((v: any) => String(v.id) === String(reqItem.variantId))) ||
          prod.variants?.[0] ||
          null;
        const qty = Math.max(1, Math.min(50, Number(reqItem.quantity) || 1));
        const price = Number(selectedVariant?.price || prod.price || 0);
        subtotal += price * qty;
        prepared.push({
          id: prod.id,
          name: prod.name,
          variantId: selectedVariant?.id || null,
          variantName: selectedVariant?.name || "Standard",
          quantity: qty,
          unitPrice: price,
        });
      }

      const shippingEstimate = subtotal >= 75 ? 0 : 6.99;
      const taxEstimate = Number((subtotal * 0.08).toFixed(2));
      const total = Number((subtotal + shippingEstimate + taxEstimate).toFixed(2));
      const sessionId = `sandbox_sess_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

      const record = sandbox?.recordSandboxCheckout({
        sessionId,
        items: prepared,
        subtotal: Number(subtotal.toFixed(2)),
        shippingEstimate,
        taxEstimate,
        discount: 0,
        total,
        couponCode: payload.couponCode || null,
        customerEmail: payload.customerEmail,
        tokenLabel,
      });

      return {
        success: true,
        sandbox: true,
        sessionId,
        simulatedCheckoutUrl: `${baseUrl}/?sandbox_session=${sessionId}`,
        currency: "USD",
        subtotal: Number(subtotal.toFixed(2)),
        shippingEstimate,
        taxEstimate,
        discount: 0,
        total,
        items: prepared,
        createdAt: record?.createdAt || new Date().toISOString(),
        sandboxNotice:
          "Simulated Sandbox Checkout only — no live payment session, Stripe charge, or fulfillment order was created.",
      };
    }

    const liveSession = await createCheckoutSession(baseUrl, payload);
    return { ...liveSession, sandbox: false };
  }

  async function executeGetSeoSummary(baseUrl: string) {
    const cfg = await getSeoConfig().catch(() => ({}));
    return {
      store: "Fantasy Forge Creations",
      canonicalOrigin: "https://fantasyforge.pro",
      currentOrigin: baseUrl,
      autoPingIndexNow: Boolean(cfg?.autoPingIndexNow),
      enableLlmsTxt: cfg?.enableLlmsTxt !== false,
      enableRss: cfg?.enableRss !== false,
      endpoints: {
        llmsTxt: `${baseUrl}/llms.txt`,
        llmsFullTxt: `${baseUrl}/llms-full.txt`,
        sitemap: `${baseUrl}/sitemap.xml`,
        robotsTxt: `${baseUrl}/robots.txt`,
        rssFeed: `${baseUrl}/blogs/rss.xml`,
        googleShoppingFeed: `${baseUrl}/api/feeds/google-shopping.xml`,
        agentManifest: `${baseUrl}/.well-known/agent.json`,
      },
    };
  }

  // --- MCP Tool Definitions ---

  interface McpToolDef {
    name: string;
    description: string;
    requiredScope: AntigravityBridgeScope;
    inputSchema: Record<string, any>;
    handler: (
      baseUrl: string,
      args: Record<string, any>,
      ctx: { mode: AntigravityTokenMode; tokenLabel?: string }
    ) => Promise<any>;
  }

  const mcpTools: McpToolDef[] = [
    {
      name: "get_store_overview",
      description:
        "Returns live store overview metrics for Fantasy Forge Creations: product counts, categories, blog counts, SEO status, and bridge endpoints.",
      requiredScope: "analytics:read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      handler: async (baseUrl, _args, ctx) => executeStoreOverview(baseUrl, ctx.mode),
    },
    {
      name: "search_products",
      description:
        "Search the live Fantasy Forge Creations product catalog by keyword, category, or max price in USD. Returns real-time pricing, sizes, colors, and checkout links.",
      requiredScope: "catalog:read",
      inputSchema: {
        type: "object",
        properties: {
          q: { type: "string", description: "Search keyword (e.g. hoodie, dragon, dice, tee)" },
          category: { type: "string", description: "Category filter (e.g. Hoodies, T-Shirts, Accessories)" },
          maxPrice: { type: "number", description: "Maximum price in USD" },
          limit: { type: "integer", description: "Maximum results (1-50, default 20)", minimum: 1, maximum: 50 },
        },
        additionalProperties: false,
      },
      handler: async (baseUrl, args) => executeSearchProducts(baseUrl, args),
    },
    {
      name: "get_product_details",
      description:
        "Fetch full details, all variants (sizes, colors, prices), and direct checkout links for a specific product by its ID.",
      requiredScope: "catalog:read",
      inputSchema: {
        type: "object",
        required: ["productId"],
        properties: {
          productId: { type: "string", description: "Product ID from search_products" },
        },
        additionalProperties: false,
      },
      handler: async (baseUrl, args) => {
        const prod = await executeGetProduct(baseUrl, String(args.productId || ""));
        if (!prod) {
          throw new Error(`Product '${args.productId}' was not found in the active catalog.`);
        }
        return prod;
      },
    },
    {
      name: "list_blog_posts",
      description:
        "List blog articles and drafts from Fantasy Forge Chronicles with optional status ('published', 'draft', 'all') and search query filtering.",
      requiredScope: "blog:read",
      inputSchema: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["all", "published", "draft"], default: "all" },
          q: { type: "string", description: "Optional search keyword" },
          limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
        },
        additionalProperties: false,
      },
      handler: async (_baseUrl, args, ctx) => executeListBlogPosts(args, ctx.mode),
    },
    {
      name: "get_blog_post",
      description: "Retrieve a complete blog article (including full content and metadata) by its ID or URL slug.",
      requiredScope: "blog:read",
      inputSchema: {
        type: "object",
        required: ["idOrSlug"],
        properties: {
          idOrSlug: { type: "string", description: "Post ID or slug" },
        },
        additionalProperties: false,
      },
      handler: async (_baseUrl, args, ctx) => {
        const post = executeGetBlogPost(String(args.idOrSlug || ""), ctx.mode);
        if (!post) {
          throw new Error(`Blog post '${args.idOrSlug}' not found.`);
        }
        return post;
      },
    },
    {
      name: "upsert_blog_draft",
      description:
        "Create or update a blog draft (or publish when publish=true in live mode). In Sandbox Mode, writes go to the isolated Sandbox Staging Queue without touching live posts.",
      requiredScope: "blog:write",
      inputSchema: {
        type: "object",
        required: ["title", "content"],
        properties: {
          id: { type: "string", description: "Optional existing post ID to update" },
          title: { type: "string", description: "Article title" },
          slug: { type: "string", description: "Optional URL-safe slug" },
          excerpt: { type: "string", description: "Short summary (max 400 chars)" },
          content: { type: "string", description: "Article body (Markdown or safe HTML)" },
          category: { type: "string", description: "Article category" },
          tags: { type: "array", items: { type: "string" }, description: "Topic tags" },
          author: { type: "string", description: "Author display name" },
          publish: { type: "boolean", description: "Set true to publish immediately in live mode; ignored in sandbox mode", default: false },
        },
        additionalProperties: false,
      },
      handler: async (_baseUrl, args, ctx) => executeUpsertBlogPost(args, ctx.mode),
    },
    {
      name: "get_seo_status",
      description:
        "Retrieve live SEO configuration, AI discovery endpoints (llms.txt, sitemap, RSS, Merchant Center feed), and indexing flags.",
      requiredScope: "seo:read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      handler: async (baseUrl) => executeGetSeoSummary(baseUrl),
    },
    {
      name: "create_checkout_session",
      description:
        "Create a verified 1-click checkout session (or simulated dry-run checkout in Sandbox Mode) preloaded with requested product items.",
      requiredScope: "checkout:create",
      inputSchema: {
        type: "object",
        required: ["items"],
        properties: {
          items: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              required: ["id"],
              properties: {
                id: { type: "string", description: "Product ID" },
                variantId: { type: "string", description: "Optional Variant ID" },
                quantity: { type: "integer", minimum: 1, maximum: 50, default: 1 },
              },
            },
          },
          couponCode: { type: "string", description: "Optional promo coupon code" },
          customerEmail: { type: "string", description: "Optional customer email" },
        },
        additionalProperties: false,
      },
      handler: async (baseUrl, args, ctx) =>
        executeCheckout(
          baseUrl,
          {
            items: Array.isArray(args.items) ? args.items : [],
            couponCode: args.couponCode ? String(args.couponCode) : undefined,
            customerEmail: args.customerEmail ? String(args.customerEmail) : undefined,
          },
          ctx.mode,
          ctx.tokenLabel
        ),
    },
  ];

  // =========================================================================
  // 1. PUBLIC DISCOVERY ENDPOINTS (Health & OpenAPI 3.1.0 Spec)
  // =========================================================================

  app.get("/api/antigravity/health", (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const activeTokenCount = loadTokens().filter((t) => t.active).length;
    const hasEnvToken = Boolean((process.env.ANTIGRAVITY_BRIDGE_TOKEN || "").trim().length >= 16);

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.json({
      status: "ok",
      service: "Fantasy Forge Antigravity Bridge",
      version: SERVER_VERSION,
      mcpProtocolVersion: MCP_PROTOCOL_VERSION,
      authConfigured: hasEnvToken || activeTokenCount > 0,
      endpoints: {
        mcp: `${baseUrl}/api/antigravity/mcp`,
        openApi: `${baseUrl}/api/antigravity/openapi.json`,
        summary: `${baseUrl}/api/antigravity/summary`,
        catalog: `${baseUrl}/api/antigravity/catalog`,
        blog: `${baseUrl}/api/antigravity/blog`,
        seo: `${baseUrl}/api/antigravity/seo`,
        checkout: `${baseUrl}/api/antigravity/checkout`,
      },
      scopes: ALL_BRIDGE_SCOPES,
    });
  });

  app.get("/api/antigravity/openapi.json", (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.json({
      openapi: "3.1.0",
      info: {
        title: "Fantasy Forge Creations — Google Antigravity Bridge API",
        version: SERVER_VERSION,
        description:
          "Authenticated REST + Streamable HTTP MCP bridge allowing a Google Antigravity agent to inspect live products, manage blog drafts, check SEO state, and generate verified checkout sessions.",
      },
      servers: [{ url: baseUrl, description: "Fantasy Forge Server" }],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            description: "Scoped bridge token issued from Admin > Agentic Commerce or ANTIGRAVITY_BRIDGE_TOKEN.",
          },
        },
      },
      security: [{ bearerAuth: [] }],
      paths: {
        "/api/antigravity/mcp": {
          post: {
            operationId: "antigravityMcpRpc",
            summary: "Streamable HTTP Model Context Protocol (MCP) JSON-RPC 2.0 endpoint",
            description:
              "Supports initialize, notifications/initialized, ping, tools/list, tools/call, resources/list, and resources/read.",
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["jsonrpc", "method"],
                    properties: {
                      jsonrpc: { type: "string", enum: ["2.0"] },
                      id: { type: ["string", "integer", "null"] },
                      method: { type: "string" },
                      params: { type: "object" },
                    },
                  },
                },
              },
            },
            responses: { "200": { description: "JSON-RPC 2.0 response" } },
          },
        },
        "/api/antigravity/summary": {
          get: {
            operationId: "getStoreOverview",
            summary: "Get live store metrics and endpoint map (scope: analytics:read)",
            responses: { "200": { description: "Store overview JSON" } },
          },
        },
        "/api/antigravity/catalog": {
          get: {
            operationId: "searchCatalog",
            summary: "Search live products and variants (scope: catalog:read)",
            parameters: [
              { name: "q", in: "query", schema: { type: "string" } },
              { name: "category", in: "query", schema: { type: "string" } },
              { name: "maxPrice", in: "query", schema: { type: "number" } },
              { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
            ],
            responses: { "200": { description: "Matching catalog items" } },
          },
        },
        "/api/antigravity/products/{id}": {
          get: {
            operationId: "getProductById",
            summary: "Get single product details and variants (scope: catalog:read)",
            parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
            responses: { "200": { description: "Product details" }, "404": { description: "Not found" } },
          },
        },
        "/api/antigravity/blog": {
          get: {
            operationId: "listBlogPosts",
            summary: "List blog posts and drafts (scope: blog:read)",
            parameters: [
              { name: "status", in: "query", schema: { type: "string", enum: ["all", "published", "draft"] } },
              { name: "q", in: "query", schema: { type: "string" } },
              { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
            ],
            responses: { "200": { description: "Blog posts list" } },
          },
          post: {
            operationId: "upsertBlogPost",
            summary: "Create or update a blog draft or article (scope: blog:write)",
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["title", "content"],
                    properties: {
                      id: { type: "string" },
                      title: { type: "string" },
                      slug: { type: "string" },
                      excerpt: { type: "string" },
                      content: { type: "string" },
                      category: { type: "string" },
                      tags: { type: "array", items: { type: "string" } },
                      author: { type: "string" },
                      publish: { type: "boolean", default: false },
                    },
                  },
                },
              },
            },
            responses: { "200": { description: "Saved post object" } },
          },
        },
        "/api/antigravity/blog/{id}": {
          get: {
            operationId: "getBlogPost",
            summary: "Get full blog post by ID or slug (scope: blog:read)",
            parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
            responses: { "200": { description: "Full blog post" }, "404": { description: "Not found" } },
          },
        },
        "/api/antigravity/seo": {
          get: {
            operationId: "getSeoStatus",
            summary: "Get live SEO status and crawler feeds (scope: seo:read)",
            responses: { "200": { description: "SEO status JSON" } },
          },
        },
        "/api/antigravity/checkout": {
          post: {
            operationId: "createCheckoutSession",
            summary: "Create verified 1-click checkout session (scope: checkout:create)",
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["items"],
                    properties: {
                      items: {
                        type: "array",
                        items: {
                          type: "object",
                          required: ["id"],
                          properties: {
                            id: { type: "string" },
                            variantId: { type: "string" },
                            quantity: { type: "integer", default: 1 },
                          },
                        },
                      },
                      couponCode: { type: "string" },
                      customerEmail: { type: "string" },
                    },
                  },
                },
              },
            },
            responses: { "200": { description: "Checkout session object with payment URL" } },
          },
        },
      },
    });
  });

  // =========================================================================
  // 2. REMOTE MCP SERVER (Streamable HTTP JSON-RPC 2.0)
  // =========================================================================

  app.get("/api/antigravity/mcp", (_req, res) => {
    res.status(405).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Use HTTP POST with JSON-RPC 2.0 payload and 'Authorization: Bearer <token>' for MCP requests.",
      },
    });
  });

  app.post("/api/antigravity/mcp", async (req, res) => {
    const startedAt = Date.now();
    const auth = authenticateBridgeRequest(req);
    const effectiveMode: AntigravityTokenMode = auth.mode || "sandbox";
    if (!auth.ok) {
      appendAuditLog({
        transport: "mcp",
        mode: effectiveMode,
        action: String(req.body?.method || "unauthorized"),
        tokenLabel: auth.tokenLabel || "anonymous",
        status: auth.status || 401,
        durationMs: Date.now() - startedAt,
        ok: false,
        error: auth.error,
      });
      return res.status(auth.status || 401).json({
        jsonrpc: "2.0",
        id: req.body?.id ?? null,
        error: { code: -32001, message: auth.error || "Unauthorized" },
      });
    }

    const baseUrl = resolveBaseUrl(req);
    const body = req.body;
    if (!body || typeof body !== "object" || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
      return res.status(400).json({
        jsonrpc: "2.0",
        id: body?.id ?? null,
        error: { code: -32600, message: "Invalid Request: expected JSON-RPC 2.0 object with 'method'." },
      });
    }

    const id = body.id ?? null;
    const method = body.method;
    const params = (body.params && typeof body.params === "object") ? body.params : {};
    const grantedScopes = auth.scopes || [];

    const reply = (result: any, actionName = method) => {
      appendAuditLog({
        transport: "mcp",
        mode: effectiveMode,
        action: actionName,
        tokenLabel: auth.tokenLabel || "unknown",
        status: 200,
        durationMs: Date.now() - startedAt,
        ok: true,
      });
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("MCP-Protocol-Version", MCP_PROTOCOL_VERSION);
      res.setHeader("X-Bridge-Mode", effectiveMode);
      return res.json({ jsonrpc: "2.0", id, result });
    };

    const replyError = (code: number, message: string, httpStatus = 200, actionName = method) => {
      appendAuditLog({
        transport: "mcp",
        mode: effectiveMode,
        action: actionName,
        tokenLabel: auth.tokenLabel || "unknown",
        status: httpStatus,
        durationMs: Date.now() - startedAt,
        ok: false,
        error: message,
      });
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.status(httpStatus).json({ jsonrpc: "2.0", id, error: { code, message } });
    };

    try {
      if (method === "initialize") {
        return reply({
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: {
            name: "fantasy-forge-antigravity-bridge",
            version: SERVER_VERSION,
            mode: effectiveMode,
          },
        });
      }

      if (method === "notifications/initialized") {
        return res.status(202).end();
      }

      if (method === "ping") {
        return reply({ ok: true, mode: effectiveMode, timestamp: new Date().toISOString() });
      }

      if (method === "tools/list") {
        const availableTools = mcpTools
          .filter((t) => grantedScopes.includes(t.requiredScope))
          .map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          }));
        return reply({ tools: availableTools, mode: effectiveMode });
      }

      if (method === "tools/call") {
        const toolName = String(params.name || "").trim();
        const toolArgs = (params.arguments && typeof params.arguments === "object") ? params.arguments : {};
        const tool = mcpTools.find((t) => t.name === toolName);
        if (!tool) {
          return replyError(-32602, `Unknown MCP tool '${toolName}'.`, 200, `tools/call:${toolName || "unknown"}`);
        }
        if (!grantedScopes.includes(tool.requiredScope)) {
          return replyError(
            -32003,
            `Access denied: tool '${toolName}' requires scope '${tool.requiredScope}'.`,
            403,
            `tools/call:${toolName}`
          );
        }

        const data = await tool.handler(baseUrl, toolArgs, {
          mode: effectiveMode,
          tokenLabel: auth.tokenLabel,
        });
        return reply(
          {
            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
            structuredContent: data,
            isError: false,
          },
          `tools/call:${toolName}`
        );
      }

      if (method === "resources/list") {
        const resources = [
          grantedScopes.includes("analytics:read") && {
            uri: "fantasyforge://store/overview",
            name: "Store Overview",
            description: "Live summary of Fantasy Forge products, blog posts, and SEO status.",
            mimeType: "application/json",
          },
          grantedScopes.includes("catalog:read") && {
            uri: "fantasyforge://catalog/summary",
            name: "Live Product Catalog",
            description: "Active Fantasy Forge apparel and accessory catalog with pricing and variants.",
            mimeType: "application/json",
          },
          grantedScopes.includes("blog:read") && {
            uri: "fantasyforge://blog/index",
            name: "Blog Articles Index",
            description: "Published and draft articles from Fantasy Forge Chronicles.",
            mimeType: "application/json",
          },
        ].filter(Boolean);
        return reply({ resources });
      }

      if (method === "resources/read") {
        const uri = String(params.uri || "").trim();
        if (uri === "fantasyforge://store/overview") {
          if (!grantedScopes.includes("analytics:read")) {
            return replyError(-32003, "Scope 'analytics:read' required.", 403, `resources/read:${uri}`);
          }
          const data = await executeStoreOverview(baseUrl, effectiveMode);
          return reply(
            { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(data, null, 2) }] },
            `resources/read:${uri}`
          );
        }
        if (uri === "fantasyforge://catalog/summary") {
          if (!grantedScopes.includes("catalog:read")) {
            return replyError(-32003, "Scope 'catalog:read' required.", 403, `resources/read:${uri}`);
          }
          const data = await executeSearchProducts(baseUrl, { limit: 50 });
          return reply(
            { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(data, null, 2) }] },
            `resources/read:${uri}`
          );
        }
        if (uri === "fantasyforge://blog/index") {
          if (!grantedScopes.includes("blog:read")) {
            return replyError(-32003, "Scope 'blog:read' required.", 403, `resources/read:${uri}`);
          }
          const data = executeListBlogPosts({ limit: 50 }, effectiveMode);
          return reply(
            { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(data, null, 2) }] },
            `resources/read:${uri}`
          );
        }
        return replyError(-32602, `Unknown resource URI '${uri}'.`, 200, `resources/read:${uri}`);
      }

      return replyError(-32601, `Method '${method}' is not supported.`);
    } catch (err: any) {
      return replyError(-32603, err?.message || "Internal MCP server error", 500);
    }
  });

  // =========================================================================
  // 3. AUTHENTICATED REST BRIDGE ENDPOINTS
  // =========================================================================

  function withBridgeAuth(
    scope: AntigravityBridgeScope,
    actionLabel: string,
    handler: (
      req: express.Request,
      res: express.Response,
      auth: BridgeAuthContext,
      baseUrl: string,
      mode: AntigravityTokenMode
    ) => Promise<any>
  ) {
    return async (req: express.Request, res: express.Response) => {
      const startedAt = Date.now();
      const auth = authenticateBridgeRequest(req, scope);
      const effectiveMode: AntigravityTokenMode = auth.mode || "sandbox";
      if (!auth.ok) {
        appendAuditLog({
          transport: "rest",
          mode: effectiveMode,
          action: actionLabel,
          tokenLabel: auth.tokenLabel || "anonymous",
          status: auth.status || 401,
          durationMs: Date.now() - startedAt,
          ok: false,
          error: auth.error,
        });
        return res.status(auth.status || 401).json({ success: false, error: auth.error });
      }
      try {
        const baseUrl = resolveBaseUrl(req);
        const result = await handler(req, res, auth, baseUrl, effectiveMode);
        if (!res.headersSent) {
          appendAuditLog({
            transport: "rest",
            mode: effectiveMode,
            action: actionLabel,
            tokenLabel: auth.tokenLabel || "unknown",
            status: 200,
            durationMs: Date.now() - startedAt,
            ok: true,
          });
          res.setHeader("X-Bridge-Mode", effectiveMode);
          return res.json({ success: true, mode: effectiveMode, sandbox: effectiveMode === "sandbox", data: result });
        }
      } catch (err: any) {
        const status = err?.statusCode || 500;
        appendAuditLog({
          transport: "rest",
          mode: effectiveMode,
          action: actionLabel,
          tokenLabel: auth.tokenLabel || "unknown",
          status,
          durationMs: Date.now() - startedAt,
          ok: false,
          error: err?.message,
        });
        if (!res.headersSent) {
          return res.status(status).json({ success: false, error: err?.message || "Bridge request failed" });
        }
      }
    };
  }

  app.get(
    "/api/antigravity/summary",
    withBridgeAuth("analytics:read", "GET /summary", async (_req, _res, _auth, baseUrl, mode) => {
      return executeStoreOverview(baseUrl, mode);
    })
  );

  app.get(
    "/api/antigravity/catalog",
    withBridgeAuth("catalog:read", "GET /catalog", async (req, _res, _auth, baseUrl) => {
      return executeSearchProducts(baseUrl, {
        q: req.query.q ? String(req.query.q) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
    })
  );

  app.get(
    "/api/antigravity/products/:id",
    withBridgeAuth("catalog:read", "GET /products/:id", async (req, _res, _auth, baseUrl) => {
      const prod = await executeGetProduct(baseUrl, req.params.id);
      if (!prod) {
        const err: any = new Error(`Product '${req.params.id}' not found.`);
        err.statusCode = 404;
        throw err;
      }
      return prod;
    })
  );

  app.get(
    "/api/antigravity/blog",
    withBridgeAuth("blog:read", "GET /blog", async (req, _res, _auth, _baseUrl, mode) => {
      return executeListBlogPosts(
        {
          status: req.query.status ? String(req.query.status) : undefined,
          q: req.query.q ? String(req.query.q) : undefined,
          limit: req.query.limit ? Number(req.query.limit) : undefined,
        },
        mode
      );
    })
  );

  app.get(
    "/api/antigravity/blog/:id",
    withBridgeAuth("blog:read", "GET /blog/:id", async (req, _res, _auth, _baseUrl, mode) => {
      const post = executeGetBlogPost(req.params.id, mode);
      if (!post) {
        const err: any = new Error(`Blog post '${req.params.id}' not found.`);
        err.statusCode = 404;
        throw err;
      }
      return post;
    })
  );

  app.post(
    "/api/antigravity/blog",
    withBridgeAuth("blog:write", "POST /blog", async (req, _res, _auth, _baseUrl, mode) => {
      try {
        return executeUpsertBlogPost(req.body || {}, mode);
      } catch (e: any) {
        e.statusCode = 400;
        throw e;
      }
    })
  );

  app.get(
    "/api/antigravity/seo",
    withBridgeAuth("seo:read", "GET /seo", async (_req, _res, _auth, baseUrl) => {
      return executeGetSeoSummary(baseUrl);
    })
  );

  app.post(
    "/api/antigravity/checkout",
    withBridgeAuth("checkout:create", "POST /checkout", async (req, _res, auth, baseUrl, mode) => {
      const body = req.body || {};
      if (!Array.isArray(body.items) || body.items.length === 0) {
        const err: any = new Error("Checkout requires a non-empty 'items' array.");
        err.statusCode = 400;
        throw err;
      }
      return executeCheckout(
        baseUrl,
        {
          items: body.items,
          couponCode: body.couponCode ? String(body.couponCode) : undefined,
          customerEmail: body.customerEmail ? String(body.customerEmail) : undefined,
          shippingAddress: body.shippingAddress,
          shippingMethod: body.shippingMethod ? String(body.shippingMethod) : undefined,
        },
        mode,
        auth.tokenLabel
      );
    })
  );

  // =========================================================================
  // 4. ADMIN MANAGEMENT ROUTES (Strict Firebase Admin Auth via verifyAdminAuth)
  // =========================================================================

  app.get("/api/antigravity/admin/status", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }
    const baseUrl = resolveBaseUrl(req);
    const tokens = loadTokens().map((t) => ({
      id: t.id,
      label: t.label,
      prefix: t.prefix,
      mode: t.mode === "live" ? "live" : "sandbox",
      scopes: t.scopes,
      createdAt: t.createdAt,
      createdBy: t.createdBy,
      lastUsedAt: t.lastUsedAt,
      usageCount: t.usageCount || 0,
      active: t.active,
    }));
    const hasEnvToken = Boolean((process.env.ANTIGRAVITY_BRIDGE_TOKEN || "").trim().length >= 16);

    return res.json({
      success: true,
      bridge: {
        version: SERVER_VERSION,
        mcpProtocolVersion: MCP_PROTOCOL_VERSION,
        hasEnvToken,
        globalSandboxLocked: Boolean(sandbox?.isAntigravitySandboxForced()),
        mcpUrl: `${baseUrl}/api/antigravity/mcp`,
        openApiUrl: `${baseUrl}/api/antigravity/openapi.json`,
        healthUrl: `${baseUrl}/api/antigravity/health`,
        availableScopes: ALL_BRIDGE_SCOPES,
        tools: mcpTools.map((t) => ({
          name: t.name,
          description: t.description,
          requiredScope: t.requiredScope,
        })),
      },
      tokens,
      logs: loadAuditLogs().slice(0, 30),
    });
  });

  app.post("/api/antigravity/admin/tokens", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }

    const label = String(req.body?.label || "Google Antigravity Agent").trim().slice(0, 80);
    const mode: AntigravityTokenMode = req.body?.mode === "live" ? "live" : "sandbox";
    const requestedScopes: string[] = Array.isArray(req.body?.scopes) ? req.body.scopes : ALL_BRIDGE_SCOPES;
    const validScopes = requestedScopes.filter((s): s is AntigravityBridgeScope =>
      (ALL_BRIDGE_SCOPES as string[]).includes(s)
    );

    if (validScopes.length === 0) {
      return res.status(400).json({ success: false, error: "Select at least one valid permission scope." });
    }

    const tokenPrefixTag = mode === "sandbox" ? "ffc_sb_" : "ffc_ag_";
    const rawSecret = `${tokenPrefixTag}${crypto.randomBytes(28).toString("hex")}`;
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = hashToken(rawSecret, salt);
    const id = `agtok_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const prefix = `${rawSecret.slice(0, 14)}…${rawSecret.slice(-4)}`;

    const record: StoredBridgeToken = {
      id,
      label: label || "Google Antigravity Agent",
      prefix,
      salt,
      hash,
      mode,
      scopes: Array.from(new Set(validScopes)),
      createdAt: new Date().toISOString(),
      createdBy: adminAuth.email || "admin",
      lastUsedAt: null,
      usageCount: 0,
      active: true,
    };

    const existing = loadTokens();
    persistTokens([record, ...existing].slice(0, 25));

    return res.status(201).json({
      success: true,
      token: {
        id: record.id,
        label: record.label,
        prefix: record.prefix,
        mode: record.mode,
        scopes: record.scopes,
        createdAt: record.createdAt,
        active: record.active,
      },
      // Shown once upon creation; never persisted in plaintext or retrievable again
      rawToken: rawSecret,
    });
  });

  app.delete("/api/antigravity/admin/tokens/:id", async (req, res) => {
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }

    const targetId = String(req.params.id || "").trim();
    const existing = loadTokens();
    const next = existing.filter((t) => t.id !== targetId);
    if (next.length === existing.length) {
      return res.status(404).json({ success: false, error: "Bridge token not found." });
    }
    persistTokens(next);
    return res.json({ success: true, revokedId: targetId });
  });

  app.post("/api/antigravity/admin/test", async (req, res) => {
    const startedAt = Date.now();
    const adminAuth = await verifyAdminAuth(req);
    if (!adminAuth.ok) {
      return res.status(401).json({ success: false, error: adminAuth.error || "Admin authorization required." });
    }

    try {
      const baseUrl = resolveBaseUrl(req);
      const overview = await executeStoreOverview(baseUrl, "sandbox");
      const sampleProducts = await executeSearchProducts(baseUrl, { limit: 3 });
      const durationMs = Date.now() - startedAt;

      appendAuditLog({
        transport: "self_test",
        mode: "sandbox",
        action: "MCP initialize + get_store_overview + search_products",
        tokenLabel: `Admin Self-Test (${adminAuth.email || "admin"})`,
        status: 200,
        durationMs,
        ok: true,
      });

      return res.json({
        success: true,
        durationMs,
        protocolVersion: MCP_PROTOCOL_VERSION,
        toolsRegistered: mcpTools.length,
        overview,
        sampleProductsCount: sampleProducts.returned,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Bridge self-test failed.",
      });
    }
  });

  console.log("[Antigravity Bridge] Remote MCP (/api/antigravity/mcp) & REST Bridge (/api/antigravity/*) mounted.");
}
