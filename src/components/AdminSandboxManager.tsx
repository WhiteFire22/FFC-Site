import React, { useState, useEffect, useCallback } from 'react';
import {
  FlaskConical,
  ShieldCheck,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Plus,
  Trash2,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  FileText,
  ShoppingCart,
  Sliders,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { useSandbox, FeatureFlagStage } from '../context/SandboxContext';
import { cn } from '../lib/utils';

interface FeatureFlagItem {
  id: string;
  name: string;
  description: string;
  stage: FeatureFlagStage;
  category: 'storefront' | 'agent' | 'checkout' | 'content';
  updatedAt: string;
  builtIn?: boolean;
}

interface SandboxSettings {
  forceAntigravitySandbox: boolean;
  blockExternalWebhooks: boolean;
  updatedAt: string;
}

interface SandboxCheckoutRecord {
  sessionId: string;
  createdAt: string;
  items: Array<{ id: string; name: string; variantName?: string; quantity: number; unitPrice: number }>;
  subtotal: number;
  shippingEstimate: number;
  taxEstimate: number;
  total: number;
  couponCode?: string | null;
  tokenLabel?: string;
}

export default function AdminSandboxManager() {
  const { sandboxPreviewEnabled, setSandboxPreviewEnabled, refreshFlags } = useSandbox();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [settings, setSettings] = useState<SandboxSettings>({
    forceAntigravitySandbox: false,
    blockExternalWebhooks: true,
    updatedAt: '',
  });
  const [flags, setFlags] = useState<FeatureFlagItem[]>([]);
  const [stagedBlogPosts, setStagedBlogPosts] = useState<any[]>([]);
  const [stagedCheckouts, setStagedCheckouts] = useState<SandboxCheckoutRecord[]>([]);

  // New custom flag form
  const [newFlagName, setNewFlagName] = useState('');
  const [newFlagDesc, setNewFlagDesc] = useState('');
  const [newFlagCategory, setNewFlagCategory] = useState<'storefront' | 'agent' | 'checkout' | 'content'>('storefront');
  const [savingFlag, setSavingFlag] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const getAdminHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error('Sign in with your admin account to access Sandbox Mode.');
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    };
  }, []);

  const fetchState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/sandbox/admin/state', { headers });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setSettings(json.settings);
      setFlags(json.flags || []);
      setStagedBlogPosts(json.stagedBlogPosts || []);
      setStagedCheckouts(json.stagedCheckouts || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Sandbox Mode state.');
    } finally {
      setLoading(false);
    }
  }, [getAdminHeaders]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleToggleSetting = async (key: 'forceAntigravitySandbox' | 'blockExternalWebhooks', nextVal: boolean) => {
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/sandbox/admin/settings', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ [key]: nextVal }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setSettings(json.settings);
      showTempNotice('Sandbox safety settings updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to update settings.');
    }
  };

  const handleStageChange = async (flag: FeatureFlagItem, stage: FeatureFlagStage) => {
    setBusyId(flag.id);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/sandbox/admin/flags', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: flag.id,
          name: flag.name,
          description: flag.description,
          category: flag.category,
          stage,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setFlags(json.flags);
      await refreshFlags();
      showTempNotice(`"${flag.name}" set to ${stage.toUpperCase()}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update flag stage.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFlagName.trim()) return;
    setSavingFlag(true);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/sandbox/admin/flags', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: newFlagName.trim(),
          description: newFlagDesc.trim() || 'Staged feature hidden from public shoppers until promoted to Live.',
          category: newFlagCategory,
          stage: 'sandbox',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setFlags(json.flags);
      setNewFlagName('');
      setNewFlagDesc('');
      await refreshFlags();
      showTempNotice('New feature flag created in Sandbox stage.');
    } catch (err: any) {
      setError(err?.message || 'Failed to create feature flag.');
    } finally {
      setSavingFlag(false);
    }
  };

  const handleDeleteFlag = async (flagId: string) => {
    setBusyId(flagId);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch(`/api/sandbox/admin/flags/${encodeURIComponent(flagId)}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      setFlags(json.flags);
      await refreshFlags();
    } catch (err: any) {
      setError(err?.message || 'Failed to remove feature flag.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePromotePost = async (postId: string, publishNow: boolean) => {
    setBusyId(postId);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch(`/api/sandbox/admin/blog/${encodeURIComponent(postId)}/promote`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ publish: publishNow }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      await fetchState();
      showTempNotice(
        publishNow
          ? 'Staged article promoted and published to your live blog.'
          : 'Staged article promoted to your live blog as a Draft.'
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to promote staged post.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDiscardPost = async (postId: string) => {
    setBusyId(postId);
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch(`/api/sandbox/admin/blog/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
        headers,
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      await fetchState();
    } catch (err: any) {
      setError(err?.message || 'Failed to discard staged post.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetSandbox = async () => {
    setBusyId('reset_all');
    setError(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/sandbox/admin/reset', {
        method: 'POST',
        headers,
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `HTTP ${res.status}`);
      await fetchState();
      showTempNotice('Sandbox staging queue and simulated checkouts cleared.');
    } catch (err: any) {
      setError(err?.message || 'Failed to reset sandbox data.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-stone-900 via-amber-950/90 to-stone-900 text-white p-6 md:p-8 rounded-[32px] border border-amber-700/40 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-600/30 shrink-0">
              <FlaskConical size={24} />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl font-heading font-black tracking-tight">
                Sandbox Mode & Feature Staging
              </h2>
              <p className="text-xs md:text-sm text-amber-100/80 mt-1 max-w-2xl leading-relaxed">
                Test new features and external Google Antigravity agent writes in isolation before anything reaches live shoppers, live blog posts, or real checkout sessions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSandboxPreviewEnabled(!sandboxPreviewEnabled)}
              className={cn(
                'px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-md',
                sandboxPreviewEnabled
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
              )}
            >
              {sandboxPreviewEnabled ? <Eye size={15} /> : <EyeOff size={15} />}
              {sandboxPreviewEnabled ? 'Sandbox Preview: ON' : 'Enter Sandbox Preview'}
            </button>
            <button
              type="button"
              onClick={fetchState}
              disabled={loading}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 cursor-pointer"
              title="Refresh sandbox state"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Safety Controls Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                {settings.forceAntigravitySandbox ? (
                  <Lock size={14} className="text-amber-400" />
                ) : (
                  <Unlock size={14} className="text-stone-400" />
                )}
                <span>Force All Antigravity Agent Calls to Sandbox</span>
              </div>
              <p className="text-[11px] text-stone-300">
                Global kill-switch: routes every bridge write and checkout into Sandbox even if a Live token is used.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleToggleSetting('forceAntigravitySandbox', !settings.forceAntigravitySandbox)
              }
              className={cn(
                'px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider shrink-0 transition-colors cursor-pointer',
                settings.forceAntigravitySandbox
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-white/15 text-stone-200 hover:bg-white/25'
              )}
            >
              {settings.forceAntigravitySandbox ? 'Locked' : 'Unlocked'}
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span>Suppress Webhooks & Notifications in Sandbox</span>
              </div>
              <p className="text-[11px] text-stone-300">
                Prevents Discord pings, IndexNow crawler alerts, and customer emails during sandbox test runs.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleToggleSetting('blockExternalWebhooks', !settings.blockExternalWebhooks)
              }
              className={cn(
                'px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider shrink-0 transition-colors cursor-pointer',
                settings.blockExternalWebhooks
                  ? 'bg-emerald-500 text-stone-950'
                  : 'bg-white/15 text-stone-200 hover:bg-white/25'
              )}
            >
              {settings.blockExternalWebhooks ? 'Protected' : 'Allow'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Feature Flags & Staged Rollout Controls */}
      <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-gray-100 dark:border-stone-750 shadow-xs space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
              <Sliders size={17} className="text-amber-600 dark:text-amber-400" />
              Feature Staging Flags (Off → Sandbox → Live)
            </h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 mt-0.5">
              Items in <strong>Sandbox</strong> are hidden from public visitors and only visible while your admin Sandbox Preview is turned ON.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {flags.map((flag) => (
            <div
              key={flag.id}
              className="p-4 rounded-2xl bg-gray-50/80 dark:bg-stone-900 border border-gray-200/80 dark:border-stone-700 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-gray-900 dark:text-stone-100">{flag.name}</span>
                  <code className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-stone-850 border border-gray-200 dark:border-stone-700 text-gray-500 dark:text-stone-400">
                    {flag.id}
                  </code>
                </div>
                <p className="text-xs text-gray-500 dark:text-stone-400 leading-relaxed">{flag.description}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex rounded-xl bg-white dark:bg-stone-850 p-1 border border-gray-200 dark:border-stone-700">
                  {(['off', 'sandbox', 'live'] as FeatureFlagStage[]).map((stageOpt) => {
                    const active = flag.stage === stageOpt;
                    return (
                      <button
                        key={stageOpt}
                        type="button"
                        disabled={busyId === flag.id}
                        onClick={() => handleStageChange(flag, stageOpt)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer',
                          active && stageOpt === 'off' && 'bg-gray-800 text-white dark:bg-stone-700',
                          active && stageOpt === 'sandbox' && 'bg-amber-600 text-white',
                          active && stageOpt === 'live' && 'bg-emerald-600 text-white',
                          !active && 'text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100'
                        )}
                      >
                        {stageOpt}
                      </button>
                    );
                  })}
                </div>
                {!flag.builtIn && (
                  <button
                    type="button"
                    disabled={busyId === flag.id}
                    onClick={() => handleDeleteFlag(flag.id)}
                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="Delete custom flag"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add Custom Feature Flag */}
        <form
          onSubmit={handleCreateFlag}
          className="pt-4 border-t border-gray-100 dark:border-stone-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
              New Feature Flag Name
            </label>
            <input
              type="text"
              value={newFlagName}
              onChange={(e) => setNewFlagName(e.target.value)}
              placeholder="e.g. Custom Quest Builder"
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-gray-900 dark:text-stone-100"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
              Description
            </label>
            <input
              type="text"
              value={newFlagDesc}
              onChange={(e) => setNewFlagDesc(e.target.value)}
              placeholder="What this staged feature controls..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-gray-900 dark:text-stone-100"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
              Category
            </label>
            <select
              value={newFlagCategory}
              onChange={(e) => setNewFlagCategory(e.target.value as any)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-gray-900 dark:text-stone-100"
            >
              <option value="storefront">Storefront</option>
              <option value="agent">Agent</option>
              <option value="checkout">Checkout</option>
              <option value="content">Content</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={savingFlag || !newFlagName.trim()}
              className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} /> Add Flag
            </button>
          </div>
        </form>
      </div>

      {/* Isolated Sandbox Staging Queue (Agent Drafts & Simulated Checkouts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Staged Blog Posts */}
        <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-gray-100 dark:border-stone-750 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText size={17} className="text-amber-600 dark:text-amber-400" />
              <h3 className="text-sm font-heading font-black text-gray-900 dark:text-stone-100">
                Sandbox Staged Blog Drafts ({stagedBlogPosts.length})
              </h3>
            </div>
            {(stagedBlogPosts.length > 0 || stagedCheckouts.length > 0) && (
              <button
                type="button"
                onClick={handleResetSandbox}
                disabled={busyId === 'reset_all'}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                Clear All Sandbox Data
              </button>
            )}
          </div>

          {stagedBlogPosts.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-stone-400 py-8 text-center border border-dashed border-gray-200 dark:border-stone-700 rounded-2xl">
              No staged posts yet. When your Antigravity agent creates or edits a post using a Sandbox token, it lands here for your review before touching the live blog.
            </p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {stagedBlogPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-4 rounded-2xl bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-700 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-gray-900 dark:text-stone-100 block">
                        {post.title}
                      </span>
                      <span className="text-[10px] text-gray-500 dark:text-stone-400">
                        {post.category || 'Chronicles'} • Staged {post.stagedAt ? new Date(post.stagedAt).toLocaleString() : ''}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 text-[9px] font-mono font-bold rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                      SANDBOX
                    </span>
                  </div>
                  {post.excerpt && (
                    <p className="text-[11px] text-gray-600 dark:text-stone-300 line-clamp-2">
                      {post.excerpt}
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handlePromotePost(post.id, false)}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowUpRight size={12} /> Promote as Live Draft
                    </button>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handlePromotePost(post.id, true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 size={12} /> Promote & Publish
                    </button>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handleDiscardPost(post.id)}
                      className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-bold cursor-pointer ml-auto"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Simulated Sandbox Checkouts */}
        <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-gray-100 dark:border-stone-750 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <ShoppingCart size={17} className="text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-heading font-black text-gray-900 dark:text-stone-100">
              Simulated Sandbox Checkouts ({stagedCheckouts.length})
            </h3>
          </div>

          {stagedCheckouts.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-stone-400 py-8 text-center border border-dashed border-gray-200 dark:border-stone-700 rounded-2xl">
              No simulated checkouts recorded yet. Dry-run checkout sessions from your Antigravity agent appear here without creating Stripe charges or POD orders.
            </p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {stagedCheckouts.map((sess) => (
                <div
                  key={sess.sessionId}
                  className="p-4 rounded-2xl bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-700 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-[10px] font-mono text-gray-700 dark:text-stone-300">
                      {sess.sessionId}
                    </code>
                    <span className="font-mono font-black text-amber-700 dark:text-amber-400">
                      ${sess.total.toFixed(2)}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-600 dark:text-stone-300 space-y-0.5">
                    {sess.items.map((it, idx) => (
                      <div key={idx}>
                        {it.quantity}× {it.name} {it.variantName ? `(${it.variantName})` : ''} — ${it.unitPrice.toFixed(2)}
                      </div>
                    ))}
                  </div>
                  <div className="text-[10px] text-gray-400 dark:text-stone-500 flex items-center justify-between">
                    <span>{sess.tokenLabel || 'Sandbox Token'}</span>
                    <span>{new Date(sess.createdAt).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
