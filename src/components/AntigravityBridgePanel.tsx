import React, { useState, useEffect, useCallback } from 'react';
import {
  KeyRound,
  Copy,
  Check,
  Trash2,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Cpu,
  Plus,
  Activity,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Code2,
  FlaskConical,
  Lock,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { cn } from '../lib/utils';

type BridgeScope =
  | 'catalog:read'
  | 'blog:read'
  | 'blog:write'
  | 'seo:read'
  | 'checkout:create'
  | 'analytics:read';

interface BridgeTokenMeta {
  id: string;
  label: string;
  prefix: string;
  mode?: 'sandbox' | 'live';
  scopes: BridgeScope[];
  createdAt: string;
  createdBy: string;
  lastUsedAt: string | null;
  usageCount: number;
  active: boolean;
}

interface BridgeAuditLog {
  id: string;
  timestamp: string;
  transport: 'mcp' | 'rest' | 'self_test';
  mode?: 'sandbox' | 'live';
  action: string;
  tokenLabel: string;
  status: number;
  durationMs: number;
  ok: boolean;
  error?: string;
}

interface BridgeStatusData {
  bridge: {
    version: string;
    mcpProtocolVersion: string;
    hasEnvToken: boolean;
    globalSandboxLocked?: boolean;
    mcpUrl: string;
    openApiUrl: string;
    healthUrl: string;
    availableScopes: BridgeScope[];
    tools: Array<{ name: string; description: string; requiredScope: BridgeScope }>;
  };
  tokens: BridgeTokenMeta[];
  logs: BridgeAuditLog[];
}

const SCOPE_META: Record<BridgeScope, { label: string; desc: string }> = {
  'catalog:read': { label: 'Catalog Read', desc: 'Search products, variants & live prices' },
  'blog:read': { label: 'Blog Read', desc: 'List & read articles and drafts' },
  'blog:write': { label: 'Blog Write', desc: 'Create or update drafts & articles' },
  'seo:read': { label: 'SEO Read', desc: 'Inspect SEO config & discovery feeds' },
  'checkout:create': { label: 'Checkout Create', desc: 'Generate 1-click checkout sessions' },
  'analytics:read': { label: 'Overview Read', desc: 'Read non-PII store metrics & counts' },
};

export default function AntigravityBridgePanel() {
  const [baseUrl, setBaseUrl] = useState('');
  const [statusData, setStatusData] = useState<BridgeStatusData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Token creation state
  const [tokenLabel, setTokenLabel] = useState('My Google Antigravity Agent');
  const [tokenMode, setTokenMode] = useState<'sandbox' | 'live'>('sandbox');
  const [selectedScopes, setSelectedScopes] = useState<BridgeScope[]>([
    'catalog:read',
    'blog:read',
    'seo:read',
    'analytics:read',
    'checkout:create',
  ]);
  const [creating, setCreating] = useState(false);
  const [newRawToken, setNewRawToken] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Self-test state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<any | null>(null);

  // UI helpers
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [snippetTab, setSnippetTab] = useState<'mcp_ide' | 'interactions_api' | 'rest_curl'>('mcp_ide');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setBaseUrl(window.location.origin);
    }
  }, []);

  const getAdminHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      throw new Error('Sign in with your admin account to manage Antigravity Bridge tokens.');
    }
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    };
  }, []);

  const loadBridgeStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/antigravity/admin/status', { headers });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setStatusData(json);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Antigravity Bridge status.');
    } finally {
      setLoading(false);
    }
  }, [getAdminHeaders]);

  useEffect(() => {
    loadBridgeStatus();
  }, [loadBridgeStatus]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const toggleScope = (scope: BridgeScope) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedScopes.length === 0) {
      setError('Select at least one permission scope for this token.');
      return;
    }
    setCreating(true);
    setError(null);
    setNewRawToken(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/antigravity/admin/tokens', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          label: tokenLabel.trim() || 'Google Antigravity Agent',
          mode: tokenMode,
          scopes: selectedScopes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setNewRawToken(json.rawToken);
      await loadBridgeStatus();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate bridge token.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeToken = async (tokenId: string) => {
    setRevokingId(tokenId);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch(`/api/antigravity/admin/tokens/${encodeURIComponent(tokenId)}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      await loadBridgeStatus();
    } catch (err: any) {
      setError(err?.message || 'Failed to revoke bridge token.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleRunSelfTest = async () => {
    setTesting(true);
    setError(null);
    setTestResult(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/antigravity/admin/test', {
        method: 'POST',
        headers,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setTestResult(json);
      await loadBridgeStatus();
    } catch (err: any) {
      setError(err?.message || 'Bridge self-test failed.');
    } finally {
      setTesting(false);
    }
  };

  const effectiveOrigin = baseUrl || 'https://fantasyforge.pro';
  const mcpEndpoint = `${effectiveOrigin}/api/antigravity/mcp`;
  const openApiEndpoint = `${effectiveOrigin}/api/antigravity/openapi.json`;
  const healthEndpoint = `${effectiveOrigin}/api/antigravity/health`;
  const tokenPlaceholder = '<YOUR_BRIDGE_TOKEN>';

  const ideMcpSnippet = JSON.stringify(
    {
      mcpServers: {
        fantasy_forge: {
          serverUrl: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${tokenPlaceholder}`,
          },
        },
      },
    },
    null,
    2
  );

  const interactionsApiSnippet = `import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// 1. Register your Fantasy Forge bridge token once as a write-only credential
await ai.credentials.create({
  id: "fantasy-forge-bridge",
  type: "bearer_token",
  token: process.env.FANTASY_FORGE_BRIDGE_TOKEN!,
});

// 2. Connect your Antigravity agent directly to this site's Remote MCP server
const interaction = await ai.interactions.create({
  agent: "antigravity-preview-09-2026",
  input: "Inspect the Fantasy Forge catalog and draft a blog post featuring our top 3 hoodies.",
  environment: "remote",
  tools: [
    {
      type: "mcp_server",
      name: "fantasy_forge",
      url: "${mcpEndpoint}",
      credential: "fantasy-forge-bridge",
    },
  ],
}, { timeout: 300000 });`;

  const curlSnippet = `# 1. Initialize MCP session & list available tools
curl -X POST "${mcpEndpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${tokenPlaceholder}" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# 2. Query live catalog via REST Bridge
curl -H "Authorization: Bearer ${tokenPlaceholder}" \\
  "${effectiveOrigin}/api/antigravity/catalog?q=hoodie&limit=5"

# 3. Create a blog draft (add -H "X-Sandbox-Mode: true" to force dry-run with a Live token)
curl -X POST "${effectiveOrigin}/api/antigravity/blog" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${tokenPlaceholder}" \\
  -H "X-Sandbox-Mode: true" \\
  -d '{"title":"New Guild Release","content":"<p>Drafted by Antigravity.</p>","publish":false}'`;

  return (
    <div className="bg-white dark:bg-stone-850 p-6 md:p-8 rounded-3xl border border-gray-100 dark:border-stone-750 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-md shadow-amber-600/20 shrink-0">
            <Cpu size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-heading font-black text-gray-900 dark:text-stone-100">
                Google Antigravity Agent Bridge (MCP + REST)
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                MCP 2025-03-26 • OpenAPI 3.1
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
              Bridge your external Google Antigravity agent directly to live catalog data, blog drafts, SEO status, and 1-click checkout sessions using scoped Bearer tokens.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRunSelfTest}
            disabled={testing}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            {testing ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />}
            {testing ? 'Testing...' : 'Test Bridge'}
          </button>
          <button
            type="button"
            onClick={loadBridgeStatus}
            disabled={loading}
            className="p-2 rounded-xl bg-gray-100 dark:bg-stone-800 hover:bg-gray-200 dark:hover:bg-stone-700 text-gray-700 dark:text-stone-200 transition-colors cursor-pointer"
            title="Refresh bridge status"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {statusData?.bridge?.globalSandboxLocked && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2.5">
          <Lock size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Global Sandbox Lock is ON</strong> (in Admin → Sandbox). Every Antigravity write and checkout call is safely diverted to Sandbox staging, even for Live tokens.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {testResult && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
              <CheckCircle2 size={15} />
              <span>Bridge Verified Live ({testResult.durationMs}ms)</span>
            </div>
            <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
              {testResult.toolsRegistered} MCP tools • {testResult.overview?.catalog?.totalProducts ?? 0} products • {testResult.overview?.blog?.totalPosts ?? 0} posts
            </span>
          </div>
        </div>
      )}

      {/* Primary Bridge Endpoints */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            id: 'ag_mcp',
            label: 'Remote MCP Endpoint (POST)',
            url: mcpEndpoint,
            tag: 'JSON-RPC 2.0',
          },
          {
            id: 'ag_openapi',
            label: 'Antigravity OpenAPI Schema',
            url: openApiEndpoint,
            tag: 'REST Contract',
          },
          {
            id: 'ag_health',
            label: 'Bridge Health Check',
            url: healthEndpoint,
            tag: 'Public Status',
          },
        ].map((ep) => (
          <div
            key={ep.id}
            className="p-3.5 rounded-2xl bg-gray-50 dark:bg-stone-900 border border-gray-200/80 dark:border-stone-700 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-gray-800 dark:text-stone-200">{ep.label}</span>
              <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400">{ep.tag}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <code className="flex-1 text-[11px] font-mono bg-white dark:bg-stone-850 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-stone-700 text-gray-700 dark:text-stone-300 truncate select-all">
                {ep.url}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(ep.url, ep.id)}
                className="p-1.5 rounded-lg bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 hover:border-amber-500 text-gray-700 dark:text-stone-200 cursor-pointer"
                title="Copy URL"
              >
                {copiedKey === ep.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              </button>
              {ep.id !== 'ag_mcp' && (
                <a
                  href={ep.url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 rounded-lg bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 hover:border-amber-500 text-gray-700 dark:text-stone-200"
                  title="Open in new tab"
                >
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Scoped Bridge Token Generator & Active Keys */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleCreateToken}
          className="p-4 rounded-2xl bg-gray-50/80 dark:bg-stone-900 border border-gray-200/80 dark:border-stone-700 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound size={16} className="text-amber-600 dark:text-amber-400" />
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-stone-100">
              Issue Scoped Bridge Token
            </h4>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
              Agent / Token Label
            </label>
            <input
              type="text"
              value={tokenLabel}
              onChange={(e) => setTokenLabel(e.target.value)}
              placeholder="e.g. Antigravity Catalog & Blog Agent"
              maxLength={80}
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-850 text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5">
              Execution Environment
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTokenMode('sandbox')}
                className={cn(
                  'p-2.5 rounded-xl border text-left transition-colors cursor-pointer',
                  tokenMode === 'sandbox'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-600'
                    : 'bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-700'
                )}
              >
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-800 dark:text-amber-300">
                  <FlaskConical size={13} />
                  <span>Sandbox (Dry-Run)</span>
                </div>
                <p className="text-[10px] text-gray-500 dark:text-stone-400 mt-0.5 leading-snug">
                  Safe testing. Writes go to Sandbox staging; checkouts are simulated.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setTokenMode('live')}
                className={cn(
                  'p-2.5 rounded-xl border text-left transition-colors cursor-pointer',
                  tokenMode === 'live'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-600'
                    : 'bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-700'
                )}
              >
                <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300">
                  <ShieldCheck size={13} />
                  <span>Live Production</span>
                </div>
                <p className="text-[10px] text-gray-500 dark:text-stone-400 mt-0.5 leading-snug">
                  Writes directly to live blog &amp; checkout (unless Global Lock is on).
                </p>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5">
              Allowed Permissions (Least-Privilege Scopes)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(SCOPE_META) as BridgeScope[]).map((scope) => {
                const checked = selectedScopes.includes(scope);
                return (
                  <label
                    key={scope}
                    className={cn(
                      'flex items-start gap-2 p-2 rounded-xl border text-xs cursor-pointer transition-colors',
                      checked
                        ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                        : 'bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-700'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleScope(scope)}
                      className="mt-0.5 cursor-pointer"
                    />
                    <div className="leading-tight">
                      <span className="font-bold text-gray-900 dark:text-stone-100 block">
                        {SCOPE_META[scope].label}
                      </span>
                      <span className="text-[10px] text-gray-500 dark:text-stone-400">
                        {SCOPE_META[scope].desc}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 rounded-xl bg-gray-900 dark:bg-amber-600 hover:bg-gray-800 dark:hover:bg-amber-500 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            {creating ? <RefreshCw size={14} className="animate-spin" /> : <Plus size={14} />}
            {creating ? 'Generating Token...' : 'Generate Bridge Token'}
          </button>

          {newRawToken && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-amber-900 dark:text-amber-300">
                  Copy Now — Shown Only Once
                </span>
                <button
                  type="button"
                  onClick={() => setNewRawToken(null)}
                  className="text-[10px] font-bold text-amber-800 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono bg-white dark:bg-stone-900 px-2.5 py-2 rounded-lg border border-amber-200 dark:border-amber-800 text-gray-900 dark:text-amber-200 break-all select-all">
                  {newRawToken}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(newRawToken, 'new_bridge_token')}
                  className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  {copiedKey === 'new_bridge_token' ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <p className="text-[10px] text-amber-800 dark:text-amber-300/90">
                Only a salted SHA-256 hash is stored on the server. Add this token to your Antigravity agent credentials or MCP header.
              </p>
            </div>
          )}
        </form>

        {/* Active Tokens & Tools List */}
        <div className="p-4 rounded-2xl bg-gray-50/80 dark:bg-stone-900 border border-gray-200/80 dark:border-stone-700 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400" />
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-stone-100">
                  Active Bridge Credentials
                </h4>
              </div>
              {statusData?.bridge?.hasEnvToken && (
                <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                  ENV secret active
                </span>
              )}
            </div>

            {statusData && statusData.tokens.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {statusData.tokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="p-3 rounded-xl bg-white dark:bg-stone-850 border border-gray-200 dark:border-stone-700 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-gray-900 dark:text-stone-100 truncate">
                          {tok.label}
                        </span>
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider',
                            (tok.mode || 'live') === 'sandbox'
                              ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                          )}
                        >
                          {(tok.mode || 'live') === 'sandbox' ? 'SANDBOX' : 'LIVE'}
                        </span>
                        <code className="text-[10px] font-mono text-gray-500 dark:text-stone-400">
                          {tok.prefix}
                        </code>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {tok.scopes.map((sc) => (
                          <span
                            key={sc}
                            className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-gray-100 dark:bg-stone-800 text-gray-700 dark:text-stone-300"
                          >
                            {sc}
                          </span>
                        ))}
                      </div>
                      <p className="text-[10px] text-gray-400 dark:text-stone-500">
                        {tok.usageCount} calls • {tok.lastUsedAt ? `Last used ${new Date(tok.lastUsedAt).toLocaleString()}` : 'Not used yet'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeToken(tok.id)}
                      disabled={revokingId === tok.id}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                      title="Revoke token immediately"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500 dark:text-stone-400 py-4 text-center border border-dashed border-gray-200 dark:border-stone-700 rounded-xl">
                No scoped bridge tokens issued yet. Generate one on the left (or set <code className="font-mono">ANTIGRAVITY_BRIDGE_TOKEN</code> in Secrets).
              </p>
            )}
          </div>

          {/* Exposed MCP Tools Summary */}
          {statusData?.bridge?.tools && (
            <div className="pt-3 border-t border-gray-200 dark:border-stone-700 space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 block">
                Registered MCP Tools ({statusData.bridge.tools.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {statusData.bridge.tools.map((tool) => (
                  <span
                    key={tool.name}
                    title={`${tool.description} (scope: ${tool.requiredScope})`}
                    className="px-2 py-0.5 rounded-md bg-white dark:bg-stone-850 border border-gray-200 dark:border-stone-700 text-[10px] font-mono text-gray-700 dark:text-stone-300"
                  >
                    {tool.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Connection Snippets */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Code2 size={16} className="text-amber-600 dark:text-amber-400" />
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-stone-100">
              Antigravity Connection Snippets
            </h4>
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { id: 'mcp_ide', label: 'Antigravity MCP Config' },
              { id: 'interactions_api', label: 'Interactions API (SDK)' },
              { id: 'rest_curl', label: 'REST / cURL' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSnippetTab(tab.id as any)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                  snippetTab === tab.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-gray-100 dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative rounded-2xl bg-stone-950 text-stone-100 border border-stone-800 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 bg-stone-900 border-b border-stone-800">
            <span className="text-[10px] font-mono text-stone-400 flex items-center gap-1.5">
              <Terminal size={12} className="text-amber-400" />
              {snippetTab === 'mcp_ide'
                ? 'mcp_config.json (Remote HTTP MCP)'
                : snippetTab === 'interactions_api'
                ? 'antigravity-agent.ts (@google/genai)'
                : 'bridge-test.sh'}
            </span>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  snippetTab === 'mcp_ide'
                    ? ideMcpSnippet
                    : snippetTab === 'interactions_api'
                    ? interactionsApiSnippet
                    : curlSnippet,
                  `snippet_${snippetTab}`
                )
              }
              className="px-2.5 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              {copiedKey === `snippet_${snippetTab}` ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
              {copiedKey === `snippet_${snippetTab}` ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="p-4 text-[11px] font-mono leading-relaxed overflow-x-auto text-amber-100/95">
            {snippetTab === 'mcp_ide'
              ? ideMcpSnippet
              : snippetTab === 'interactions_api'
              ? interactionsApiSnippet
              : curlSnippet}
          </pre>
        </div>
      </div>

      {/* Live Bridge Activity Log */}
      {statusData && statusData.logs.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <Activity size={15} className="text-amber-600 dark:text-amber-400" />
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-stone-100">
              Recent Bridge Traffic
            </h4>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-stone-700">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-gray-50 dark:bg-stone-900 text-gray-500 dark:text-stone-400 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Mode</th>
                  <th className="px-3 py-2">Transport</th>
                  <th className="px-3 py-2">Action / Tool</th>
                  <th className="px-3 py-2">Token</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-stone-800">
                {statusData.logs.slice(0, 10).map((log) => (
                  <tr key={log.id} className="bg-white dark:bg-stone-850">
                    <td className="px-3 py-2 font-mono text-gray-500 dark:text-stone-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[9px] font-black uppercase',
                          log.mode === 'sandbox'
                            ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        )}
                      >
                        {log.mode === 'sandbox' ? 'SANDBOX' : 'LIVE'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono uppercase text-[10px] text-amber-700 dark:text-amber-400">
                      {log.transport}
                    </td>
                    <td className="px-3 py-2 font-mono text-gray-800 dark:text-stone-200">
                      {log.action}
                    </td>
                    <td className="px-3 py-2 text-gray-600 dark:text-stone-300">
                      {log.tokenLabel}
                    </td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                      <span className={log.ok ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-600 dark:text-rose-400 font-bold'}>
                        {log.status} ({log.durationMs}ms)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
