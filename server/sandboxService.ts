import crypto from "crypto";
import fs from "fs";
import path from "path";
import type express from "express";

export type FeatureFlagStage = "off" | "sandbox" | "live";

export interface FeatureFlagItem {
  id: string;
  name: string;
  description: string;
  stage: FeatureFlagStage;
  category: "storefront" | "agent" | "checkout" | "content";
  updatedAt: string;
  builtIn?: boolean;
}

export interface SandboxSettings {
  forceAntigravitySandbox: boolean;
  blockExternalWebhooks: boolean;
  updatedAt: string;
}

export interface SandboxConfigFile {
  settings: SandboxSettings;
  flags: FeatureFlagItem[];
}

export interface SandboxCheckoutRecord {
  sessionId: string;
  sandbox: true;
  createdAt: string;
  items: any[];
  subtotal: number;
  shippingEstimate: number;
  taxEstimate: number;
  discount: number;
  total: number;
  couponCode?: string | null;
  customerEmail?: string;
  tokenLabel?: string;
}

export interface SandboxServiceDeps {
  app: express.Express;
  verifyAdminAuth: (req: express.Request) => Promise<{ ok: boolean; email?: string; error?: string }>;
  promoteBlogPostToLive: (post: any) => void;
}

const DATA_DIR = path.join(process.cwd(), "data");
const SANDBOX_CONFIG_PATH = path.join(DATA_DIR, "sandbox-config.json");
const SANDBOX_BLOG_PATH = path.join(DATA_DIR, "sandbox-blog-posts.json");

const DEFAULT_FLAGS: FeatureFlagItem[] = [
  {
    id: "antigravity_bridge_writes",
    name: "Antigravity Agent Live Writes",
    description: "Controls whether Antigravity bridge blog/content write tools target live store data or remain isolated in Sandbox staging.",
    stage: "sandbox",
    category: "agent",
    updatedAt: new Date().toISOString(),
    builtIn: true,
  },
  {
    id: "experimental_storefront_ui",
    name: "Experimental Storefront Components",
    description: "Gates newly built storefront UI experiments so only signed-in admins in Sandbox Preview see them before public release.",
    stage: "sandbox",
    category: "storefront",
    updatedAt: new Date().toISOString(),
    builtIn: true,
  },
  {
    id: "beta_checkout_enhancements",
    name: "Beta Checkout & Upsell Flows",
    description: "Stage checkout layout changes, bundle upsells, or payment tweaks privately in Sandbox before enabling for shoppers.",
    stage: "sandbox",
    category: "checkout",
    updatedAt: new Date().toISOString(),
    builtIn: true,
  },
  {
    id: "ai_content_automation",
    name: "Automated Content & SEO Pipelines",
    description: "Hold automated blog/SEO generation updates in Sandbox review before publishing to live pages.",
    stage: "sandbox",
    category: "content",
    updatedAt: new Date().toISOString(),
    builtIn: true,
  },
];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function sanitizeFlagId(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

export function createSandboxManager() {
  const sandboxCheckouts: SandboxCheckoutRecord[] = [];

  function loadConfig(): SandboxConfigFile {
    try {
      if (fs.existsSync(SANDBOX_CONFIG_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(SANDBOX_CONFIG_PATH, "utf-8"));
        const settings: SandboxSettings = {
          forceAntigravitySandbox: parsed?.settings?.forceAntigravitySandbox === true,
          blockExternalWebhooks: parsed?.settings?.blockExternalWebhooks !== false,
          updatedAt: parsed?.settings?.updatedAt || new Date().toISOString(),
        };
        const existingFlags: FeatureFlagItem[] = Array.isArray(parsed?.flags) ? parsed.flags : [];
        const byId = new Map<string, FeatureFlagItem>();
        for (const def of DEFAULT_FLAGS) byId.set(def.id, def);
        for (const f of existingFlags) {
          if (f && f.id) byId.set(f.id, f);
        }
        return { settings, flags: Array.from(byId.values()) };
      }
    } catch {
      // Fallback to defaults
    }
    return {
      settings: {
        forceAntigravitySandbox: false,
        blockExternalWebhooks: true,
        updatedAt: new Date().toISOString(),
      },
      flags: DEFAULT_FLAGS,
    };
  }

  function saveConfig(cfg: SandboxConfigFile) {
    ensureDataDir();
    fs.writeFileSync(SANDBOX_CONFIG_PATH, JSON.stringify(cfg, null, 2), "utf-8");
  }

  function getSandboxBlogPosts(): any[] {
    try {
      if (!fs.existsSync(SANDBOX_BLOG_PATH)) return [];
      const parsed = JSON.parse(fs.readFileSync(SANDBOX_BLOG_PATH, "utf-8"));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveSandboxBlogPost(post: any) {
    const existing = getSandboxBlogPosts();
    const id = String(post.id || `sb_post_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`);
    const stamped = {
      ...post,
      id,
      sandbox: true,
      stagedAt: new Date().toISOString(),
    };
    const next = [stamped, ...existing.filter((p) => String(p.id) !== id)].slice(0, 100);
    ensureDataDir();
    fs.writeFileSync(SANDBOX_BLOG_PATH, JSON.stringify(next, null, 2), "utf-8");
    return stamped;
  }

  function deleteSandboxBlogPost(id: string): boolean {
    const existing = getSandboxBlogPosts();
    const next = existing.filter((p) => String(p.id) !== String(id));
    if (next.length === existing.length) return false;
    ensureDataDir();
    fs.writeFileSync(SANDBOX_BLOG_PATH, JSON.stringify(next, null, 2), "utf-8");
    return true;
  }

  function recordSandboxCheckout(record: Omit<SandboxCheckoutRecord, "sandbox" | "createdAt">): SandboxCheckoutRecord {
    const full: SandboxCheckoutRecord = {
      ...record,
      sandbox: true,
      createdAt: new Date().toISOString(),
    };
    sandboxCheckouts.unshift(full);
    if (sandboxCheckouts.length > 50) sandboxCheckouts.length = 50;
    return full;
  }

  function getSandboxCheckouts(): SandboxCheckoutRecord[] {
    return [...sandboxCheckouts];
  }

  function resetSandboxData() {
    ensureDataDir();
    fs.writeFileSync(SANDBOX_BLOG_PATH, JSON.stringify([], null, 2), "utf-8");
    sandboxCheckouts.length = 0;
  }

  function isAntigravitySandboxForced(): boolean {
    const cfg = loadConfig();
    if (cfg.settings.forceAntigravitySandbox) return true;
    const writesFlag = cfg.flags.find((f) => f.id === "antigravity_bridge_writes");
    return Boolean(writesFlag && writesFlag.stage !== "live");
  }

  function registerRoutes(deps: SandboxServiceDeps) {
    const { app, verifyAdminAuth, promoteBlogPostToLive } = deps;

    // Public read-only feature rollout states (contains no private settings or staged data)
    app.get("/api/sandbox/public-flags", (_req, res) => {
      const cfg = loadConfig();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.json({
        success: true,
        flags: cfg.flags.map((f) => ({
          id: f.id,
          name: f.name,
          stage: f.stage,
          category: f.category,
        })),
      });
    });

    // Admin full sandbox state
    app.get("/api/sandbox/admin/state", async (req, res) => {
      const auth = await verifyAdminAuth(req);
      if (!auth.ok) {
        return res.status(401).json({ success: false, error: auth.error || "Admin authorization required." });
      }
      const cfg = loadConfig();
      return res.json({
        success: true,
        settings: cfg.settings,
        flags: cfg.flags,
        stagedBlogPosts: getSandboxBlogPosts(),
        stagedCheckouts: getSandboxCheckouts(),
      });
    });

    // Admin update sandbox global safety settings
    app.patch("/api/sandbox/admin/settings", async (req, res) => {
      const auth = await verifyAdminAuth(req);
      if (!auth.ok) {
        return res.status(401).json({ success: false, error: auth.error || "Admin authorization required." });
      }
      const cfg = loadConfig();
      const body = req.body || {};
      if (typeof body.forceAntigravitySandbox === "boolean") {
        cfg.settings.forceAntigravitySandbox = body.forceAntigravitySandbox;
      }
      if (typeof body.blockExternalWebhooks === "boolean") {
        cfg.settings.blockExternalWebhooks = body.blockExternalWebhooks;
      }
      cfg.settings.updatedAt = new Date().toISOString();
      saveConfig(cfg);
      return res.json({ success: true, settings: cfg.settings });
    });

    // Admin create or update a feature flag stage
    app.post("/api/sandbox/admin/flags", async (req, res) => {
      const auth = await verifyAdminAuth(req);
      if (!auth.ok) {
        return res.status(401).json({ success: false, error: auth.error || "Admin authorization required." });
      }
      const body = req.body || {};
      const id = sanitizeFlagId(body.id || body.name);
      const validStages: FeatureFlagStage[] = ["off", "sandbox", "live"];
      const stage: FeatureFlagStage = validStages.includes(body.stage) ? body.stage : "sandbox";
      const validCats = ["storefront", "agent", "checkout", "content"] as const;
      const category = validCats.includes(body.category) ? body.category : "storefront";

      if (!id) {
        return res.status(400).json({ success: false, error: "A valid flag key or name is required." });
      }

      const cfg = loadConfig();
      const idx = cfg.flags.findIndex((f) => f.id === id);
      const now = new Date().toISOString();

      if (idx >= 0) {
        cfg.flags[idx] = {
          ...cfg.flags[idx],
          name: body.name ? String(body.name).trim().slice(0, 80) : cfg.flags[idx].name,
          description:
            body.description !== undefined
              ? String(body.description).trim().slice(0, 260)
              : cfg.flags[idx].description,
          stage,
          category: body.category ? category : cfg.flags[idx].category,
          updatedAt: now,
        };
      } else {
        const name = String(body.name || id).trim().slice(0, 80);
        const description = String(body.description || "Custom staged feature flag.").trim().slice(0, 260);
        cfg.flags.push({
          id,
          name,
          description,
          stage,
          category,
          updatedAt: now,
          builtIn: false,
        });
      }

      saveConfig(cfg);
      return res.json({ success: true, flags: cfg.flags });
    });

    // Admin delete a custom feature flag
    app.delete("/api/sandbox/admin/flags/:id", async (req, res) => {
      const auth = await verifyAdminAuth(req);
      if (!auth.ok) {
        return res.status(401).json({ success: false, error: auth.error || "Admin authorization required." });
      }
      const targetId = sanitizeFlagId(req.params.id);
      const cfg = loadConfig();
      const existing = cfg.flags.find((f) => f.id === targetId);
      if (!existing) {
        return res.status(404).json({ success: false, error: "Feature flag not found." });
      }
      if (existing.builtIn) {
        return res.status(400).json({ success: false, error: "Built-in safety flags cannot be deleted; set to Off or Live instead." });
      }
      cfg.flags = cfg.flags.filter((f) => f.id !== targetId);
      saveConfig(cfg);
      return res.json({ success: true, flags: cfg.flags });
    });

    // Admin promote a sandbox-staged blog post into the live blog store
    app.post("/api/sandbox/admin/blog/:id/promote", async (req, res) => {
      const auth = await verifyAdminAuth(req);
      if (!auth.ok) {
        return res.status(401).json({ success: false, error: auth.error || "Admin authorization required." });
      }
      const targetId = String(req.params.id || "").trim();
      const publishNow = req.body?.publish === true;
      const staged = getSandboxBlogPosts().find((p) => String(p.id) === targetId);
      if (!staged) {
        return res.status(404).json({ success: false, error: "Staged sandbox post not found." });
      }

      const { sandbox: _s, stagedAt: _t, ...cleanPost } = staged;
      const promoted = {
        ...cleanPost,
        id: cleanPost.id.replace(/^sb_post_/, "post_"),
        status: publishNow ? "published" : "draft",
        published: publishNow,
        promotedFromSandboxAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      promoteBlogPostToLive(promoted);
      deleteSandboxBlogPost(targetId);

      return res.json({
        success: true,
        promotedPost: promoted,
        remainingStagedCount: getSandboxBlogPosts().length,
      });
    });

    // Admin discard a single sandbox blog post
    app.delete("/api/sandbox/admin/blog/:id", async (req, res) => {
      const auth = await verifyAdminAuth(req);
      if (!auth.ok) {
        return res.status(401).json({ success: false, error: auth.error || "Admin authorization required." });
      }
      const ok = deleteSandboxBlogPost(String(req.params.id || ""));
      if (!ok) {
        return res.status(404).json({ success: false, error: "Staged sandbox post not found." });
      }
      return res.json({ success: true });
    });

    // Admin reset/wipe all sandbox staging data (never touches live data)
    app.post("/api/sandbox/admin/reset", async (req, res) => {
      const auth = await verifyAdminAuth(req);
      if (!auth.ok) {
        return res.status(401).json({ success: false, error: auth.error || "Admin authorization required." });
      }
      resetSandboxData();
      return res.json({ success: true, message: "All sandbox staged drafts and test checkouts cleared." });
    });

    console.log("[Sandbox Mode] Feature staging & isolated agent dry-run routes (/api/sandbox/*) mounted.");
  }

  return {
    loadConfig,
    getSandboxBlogPosts,
    saveSandboxBlogPost,
    deleteSandboxBlogPost,
    recordSandboxCheckout,
    getSandboxCheckouts,
    resetSandboxData,
    isAntigravitySandboxForced,
    registerRoutes,
  };
}

export type SandboxManager = ReturnType<typeof createSandboxManager>;
