import React, { useState, useEffect, useCallback } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Send,
  Save,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Globe
} from 'lucide-react';
import {
  db,
  getAuthHeaders,
  handleFirestoreError,
  OperationType,
  sanitizeFirestorePayload
} from '../lib/firebase';
import { AiSeoConfig, SocialLinksConfig } from '../utils/seoUtils';

interface DiagnosticCheckItem {
  id: string;
  label: string;
  endpoint: string;
  engines: string;
  statusCode: number;
  state: 'pass' | 'warn' | 'fail';
  summary: string;
}

const SOCIAL_FIELDS: Array<{
  key: keyof SocialLinksConfig;
  label: string;
  placeholder: string;
}> = [
  { key: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/fantasyforgecreations' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://www.tiktok.com/@fantasyforgecreations' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/fantasyforgecreations' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://www.youtube.com/@fantasyforgecreations' },
  { key: 'twitter', label: 'X (Twitter)', placeholder: 'https://x.com/fantasyforgepro' },
  { key: 'pinterest', label: 'Pinterest', placeholder: 'https://www.pinterest.com/fantasyforgecreations' },
  { key: 'discord', label: 'Discord Community', placeholder: 'https://discord.gg/your-invite' }
];

function extractBingCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  return (match ? match[1] : trimmed).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function MultiEngineSeoHub() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<AiSeoConfig | null>(null);
  const [bingCode, setBingCode] = useState('');
  const [autoPing, setAutoPing] = useState(true);
  const [socialLinks, setSocialLinks] = useState<SocialLinksConfig>({});
  const [socialErrors, setSocialErrors] = useState<Record<string, string>>({});

  const [copiedKey, setCopiedKey] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [rotatingKey, setRotatingKey] = useState(false);

  const [savingSettings, setSavingSettings] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [customUrlsInput, setCustomUrlsInput] = useState('');
  const [showCustomUrls, setShowCustomUrls] = useState(false);
  const [submittingIndexNow, setSubmittingIndexNow] = useState(false);
  const [indexNowNotice, setIndexNowNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [diagnostics, setDiagnostics] = useState<DiagnosticCheckItem[]>([]);
  const [diagnosticsCheckedAt, setDiagnosticsCheckedAt] = useState<string | null>(null);
  const [runningDiagnostics, setRunningDiagnostics] = useState(false);
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);

  const persistConfigToFirestore = useCallback(async (nextCfg: AiSeoConfig) => {
    try {
      const ref = doc(db, 'site_settings', 'ai_seo_config');
      await setDoc(ref, sanitizeFirestorePayload(nextCfg), { merge: true });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'site_settings/ai_seo_config');
      } catch {
        // Error already logged with structured context; keep UI responsive if server cache succeeded
      }
    }
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/seo/config?refresh=true', { headers });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = await resp.json();
      if (data?.success && data.config) {
        const loaded: AiSeoConfig = data.config;
        setConfig(loaded);
        setBingCode(loaded.bingVerificationCode || '');
        setAutoPing(loaded.autoPingIndexNow !== false);
        setSocialLinks(loaded.socialLinks || {});

        // Ensure auto-generated key is mirrored to Firestore once when admin visits
        try {
          const snap = await getDoc(doc(db, 'site_settings', 'ai_seo_config'));
          if (!snap.exists() || !snap.data()?.indexNowKey) {
            await persistConfigToFirestore(loaded);
          }
        } catch {
          // Non-fatal; server store already holds active key
        }
      }
    } catch (err: any) {
      setSaveNotice({
        type: 'error',
        text: `Unable to load multi-engine SEO settings (${err?.message || 'network error'}).`
      });
    } finally {
      setLoading(false);
    }
  }, [persistConfigToFirestore]);

  const runLiveDiagnostics = useCallback(async () => {
    setRunningDiagnostics(true);
    setDiagnosticsError(null);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/seo/diagnostics', { headers });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || `HTTP ${resp.status}`);
      }
      setDiagnostics(Array.isArray(data.checks) ? data.checks : []);
      setDiagnosticsCheckedAt(data.checkedAt || new Date().toISOString());
    } catch (err: any) {
      setDiagnosticsError(err?.message || 'Failed to run live endpoint checks.');
    } finally {
      setRunningDiagnostics(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
    runLiveDiagnostics();
  }, [loadConfig, runLiveDiagnostics]);

  const handleCopyKey = () => {
    if (!config?.indexNowKey) return;
    navigator.clipboard.writeText(config.indexNowKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  const handleRotateKey = async () => {
    setRotatingKey(true);
    setSaveNotice(null);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/seo/indexnow/rotate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers }
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || `HTTP ${resp.status}`);
      }
      setConfig(data.config);
      await persistConfigToFirestore(data.config);
      setConfirmRotate(false);
      setSaveNotice({
        type: 'success',
        text: 'Rotated IndexNow key and updated root verification endpoint.'
      });
      runLiveDiagnostics();
    } catch (err: any) {
      setSaveNotice({
        type: 'error',
        text: err?.message || 'Could not rotate IndexNow key.'
      });
    } finally {
      setRotatingKey(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveNotice(null);

    const nextErrors: Record<string, string> = {};
    const cleanedSocial: SocialLinksConfig = {};
    for (const field of SOCIAL_FIELDS) {
      const val = (socialLinks[field.key] || '').trim();
      if (val && !isValidHttpUrl(val)) {
        nextErrors[field.key] = 'Enter a full URL starting with https://';
      } else if (val) {
        cleanedSocial[field.key] = val;
      }
    }

    setSocialErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setSaveNotice({
        type: 'error',
        text: 'Fix invalid social profile URLs before saving.'
      });
      return;
    }

    const normalizedBingCode = extractBingCode(bingCode);
    setBingCode(normalizedBingCode);
    setSavingSettings(true);

    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/seo/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          bingVerificationCode: normalizedBingCode,
          socialLinks: cleanedSocial,
          autoPingIndexNow: autoPing,
          indexNowKey: config?.indexNowKey
        })
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.error || `HTTP ${resp.status}`);
      }
      setConfig(data.config);
      setSocialLinks(data.config.socialLinks || {});
      await persistConfigToFirestore(data.config);
      setSaveNotice({
        type: 'success',
        text: 'Saved Bing verification, IndexNow preferences, and Organization sameAs social links.'
      });
      runLiveDiagnostics();
    } catch (err: any) {
      setSaveNotice({
        type: 'error',
        text: err?.message || 'Failed to save SEO settings.'
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleIndexNowSubmit = async (mode: 'sitemap' | 'custom') => {
    setIndexNowNotice(null);
    let customUrls: string[] = [];

    if (mode === 'custom') {
      customUrls = customUrlsInput
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (customUrls.length === 0) {
        setIndexNowNotice({
          type: 'error',
          text: 'Enter at least one https://fantasyforge.pro/ URL to submit.'
        });
        return;
      }
      const invalid = customUrls.find((u) => !u.startsWith('https://fantasyforge.pro/'));
      if (invalid) {
        setIndexNowNotice({
          type: 'error',
          text: `All submitted URLs must belong to https://fantasyforge.pro/ (invalid: ${invalid}).`
        });
        return;
      }
    }

    setSubmittingIndexNow(true);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/seo/indexnow/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(mode === 'sitemap' ? { mode: 'sitemap' } : { mode: 'custom', urls: customUrls })
      });
      const data = await resp.json();
      if (data?.config) {
        setConfig(data.config);
        await persistConfigToFirestore(data.config);
      }
      if (data?.success) {
        setIndexNowNotice({
          type: 'success',
          text: data.message || 'Submitted URLs to IndexNow.'
        });
        if (mode === 'custom') {
          setCustomUrlsInput('');
        }
      } else {
        setIndexNowNotice({
          type: 'error',
          text: data?.message || data?.error || `IndexNow returned HTTP ${resp.status}.`
        });
      }
    } catch (err: any) {
      setIndexNowNotice({
        type: 'error',
        text: err?.message || 'IndexNow submission request failed.'
      });
    } finally {
      setSubmittingIndexNow(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 p-6 animate-pulse space-y-4"
          >
            <div className="h-5 w-56 rounded bg-stone-200 dark:bg-stone-800" />
            <div className="h-10 w-full rounded bg-stone-100 dark:bg-stone-900" />
            <div className="h-10 w-2/3 rounded bg-stone-100 dark:bg-stone-900" />
          </div>
        ))}
      </div>
    );
  }

  const keyVerifyPath = config?.indexNowKey ? `/${config.indexNowKey}.txt` : '';
  const history = config?.indexNowHistory || [];
  const configuredSocialCount = Object.values(socialLinks).filter((v) => v && v.trim().length > 0).length;

  return (
    <div className="space-y-6 text-left">
      {/* Section 1: Bing Webmaster & IndexNow Instant Indexing */}
      <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 overflow-hidden">
        <div className="px-6 py-5 border-b border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Bing &amp; Copilot IndexNow Instant Indexing
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-0.5">
              Push new and updated URLs directly to Microsoft Bing, Copilot, Yandex, Naver, and Seznam in real time.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleIndexNowSubmit('sitemap')}
              disabled={submittingIndexNow}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white transition-colors whitespace-nowrap"
            >
              {submittingIndexNow ? <RefreshCw size={15} className="animate-spin" /> : <Send size={15} />}
              Submit Sitemap to IndexNow
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {indexNowNotice && (
            <div
              className={`flex items-start gap-2.5 px-4 py-3 rounded-lg border text-sm ${
                indexNowNotice.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
              }`}
            >
              {indexNowNotice.type === 'success' ? (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              ) : (
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
              )}
              <span>{indexNowNotice.text}</span>
            </div>
          )}

          {/* Active Auto-Generated IndexNow Key */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-7">
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">
                Active IndexNow Key (Auto-Generated)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={config?.indexNowKey || ''}
                  className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono text-sm tabular-nums select-all"
                />
                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 text-sm font-medium whitespace-nowrap"
                >
                  {copiedKey ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  {copiedKey ? 'Copied' : 'Copy Key'}
                </button>
              </div>
              {keyVerifyPath && (
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1.5 font-mono">
                  Verification endpoint:{' '}
                  <a
                    href={keyVerifyPath}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                  >
                    https://fantasyforge.pro{keyVerifyPath}
                    <ExternalLink size={11} />
                  </a>
                </p>
              )}
            </div>

            <div className="lg:col-span-5 flex flex-wrap items-center justify-start lg:justify-end gap-2">
              {!confirmRotate ? (
                <button
                  type="button"
                  onClick={() => setConfirmRotate(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-sm font-medium"
                >
                  <RotateCcw size={14} />
                  Rotate Key
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">Generate new key?</span>
                  <button
                    type="button"
                    onClick={handleRotateKey}
                    disabled={rotatingKey}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {rotatingKey ? 'Rotating...' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRotate(false)}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowCustomUrls((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-sm font-medium"
              >
                {showCustomUrls ? 'Hide Custom URLs' : 'Submit Custom URLs'}
              </button>
            </div>
          </div>

          {/* Optional Custom URL Batch Submission */}
          {showCustomUrls && (
            <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Priority URLs to Submit (One Canonical URL Per Line)
              </label>
              <textarea
                rows={4}
                value={customUrlsInput}
                onChange={(e) => setCustomUrlsInput(e.target.value)}
                placeholder={'https://fantasyforge.pro/\nhttps://fantasyforge.pro/catalog\nhttps://fantasyforge.pro/products/your-product-slug'}
                className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleIndexNowSubmit('custom')}
                  disabled={submittingIndexNow}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:opacity-90 disabled:opacity-50 text-sm font-semibold"
                >
                  <Send size={14} />
                  Submit Listed URLs
                </button>
              </div>
            </div>
          )}

          {/* IndexNow Submission History Table */}
          <div className="pt-4 border-t border-stone-200 dark:border-stone-800">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3">
              Recent IndexNow Submissions
            </h4>
            {history.length === 0 ? (
              <div className="py-8 px-4 rounded-lg border border-dashed border-stone-200 dark:border-stone-800 text-center">
                <p className="text-sm text-stone-600 dark:text-stone-400 mb-3">
                  No IndexNow pings have been sent yet. Submit your sitemap to notify Bing and Microsoft Copilot immediately.
                </p>
                <button
                  type="button"
                  onClick={() => handleIndexNowSubmit('sitemap')}
                  disabled={submittingIndexNow}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
                >
                  <Send size={14} />
                  Send First Sitemap Ping
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-lg">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-stone-50 dark:bg-stone-900/80 border-b border-stone-200 dark:border-stone-800 text-xs uppercase tracking-wider text-stone-500 dark:text-stone-400">
                      <th className="py-2.5 px-3 text-left font-semibold">Timestamp</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Trigger</th>
                      <th className="py-2.5 px-3 text-right font-semibold">URLs</th>
                      <th className="py-2.5 px-3 text-right font-semibold">HTTP</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                    {history.slice(0, 10).map((row, idx) => (
                      <tr key={`${row.timestamp}_${idx}`} className="hover:bg-stone-50/70 dark:hover:bg-stone-900/40">
                        <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-stone-600 dark:text-stone-400 whitespace-nowrap">
                          {new Date(row.timestamp).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-medium capitalize text-stone-700 dark:text-stone-300">
                          {row.trigger}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-stone-900 dark:text-stone-100">
                          {row.urlCount}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono text-xs tabular-nums font-semibold ${
                            row.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {row.statusCode || 'ERR'}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-stone-600 dark:text-stone-300 max-w-md truncate" title={row.message}>
                          {row.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Bing Webmaster Verification & Brand Authority (Organization sameAs) */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Bing Ownership &amp; Brand Authority Links (Schema.org sameAs)
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-0.5">
              Connect Bing Webmaster Tools and publish official social links into your Organization Knowledge Graph ({configuredSocialCount} linked).
            </p>
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {savingSettings ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
            Save Settings
          </button>
        </div>

        <div className="p-6 space-y-6">
          {saveNotice && (
            <div
              className={`flex items-start gap-2.5 px-4 py-3 rounded-lg border text-sm ${
                saveNotice.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
              }`}
            >
              {saveNotice.type === 'success' ? (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              ) : (
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
              )}
              <span>{saveNotice.text}</span>
            </div>
          )}

          {/* Bing Webmaster Tools Meta Tag & Auto-Ping Toggle */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-6 border-b border-stone-200 dark:border-stone-800">
            <div className="lg:col-span-7">
              <label
                htmlFor="bing-verification-code"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5"
              >
                Bing Webmaster Tools Verification Code (msvalidate.01)
              </label>
              <input
                id="bing-verification-code"
                type="text"
                value={bingCode}
                onChange={(e) => setBingCode(e.target.value)}
                placeholder='Paste token or full <meta name="msvalidate.01" content="..." /> tag'
                className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1.5">
                Optional. When set, the server automatically injects{' '}
                <code className="font-mono text-stone-700 dark:text-stone-300">&lt;meta name="msvalidate.01"&gt;</code> into every page header.
              </p>
            </div>

            <div className="lg:col-span-5 flex items-center">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoPing}
                  onChange={(e) => setAutoPing(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-stone-300 dark:border-stone-700 text-amber-600 focus:ring-amber-500"
                />
                <span>
                  <span className="block text-sm font-medium text-stone-900 dark:text-stone-100">
                    Auto-ping IndexNow on blog publishes
                  </span>
                  <span className="block text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Automatically notifies Bing and Copilot in the background whenever a published article is saved.
                  </span>
                </span>
              </label>
            </div>
          </div>

          {/* Official Social Profile Links */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3">
              Official Social &amp; Community Profiles (Published in Organization sameAs &amp; llms.txt)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SOCIAL_FIELDS.map((field) => {
                const value = socialLinks[field.key] || '';
                const err = socialErrors[field.key];
                return (
                  <div key={field.key}>
                    <label
                      htmlFor={`social-${field.key}`}
                      className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                    >
                      {field.label}
                    </label>
                    <input
                      id={`social-${field.key}`}
                      type="url"
                      value={value}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setSocialLinks((prev) => ({ ...prev, [field.key]: nextVal }));
                        if (err && isValidHttpUrl(nextVal)) {
                          setSocialErrors((prev) => {
                            const copy = { ...prev };
                            delete copy[field.key];
                            return copy;
                          });
                        }
                      }}
                      placeholder={field.placeholder}
                      className={`w-full px-3 py-2 rounded-lg border text-sm bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                        err
                          ? 'border-red-400 dark:border-red-700'
                          : 'border-stone-200 dark:border-stone-800'
                      }`}
                    />
                    {err && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{err}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </form>

      {/* Section 3: Live Multi-Engine Endpoint Diagnostics */}
      <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 overflow-hidden">
        <div className="px-6 py-5 border-b border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
              Live Multi-Engine Crawl &amp; Endpoint Diagnostics
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 mt-0.5">
              Verifies live HTTP responses, non-JS SSR HTML, IndexNow verification, and Schema.org output directly against your server.
              {diagnosticsCheckedAt && (
                <span className="ml-2 font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
                  Last run: {new Date(diagnosticsCheckedAt).toLocaleTimeString()}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={runLiveDiagnostics}
            disabled={runningDiagnostics}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw size={14} className={runningDiagnostics ? 'animate-spin' : ''} />
            Run Live Checks
          </button>
        </div>

        <div className="p-6">
          {diagnosticsError && (
            <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 text-sm">
              <AlertCircle size={16} className="shrink-0" />
              <span>{diagnosticsError}</span>
            </div>
          )}

          {runningDiagnostics && diagnostics.length === 0 ? (
            <div className="space-y-2 animate-pulse">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-10 rounded bg-stone-100 dark:bg-stone-900" />
              ))}
            </div>
          ) : diagnostics.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-stone-200 dark:border-stone-800 rounded-lg">
              <Globe size={20} className="mx-auto text-stone-400 mb-2" />
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Click Run Live Checks to verify crawler access across Google, ChatGPT, Claude, Gemini, Bing, and Copilot.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-lg">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-stone-50 dark:bg-stone-900/80 border-b border-stone-200 dark:border-stone-800 text-xs uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    <th className="py-2.5 px-3 text-left font-semibold">Check</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Endpoint</th>
                    <th className="py-2.5 px-3 text-right font-semibold">HTTP</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Status</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Live Finding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                  {diagnostics.map((item) => (
                    <tr key={item.id} className="hover:bg-stone-50/70 dark:hover:bg-stone-900/40">
                      <td className="py-2.5 px-3 align-top">
                        <div className="font-medium text-stone-900 dark:text-stone-100">{item.label}</div>
                        <div className="text-xs text-stone-500 dark:text-stone-400">{item.engines}</div>
                      </td>
                      <td className="py-2.5 px-3 align-top font-mono text-xs text-stone-700 dark:text-stone-300 whitespace-nowrap">
                        {item.endpoint.startsWith('/') ? (
                          <a
                            href={item.endpoint}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline inline-flex items-center gap-1 text-amber-700 dark:text-amber-400"
                          >
                            {item.endpoint}
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          item.endpoint
                        )}
                      </td>
                      <td className="py-2.5 px-3 align-top text-right font-mono text-xs tabular-nums text-stone-800 dark:text-stone-200">
                        {item.statusCode || '—'}
                      </td>
                      <td className="py-2.5 px-3 align-top whitespace-nowrap">
                        {item.state === 'pass' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={14} />
                            Verified
                          </span>
                        ) : item.state === 'warn' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                            <AlertTriangle size={14} />
                            Advisory
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
                            <AlertCircle size={14} />
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 align-top text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                        {item.summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
