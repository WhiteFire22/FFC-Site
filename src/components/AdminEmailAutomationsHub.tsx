import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  Plus,
  Trash2,
  Send,
  RefreshCw,
  Clock,
  Tag,
  CheckCircle2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Monitor,
  Smartphone,
  Mail,
  Users,
  Bell,
  KeyRound,
  Save,
  X,
  Ban,
  Check,
  Database,
  SlidersHorizontal,
  Calendar,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { sanitizeEmailHtml } from '../lib/sanitize';
import { cn } from '../lib/utils';
import {
  AutomationJob,
  AutomationJobStatus,
  DelayUnit,
  EmailFlow,
  EmailFlowStep,
  KlaviyoConfigSummary,
  KlaviyoSyncEventToggles,
  KlaviyoSyncLog,
  PERSONALIZATION_VARIABLES,
  StockAlertSubscription,
  TRIGGER_LABELS,
  evaluateRunDateRange,
  formatDelayLabel,
  formatRunDateRangeLabel,
  renderAutomationPreviewHtml,
} from '../lib/emailAutomations';

type HubSubTab = 'flows' | 'queue' | 'stock_alerts' | 'klaviyo';

async function getAdminHeaders(): Promise<HeadersInit> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function AdminEmailAutomationsHub() {
  const [subTab, setSubTab] = useState<HubSubTab>('flows');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Flows State
  const [flows, setFlows] = useState<EmailFlow[]>([]);
  const [loadingFlows, setLoadingFlows] = useState(true);
  const [selectedFlowId, setSelectedFlowId] = useState<string>('');
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [savingFlow, setSavingFlow] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [showLivePreview, setShowLivePreview] = useState(true);

  // Test Step Modal State
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testEmail, setTestEmail] = useState(auth.currentUser?.email || 'sithknight2@gmail.com');
  const [mintLiveTestCoupon, setMintLiveTestCoupon] = useState(false);
  const [sendingTestStep, setSendingTestStep] = useState(false);

  // Queue & Stock Alerts State
  const [jobs, setJobs] = useState<AutomationJob[]>([]);
  const [stockAlerts, setStockAlerts] = useState<StockAlertSubscription[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | AutomationJobStatus>('all');
  const [processingQueue, setProcessingQueue] = useState(false);
  const [runningWinBack, setRunningWinBack] = useState(false);
  const [notifyingProductId, setNotifyingProductId] = useState<string | null>(null);

  // Klaviyo Sync State
  const [klaviyoConfig, setKlaviyoConfig] = useState<KlaviyoConfigSummary>({
    enabled: false,
    configured: false,
    maskedPrivateKey: null,
    publicSiteId: '',
    defaultListId: '',
    revision: '2026-10-15',
    subscribeOnNewsletter: true,
    syncEvents: {
      welcome: true,
      cart: true,
      checkout: true,
      orderPlaced: true,
      orderCancelled: true,
      backInStock: true,
      winBack: true,
    },
  });
  const [klaviyoPrivateKeyInput, setKlaviyoPrivateKeyInput] = useState('');
  const [klaviyoLists, setKlaviyoLists] = useState<{ id: string; name: string }[]>([]);
  const [klaviyoLogs, setKlaviyoLogs] = useState<KlaviyoSyncLog[]>([]);
  const [loadingKlaviyo, setLoadingKlaviyo] = useState(false);
  const [savingKlaviyo, setSavingKlaviyo] = useState(false);
  const [testingKlaviyo, setTestingKlaviyo] = useState(false);
  const [backfillingKlaviyo, setBackfillingKlaviyo] = useState(false);

  const selectedFlow = useMemo(
    () => flows.find((f) => f.id === selectedFlowId) || flows[0] || null,
    [flows, selectedFlowId]
  );

  const selectedStep = useMemo(() => {
    if (!selectedFlow || !selectedFlow.steps.length) return null;
    return (
      selectedFlow.steps.find((s) => s.id === selectedStepId) ||
      selectedFlow.steps[0]
    );
  }, [selectedFlow, selectedStepId]);

  const loadFlows = async () => {
    setLoadingFlows(true);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/automations/flows', { headers });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.flows)) {
        setFlows(data.flows);
        if (!selectedFlowId && data.flows[0]) {
          setSelectedFlowId(data.flows[0].id);
          setSelectedStepId(data.flows[0].steps?.[0]?.id || '');
        }
      } else {
        setBanner({ type: 'error', text: data.error || 'Failed to load automation flows.' });
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Unable to load automation flows.' });
    } finally {
      setLoadingFlows(false);
    }
  };

  const loadQueueAndAlerts = async () => {
    setLoadingQueue(true);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/automations/jobs', { headers });
      const data = await res.json();
      if (res.ok && data.success) {
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setStockAlerts(Array.isArray(data.stockAlerts) ? data.stockAlerts : []);
      }
    } catch (_) {
    } finally {
      setLoadingQueue(false);
    }
  };

  const loadKlaviyo = async () => {
    setLoadingKlaviyo(true);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/klaviyo/config', { headers });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.config) setKlaviyoConfig(data.config);
        setKlaviyoLogs(Array.isArray(data.logs) ? data.logs : []);
      }
    } catch (_) {
    } finally {
      setLoadingKlaviyo(false);
    }
  };

  useEffect(() => {
    loadFlows();
    loadQueueAndAlerts();
    loadKlaviyo();
  }, []);

  const updateSelectedFlowLocal = (updater: (flow: EmailFlow) => EmailFlow) => {
    if (!selectedFlow) return;
    setFlows((prev) => prev.map((f) => (f.id === selectedFlow.id ? updater(f) : f)));
  };

  const updateSelectedStepLocal = (patch: Partial<EmailFlowStep>) => {
    if (!selectedFlow || !selectedStep) return;
    updateSelectedFlowLocal((flow) => ({
      ...flow,
      steps: flow.steps.map((s) => (s.id === selectedStep.id ? { ...s, ...patch } : s)),
    }));
  };

  const handleToggleFlowStatus = async (flow: EmailFlow) => {
    const nextStatus = flow.status === 'active' ? 'paused' : 'active';
    setFlows((prev) => prev.map((f) => (f.id === flow.id ? { ...f, status: nextStatus } : f)));
    try {
      const headers = await getAdminHeaders();
      const res = await fetch(`/api/automations/flows/${encodeURIComponent(flow.id)}/toggle`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error('Failed to update flow status');
      setBanner({
        type: 'success',
        text: `${flow.name} is now ${nextStatus === 'active' ? 'Active' : 'Paused'}.`,
      });
    } catch (err: any) {
      setFlows((prev) => prev.map((f) => (f.id === flow.id ? { ...f, status: flow.status } : f)));
      setBanner({ type: 'error', text: err?.message || 'Could not update flow status.' });
    }
  };

  const handleSaveSelectedFlow = async () => {
    if (!selectedFlow) return;
    if (selectedFlow.startDate && selectedFlow.endDate && selectedFlow.startDate > selectedFlow.endDate) {
      setBanner({
        type: 'error',
        text: `Flow start date (${selectedFlow.startDate}) cannot be after end date (${selectedFlow.endDate}).`,
      });
      return;
    }
    const invalidStep = selectedFlow.steps.find(
      (s) => s.startDate && s.endDate && s.startDate > s.endDate
    );
    if (invalidStep) {
      setBanner({
        type: 'error',
        text: `Step "${invalidStep.name}" start date (${invalidStep.startDate}) cannot be after end date (${invalidStep.endDate}).`,
      });
      return;
    }

    setSavingFlow(true);
    setBanner(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/automations/flows', {
        method: 'POST',
        headers,
        body: JSON.stringify(selectedFlow),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save flow');
      setFlows((prev) => prev.map((f) => (f.id === data.flow.id ? data.flow : f)));
      setBanner({ type: 'success', text: `Saved ${selectedFlow.name} with ${selectedFlow.steps.length} step(s).` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to save flow.' });
    } finally {
      setSavingFlow(false);
    }
  };

  const handleAddStep = () => {
    if (!selectedFlow) return;
    const newId = `step_${Date.now()}`;
    const newStep: EmailFlowStep = {
      id: newId,
      stepOrder: selectedFlow.steps.length + 1,
      name: `Follow-up Email ${selectedFlow.steps.length + 1}`,
      delayValue: 2,
      delayUnit: 'days',
      skipIfConverted: selectedFlow.triggerType === 'abandoned_cart' || selectedFlow.triggerType === 'win_back',
      subject: 'Checking back in, {{first_name}}',
      preheader: 'Your Fantasy Forge update awaits.',
      eyebrow: selectedFlow.name.toUpperCase(),
      headline: 'Still Thinking It Over?',
      bodyHtml: 'We saved your spot at the Forge. Let us know if you have any questions about sizing or custom designs.',
      ctaText: 'Browse Store',
      ctaUrl: '/catalog',
      attachCoupon: false,
      couponPrefix: 'FFLOW',
      couponType: 'percent',
      couponValue: 10,
      couponExpiryDays: 7,
    };
    updateSelectedFlowLocal((flow) => ({
      ...flow,
      steps: [...flow.steps, newStep],
    }));
    setSelectedStepId(newId);
  };

  const handleRemoveStep = (stepId: string) => {
    if (!selectedFlow || selectedFlow.steps.length <= 1) return;
    const remaining = selectedFlow.steps
      .filter((s) => s.id !== stepId)
      .map((s, idx) => ({ ...s, stepOrder: idx + 1 }));
    updateSelectedFlowLocal((flow) => ({ ...flow, steps: remaining }));
    if (selectedStepId === stepId) {
      setSelectedStepId(remaining[0]?.id || '');
    }
  };

  const handleMoveStep = (stepId: string, direction: -1 | 1) => {
    if (!selectedFlow) return;
    const idx = selectedFlow.steps.findIndex((s) => s.id === stepId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= selectedFlow.steps.length) return;
    const next = [...selectedFlow.steps];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    const renumbered = next.map((s, i) => ({ ...s, stepOrder: i + 1 }));
    updateSelectedFlowLocal((flow) => ({ ...flow, steps: renumbered }));
  };

  const handleSendTestStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFlow || !selectedStep) return;
    setSendingTestStep(true);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch(`/api/automations/flows/${encodeURIComponent(selectedFlow.id)}/test-step`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          stepId: selectedStep.id,
          testEmail,
          mintLiveCoupon: mintLiveTestCoupon,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to send test step');
      setBanner({ type: 'success', text: data.message });
      setTestModalOpen(false);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Test dispatch failed.' });
    } finally {
      setSendingTestStep(false);
    }
  };

  const handleProcessQueueNow = async () => {
    setProcessingQueue(true);
    setBanner(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/automations/process-queue', { method: 'POST', headers });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Queue processing failed');
      setBanner({
        type: 'success',
        text: `Queue processed: ${data.sent} sent, ${data.skipped} skipped, ${data.abandonedEnrolled} abandoned cart(s) enrolled.`,
      });
      await Promise.all([loadQueueAndAlerts(), loadFlows()]);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to process queue.' });
    } finally {
      setProcessingQueue(false);
    }
  };

  const handleRunWinBackSweep = async () => {
    setRunningWinBack(true);
    setBanner(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/automations/win-back-sweep', { method: 'POST', headers });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Win-Back sweep failed');
      setBanner({
        type: 'success',
        text: `Win-Back sweep completed: ${data.enrolled} inactive customer(s) enrolled.`,
      });
      await Promise.all([loadQueueAndAlerts(), loadFlows()]);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Win-Back sweep failed.' });
    } finally {
      setRunningWinBack(false);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      const headers = await getAdminHeaders();
      const res = await fetch(`/api/automations/jobs/${encodeURIComponent(jobId)}/cancel`, {
        method: 'POST',
        headers,
      });
      if (res.ok) {
        setJobs((prev) =>
          prev.map((j) => (j.id === jobId ? { ...j, status: 'cancelled', skipReason: 'Manually cancelled by admin' } : j))
        );
      }
    } catch (_) {}
  };

  const handleNotifyRestockProduct = async (productId: string, productTitle: string) => {
    setNotifyingProductId(productId);
    setBanner(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/stock-alerts/notify', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId, productTitle }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to notify waitlist');
      setBanner({
        type: 'success',
        text: `Enrolled ${data.notified} shopper(s) waiting on "${productTitle}" into Back in Stock alerts.`,
      });
      await loadQueueAndAlerts();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Restock alert failed.' });
    } finally {
      setNotifyingProductId(null);
    }
  };

  const handleDeleteStockAlert = async (alertId: string) => {
    try {
      const headers = await getAdminHeaders();
      await fetch(`/api/stock-alerts/${encodeURIComponent(alertId)}`, { method: 'DELETE', headers });
      setStockAlerts((prev) => prev.filter((a) => a.id !== alertId));
    } catch (_) {}
  };

  const handleSaveKlaviyoConfig = async (clearKey = false) => {
    setSavingKlaviyo(true);
    setBanner(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/klaviyo/config', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          enabled: clearKey ? false : klaviyoConfig.enabled,
          ...(klaviyoPrivateKeyInput.trim() && !clearKey ? { privateApiKey: klaviyoPrivateKeyInput.trim() } : {}),
          ...(clearKey ? { clearPrivateKey: true } : {}),
          publicSiteId: klaviyoConfig.publicSiteId,
          defaultListId: klaviyoConfig.defaultListId,
          revision: klaviyoConfig.revision,
          subscribeOnNewsletter: klaviyoConfig.subscribeOnNewsletter,
          syncEvents: klaviyoConfig.syncEvents,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save Klaviyo configuration');
      setKlaviyoConfig(data.config);
      setKlaviyoPrivateKeyInput('');
      setBanner({
        type: 'success',
        text: clearKey ? 'Klaviyo Private API key cleared.' : 'Klaviyo API configuration saved securely.',
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed saving Klaviyo settings.' });
    } finally {
      setSavingKlaviyo(false);
    }
  };

  const handleTestKlaviyoConnection = async () => {
    setTestingKlaviyo(true);
    setBanner(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/klaviyo/test', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...(klaviyoPrivateKeyInput.trim() ? { privateApiKey: klaviyoPrivateKeyInput.trim() } : {}),
          revision: klaviyoConfig.revision,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Klaviyo connection test failed');
      setKlaviyoLists(Array.isArray(data.lists) ? data.lists : []);
      setBanner({ type: 'success', text: data.message });
      await loadKlaviyo();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not reach Klaviyo API.' });
    } finally {
      setTestingKlaviyo(false);
    }
  };

  const handleBackfillKlaviyo = async () => {
    setBackfillingKlaviyo(true);
    setBanner(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/klaviyo/backfill', { method: 'POST', headers });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Backfill failed');
      setBanner({
        type: 'success',
        text: `Backfill complete: synced ${data.synced} contact(s) to Klaviyo (${data.errors || 0} errors).`,
      });
      await loadKlaviyo();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed syncing contacts to Klaviyo.' });
    } finally {
      setBackfillingKlaviyo(false);
    }
  };

  const filteredJobs = useMemo(() => {
    if (jobStatusFilter === 'all') return jobs;
    return jobs.filter((j) => j.status === jobStatusFilter);
  }, [jobs, jobStatusFilter]);

  const waitingAlertsByProduct = useMemo(() => {
    const map = new Map<string, { productId: string; productTitle: string; count: number }>();
    stockAlerts.forEach((a) => {
      if (a.status !== 'waiting') return;
      const existing = map.get(a.productId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(a.productId, { productId: a.productId, productTitle: a.productTitle, count: 1 });
      }
    });
    return Array.from(map.values());
  }, [stockAlerts]);

  const scheduledCount = jobs.filter((j) => j.status === 'scheduled').length;
  const sentCount = jobs.filter((j) => j.status === 'sent').length;
  const waitingAlertsCount = stockAlerts.filter((a) => a.status === 'waiting').length;

  const previewHtml = useMemo(() => {
    if (!selectedFlow || !selectedStep) return '';
    return renderAutomationPreviewHtml(selectedStep, selectedFlow);
  }, [selectedFlow, selectedStep]);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            Email Automations & Klaviyo Sync
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 flex flex-wrap items-center gap-2">
            <span>{flows.filter((f) => f.status === 'active').length} active flows</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{scheduledCount} queued</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{sentCount} delivered</span>
            <span aria-hidden="true">·</span>
            <span>
              Klaviyo Sync: {klaviyoConfig.enabled && klaviyoConfig.configured ? 'Connected' : 'Standby'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-stone-100 dark:bg-stone-800 rounded-lg border border-stone-200 dark:border-stone-700">
            <button
              type="button"
              onClick={() => setSubTab('flows')}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                subTab === 'flows'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
              )}
            >
              Flows & Builder
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('queue');
                loadQueueAndAlerts();
              }}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono tabular-nums',
                subTab === 'queue'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
              )}
            >
              Queue ({scheduledCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('stock_alerts');
                loadQueueAndAlerts();
              }}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono tabular-nums',
                subTab === 'stock_alerts'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
              )}
            >
              Back-in-Stock ({waitingAlertsCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('klaviyo');
                loadKlaviyo();
              }}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                subTab === 'klaviyo'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900'
              )}
            >
              Klaviyo API Sync
            </button>
          </div>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {banner && (
        <div
          className={cn(
            'rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium',
            banner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
          )}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* TAB 1: MULTI-STEP FLOWS & BUILDER */}
      {subTab === 'flows' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Rail: Flow Catalog */}
          <div className="xl:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl divide-y divide-stone-200 dark:divide-stone-800 overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
                Lifecycle Flows
              </span>
              <button
                type="button"
                onClick={loadFlows}
                className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={12} className={loadingFlows ? 'animate-spin' : ''} />
                <span>Refresh</span>
              </button>
            </div>

            {loadingFlows ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-16 rounded-lg bg-stone-100 dark:bg-stone-800 animate-pulse" />
                ))}
              </div>
            ) : (
              flows.map((flow) => {
                const isSelected = selectedFlow?.id === flow.id;
                const triggerMeta = TRIGGER_LABELS[flow.triggerType];
                return (
                  <div
                    key={flow.id}
                    onClick={() => {
                      setSelectedFlowId(flow.id);
                      setSelectedStepId(flow.steps?.[0]?.id || '');
                    }}
                    className={cn(
                      'p-4 cursor-pointer transition-colors',
                      isSelected
                        ? 'bg-amber-50/70 dark:bg-amber-950/20'
                        : 'hover:bg-stone-50 dark:hover:bg-stone-800/50'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {flow.name}
                        </div>
                        <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                          {triggerMeta?.triggerSummary || flow.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFlowStatus(flow);
                        }}
                        className={cn(
                          'px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border',
                          flow.status === 'active'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700'
                        )}
                      >
                        {flow.status === 'active' ? <Play size={11} /> : <Pause size={11} />}
                        <span>{flow.status === 'active' ? 'Active' : 'Paused'}</span>
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                      <span>{flow.steps.length} step{flow.steps.length === 1 ? '' : 's'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{flow.enrolledCount || 0} enrolled</span>
                      <span aria-hidden="true">·</span>
                      <span>{flow.sentCount || 0} sent</span>
                    </div>

                    {(flow.startDate || flow.endDate) && (() => {
                      const rangeEval = evaluateRunDateRange(flow);
                      return (
                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-md bg-stone-100/80 dark:bg-stone-800/70 text-stone-600 dark:text-stone-300">
                          <span className="flex items-center gap-1.5 truncate">
                            <Calendar size={11} className="shrink-0 text-amber-600" />
                            <span className="truncate">{formatRunDateRangeLabel(flow)}</span>
                          </span>
                          <span
                            className={cn(
                              'font-semibold shrink-0',
                              rangeEval.state === 'active'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : rangeEval.state === 'upcoming'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-red-600 dark:text-red-400'
                            )}
                          >
                            {rangeEval.state === 'active'
                              ? 'In Window'
                              : rangeEval.state === 'upcoming'
                              ? 'Scheduled'
                              : 'Ended'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                );
              })
            )}
          </div>

          {/* Right Workspace: Visual Step Sequence + Inspector */}
          <div className="xl:col-span-8 space-y-5">
            {selectedFlow ? (
              <>
                {/* Flow Header & Trigger Timing Settings */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                        {selectedFlow.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        {selectedFlow.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleAddStep}
                        className="px-3 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Add Email Step</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveSelectedFlow}
                        disabled={savingFlow}
                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        <Save size={14} />
                        <span>{savingFlow ? 'Saving...' : 'Save Flow'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Flow Run Date Range & Trigger Thresholds */}
                  <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-3">
                    {(() => {
                      const flowRangeStatus = evaluateRunDateRange(selectedFlow);
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/40 text-xs">
                          <div className="flex items-center gap-2">
                            <Calendar size={14} className="text-amber-600 shrink-0" />
                            <div>
                              <div className="font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-2">
                                <span>Flow Run Date Range</span>
                                <span
                                  className={cn(
                                    'px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide',
                                    flowRangeStatus.state === 'always' || flowRangeStatus.state === 'active'
                                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                      : flowRangeStatus.state === 'upcoming'
                                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                      : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                                  )}
                                >
                                  {flowRangeStatus.state === 'always'
                                    ? 'Always'
                                    : flowRangeStatus.state === 'active'
                                    ? 'In Window'
                                    : flowRangeStatus.state === 'upcoming'
                                    ? 'Upcoming'
                                    : 'Ended'}
                                </span>
                              </div>
                              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                                Leave blank to run anytime, or set start/end dates to control when this flow enrolls and sends emails.
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                              <span className="text-[11px] font-medium">From</span>
                              <input
                                type="date"
                                value={selectedFlow.startDate || ''}
                                onChange={(e) =>
                                  updateSelectedFlowLocal((f) => ({ ...f, startDate: e.target.value }))
                                }
                                className="px-2 py-1 rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono text-xs text-stone-900 dark:text-stone-100"
                              />
                            </label>
                            <label className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                              <span className="text-[11px] font-medium">To</span>
                              <input
                                type="date"
                                value={selectedFlow.endDate || ''}
                                onChange={(e) =>
                                  updateSelectedFlowLocal((f) => ({ ...f, endDate: e.target.value }))
                                }
                                className="px-2 py-1 rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono text-xs text-stone-900 dark:text-stone-100"
                              />
                            </label>
                            {(selectedFlow.startDate || selectedFlow.endDate) && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedFlowLocal((f) => ({ ...f, startDate: '', endDate: '' }))
                                }
                                className="px-2 py-1 rounded border border-stone-200 dark:border-stone-700 text-[11px] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {(selectedFlow.triggerType === 'abandoned_cart' || selectedFlow.triggerType === 'win_back') && (
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        {selectedFlow.triggerType === 'abandoned_cart' && (
                          <label className="flex items-center gap-2 text-stone-700 dark:text-stone-300 font-medium">
                            <span>Enroll after cart idle for</span>
                            <input
                              type="number"
                              min={5}
                              max={1440}
                              value={selectedFlow.abandonThresholdMinutes || 30}
                              onChange={(e) =>
                                updateSelectedFlowLocal((f) => ({
                                  ...f,
                                  abandonThresholdMinutes: Math.max(5, Number(e.target.value) || 30),
                                }))
                              }
                              className="w-20 px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 font-mono tabular-nums text-stone-900 dark:text-stone-100"
                            />
                            <span>minutes</span>
                          </label>
                        )}
                        {selectedFlow.triggerType === 'win_back' && (
                          <label className="flex items-center gap-2 text-stone-700 dark:text-stone-300 font-medium">
                            <span>Trigger after</span>
                            <input
                              type="number"
                              min={7}
                              max={365}
                              value={selectedFlow.inactivityDays || 45}
                              onChange={(e) =>
                                updateSelectedFlowLocal((f) => ({
                                  ...f,
                                  inactivityDays: Math.max(7, Number(e.target.value) || 45),
                                }))
                              }
                              className="w-20 px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 font-mono tabular-nums text-stone-900 dark:text-stone-100"
                            />
                            <span>days without an order</span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sequence Step Selector Strip */}
                  <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center gap-2">
                    {selectedFlow.steps.map((step, index) => {
                      const active = selectedStep?.id === step.id;
                      const hasStepWindow = Boolean(step.startDate || step.endDate);
                      const stepInRange = evaluateRunDateRange(step).inRange;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => setSelectedStepId(step.id)}
                          className={cn(
                            'px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2',
                            active
                              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-stone-900 dark:text-stone-100'
                              : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 text-stone-700 dark:text-stone-300 hover:border-stone-300'
                          )}
                        >
                          <span className="font-mono tabular-nums text-xs font-bold text-amber-600">
                            0{index + 1}
                          </span>
                          <span className="text-xs font-semibold truncate max-w-[160px]">{step.name}</span>
                          <span className="text-[11px] font-mono tabular-nums text-stone-500">
                            {formatDelayLabel(step.delayValue, step.delayUnit)}
                          </span>
                          {hasStepWindow && (
                            <span
                              title={formatRunDateRangeLabel(step)}
                              className={cn(
                                'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium',
                                stepInRange
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                              )}
                            >
                              <Calendar size={10} />
                              <span>{step.startDate || '...'}→{step.endDate || '...'}</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Step Inspector + Live Preview */}
                {selectedStep && (
                  <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
                      <div>
                        <div className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                          Step 0{selectedStep.stepOrder} · {formatDelayLabel(selectedStep.delayValue, selectedStep.delayUnit)}
                        </div>
                        <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 mt-0.5">
                          {selectedStep.name}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleMoveStep(selectedStep.id, -1)}
                          disabled={selectedStep.stepOrder <= 1}
                          className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
                          title="Move step earlier"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveStep(selectedStep.id, 1)}
                          disabled={selectedStep.stepOrder >= selectedFlow.steps.length}
                          className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
                          title="Move step later"
                        >
                          <ArrowDown size={14} />
                        </button>
                        {selectedFlow.steps.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveStep(selectedStep.id)}
                            className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            title="Delete step"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTestModalOpen(true)}
                          className="px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Send size={13} />
                          <span>Send Test Step</span>
                        </button>
                      </div>
                    </div>

                    {/* Timing, Exit Rule, & Coupon Settings */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                          Step Name
                        </label>
                        <input
                          type="text"
                          value={selectedStep.name}
                          onChange={(e) => updateSelectedStepLocal({ name: e.target.value })}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                          Wait Delay Before Sending
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={selectedStep.delayValue}
                            onChange={(e) =>
                              updateSelectedStepLocal({ delayValue: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-24 px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                          />
                          <select
                            value={selectedStep.delayUnit}
                            onChange={(e) => updateSelectedStepLocal({ delayUnit: e.target.value as DelayUnit })}
                            className="flex-1 px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                          >
                            <option value="minutes">Minutes</option>
                            <option value="hours">Hours</option>
                            <option value="days">Days</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Email Step Optional Run Date Range */}
                    {(() => {
                      const stepRangeStatus = evaluateRunDateRange(selectedStep);
                      return (
                        <div className="p-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2">
                            <Calendar size={14} className="text-amber-600 shrink-0" />
                            <div>
                              <div className="font-semibold text-stone-800 dark:text-stone-200 flex items-center gap-2">
                                <span>This Email's Run Date Range (Optional)</span>
                                {(selectedStep.startDate || selectedStep.endDate) && (
                                  <span
                                    className={cn(
                                      'px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide',
                                      stepRangeStatus.state === 'active'
                                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                        : stepRangeStatus.state === 'upcoming'
                                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                        : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                                    )}
                                  >
                                    {stepRangeStatus.state === 'active'
                                      ? 'In Window'
                                      : stepRangeStatus.state === 'upcoming'
                                      ? 'Scheduled'
                                      : 'Ended'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                                Restrict when this specific email goes out (e.g., holiday promos). Emails outside this window are skipped automatically.
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                              <span className="text-[11px] font-medium">Send From</span>
                              <input
                                type="date"
                                value={selectedStep.startDate || ''}
                                onChange={(e) => updateSelectedStepLocal({ startDate: e.target.value })}
                                className="px-2 py-1 rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono text-xs text-stone-900 dark:text-stone-100"
                              />
                            </label>
                            <label className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                              <span className="text-[11px] font-medium">Through</span>
                              <input
                                type="date"
                                value={selectedStep.endDate || ''}
                                onChange={(e) => updateSelectedStepLocal({ endDate: e.target.value })}
                                className="px-2 py-1 rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono text-xs text-stone-900 dark:text-stone-100"
                              />
                            </label>
                            {(selectedStep.startDate || selectedStep.endDate) && (
                              <button
                                type="button"
                                onClick={() => updateSelectedStepLocal({ startDate: '', endDate: '' })}
                                className="px-2 py-1 rounded border border-stone-200 dark:border-stone-700 text-[11px] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Smart Exit & Auto Coupon Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <label className="flex items-start gap-2.5 p-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/40 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedStep.skipIfConverted)}
                          onChange={(e) => updateSelectedStepLocal({ skipIfConverted: e.target.checked })}
                          className="mt-0.5 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                        />
                        <div className="text-xs">
                          <div className="font-semibold text-stone-800 dark:text-stone-200">
                            Skip if customer already ordered
                          </div>
                          <div className="text-stone-500 dark:text-stone-400 mt-0.5">
                            Automatically cancels delivery if a paid order is placed after flow enrollment.
                          </div>
                        </div>
                      </label>

                      <div className="p-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/40 space-y-2.5">
                        <label className="flex items-center justify-between gap-2 cursor-pointer text-xs font-semibold text-stone-800 dark:text-stone-200">
                          <span className="flex items-center gap-1.5">
                            <Tag size={13} className="text-amber-600" />
                            <span>Auto-generate 1-time promo code</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedStep.attachCoupon)}
                            onChange={(e) => updateSelectedStepLocal({ attachCoupon: e.target.checked })}
                            className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                          />
                        </label>

                        {selectedStep.attachCoupon && (
                          <div className="grid grid-cols-4 gap-2 pt-1">
                            <div>
                              <span className="block text-[10px] text-stone-500 mb-0.5">Prefix</span>
                              <input
                                type="text"
                                value={selectedStep.couponPrefix}
                                onChange={(e) =>
                                  updateSelectedStepLocal({ couponPrefix: e.target.value.toUpperCase() })
                                }
                                className="w-full px-2 py-1 text-xs font-mono rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                              />
                            </div>
                            <div>
                              <span className="block text-[10px] text-stone-500 mb-0.5">Type</span>
                              <select
                                value={selectedStep.couponType}
                                onChange={(e) =>
                                  updateSelectedStepLocal({
                                    couponType: e.target.value === 'flat' ? 'flat' : 'percent',
                                  })
                                }
                                className="w-full px-2 py-1 text-xs rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                              >
                                <option value="percent">% Off</option>
                                <option value="flat">$ Off</option>
                              </select>
                            </div>
                            <div>
                              <span className="block text-[10px] text-stone-500 mb-0.5">Value</span>
                              <input
                                type="number"
                                min={1}
                                value={selectedStep.couponValue}
                                onChange={(e) =>
                                  updateSelectedStepLocal({ couponValue: Math.max(1, Number(e.target.value) || 10) })
                                }
                                className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                              />
                            </div>
                            <div>
                              <span className="block text-[10px] text-stone-500 mb-0.5">Days Valid</span>
                              <input
                                type="number"
                                min={1}
                                value={selectedStep.couponExpiryDays}
                                onChange={(e) =>
                                  updateSelectedStepLocal({
                                    couponExpiryDays: Math.max(1, Number(e.target.value) || 7),
                                  })
                                }
                                className="w-full px-2 py-1 text-xs font-mono tabular-nums rounded border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Email Content Fields */}
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                            Subject Line
                          </label>
                          <input
                            type="text"
                            value={selectedStep.subject}
                            onChange={(e) => updateSelectedStepLocal({ subject: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                            Email Eyebrow
                          </label>
                          <input
                            type="text"
                            value={selectedStep.eyebrow}
                            onChange={(e) => updateSelectedStepLocal({ eyebrow: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                          Headline
                        </label>
                        <input
                          type="text"
                          value={selectedStep.headline}
                          onChange={(e) => updateSelectedStepLocal({ headline: e.target.value })}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                        />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Message Body
                          </label>
                          <div className="flex flex-wrap items-center gap-1">
                            {PERSONALIZATION_VARIABLES.map((v) => (
                              <button
                                key={v.token}
                                type="button"
                                onClick={() =>
                                  updateSelectedStepLocal({ bodyHtml: `${selectedStep.bodyHtml} ${v.token}`.trim() })
                                }
                                title={v.description}
                                className="px-2 py-0.5 text-[11px] font-mono rounded border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                              >
                                {v.token}
                              </button>
                            ))}
                          </div>
                        </div>
                        <textarea
                          rows={4}
                          value={selectedStep.bodyHtml}
                          onChange={(e) => updateSelectedStepLocal({ bodyHtml: e.target.value })}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 font-sans leading-relaxed"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                            CTA Button Text
                          </label>
                          <input
                            type="text"
                            value={selectedStep.ctaText}
                            onChange={(e) => updateSelectedStepLocal({ ctaText: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                            CTA Destination URL
                          </label>
                          <input
                            type="text"
                            value={selectedStep.ctaUrl}
                            onChange={(e) => updateSelectedStepLocal({ ctaUrl: e.target.value })}
                            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Email Preview */}
                    <div className="border-t border-stone-200 dark:border-stone-800 pt-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setShowLivePreview((p) => !p)}
                          className="text-xs font-bold text-stone-700 dark:text-stone-200 cursor-pointer"
                        >
                          {showLivePreview ? 'Hide Email Preview' : 'Show Email Preview'}
                        </button>
                        {showLivePreview && (
                          <div className="inline-flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                            <button
                              type="button"
                              onClick={() => setPreviewDevice('desktop')}
                              className={cn(
                                'px-2.5 py-1 rounded text-xs flex items-center gap-1 cursor-pointer',
                                previewDevice === 'desktop'
                                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100'
                                  : 'text-stone-500'
                              )}
                            >
                              <Monitor size={12} />
                              <span>Desktop</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewDevice('mobile')}
                              className={cn(
                                'px-2.5 py-1 rounded text-xs flex items-center gap-1 cursor-pointer',
                                previewDevice === 'mobile'
                                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100'
                                  : 'text-stone-500'
                              )}
                            >
                              <Smartphone size={12} />
                              <span>Mobile</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {showLivePreview && (
                        <div className="p-4 rounded-xl bg-stone-100 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 flex justify-center">
                          <div
                            className={cn(
                              'transition-all w-full',
                              previewDevice === 'mobile' ? 'max-w-[360px]' : 'max-w-[600px]'
                            )}
                            dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(previewHtml) }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* TAB 2: SCHEDULED QUEUE & DELIVERY LOGS */}
      {subTab === 'queue' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'scheduled', 'sent', 'skipped', 'cancelled', 'failed'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setJobStatusFilter(statusKey)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap cursor-pointer',
                    jobStatusFilter === statusKey
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  )}
                >
                  {statusKey}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRunWinBackSweep}
                disabled={runningWinBack}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Users size={13} />
                <span>{runningWinBack ? 'Scanning...' : 'Run Win-Back Sweep'}</span>
              </button>
              <button
                type="button"
                onClick={handleProcessQueueNow}
                disabled={processingQueue}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Clock size={13} />
                <span>{processingQueue ? 'Processing...' : 'Process Due Queue Now'}</span>
              </button>
            </div>
          </div>

          {loadingQueue ? (
            <div className="p-6 space-y-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-10 rounded bg-stone-100 dark:bg-stone-800 animate-pulse" />
              ))}
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                No queued or historical automation jobs match this filter
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Jobs appear automatically when shoppers subscribe, abandon a cart, place or cancel an order, or enter Win-Back.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400">
                    <th className="py-2.5 px-4 font-semibold">Recipient</th>
                    <th className="py-2.5 px-4 font-semibold">Flow & Step</th>
                    <th className="py-2.5 px-4 font-semibold">Scheduled For</th>
                    <th className="py-2.5 px-4 font-semibold">Promo Code</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {filteredJobs.map((job) => (
                    <tr key={job.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                      <td className="py-2.5 px-4 font-medium text-stone-900 dark:text-stone-100">
                        {job.recipientEmail}
                      </td>
                      <td className="py-2.5 px-4 text-stone-600 dark:text-stone-300">
                        {job.flowName} · Step {job.stepOrder}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-stone-500 dark:text-stone-400">
                        {new Date(job.runAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-amber-700 dark:text-amber-400">
                        {job.promoCodeGenerated || '—'}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={cn(
                            'font-semibold capitalize',
                            job.status === 'sent'
                              ? 'text-emerald-600'
                              : job.status === 'scheduled'
                              ? 'text-amber-600'
                              : job.status === 'failed'
                              ? 'text-red-600'
                              : 'text-stone-500'
                          )}
                        >
                          {job.status}
                        </span>
                        {job.skipReason || job.errorMessage ? (
                          <span className="text-stone-400 ml-1.5">
                            ({job.skipReason || job.errorMessage})
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {job.status === 'scheduled' ? (
                          <button
                            type="button"
                            onClick={() => handleCancelJob(job.id)}
                            className="text-xs font-semibold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Ban size={12} />
                            <span>Cancel</span>
                          </button>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BACK-IN-STOCK WAITLIST */}
      {subTab === 'stock_alerts' && (
        <div className="space-y-4">
          {waitingAlertsByProduct.length > 0 && (
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold text-stone-700 dark:text-stone-200">
                Ready to Notify by Product
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {waitingAlertsByProduct.map((group) => (
                  <div
                    key={group.productId}
                    className="p-3 rounded-lg border border-stone-200 dark:border-stone-700 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {group.productTitle}
                      </div>
                      <div className="text-xs text-stone-500 font-mono tabular-nums">
                        {group.count} waiting shopper{group.count === 1 ? '' : 's'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNotifyRestockProduct(group.productId, group.productTitle)}
                      disabled={notifyingProductId === group.productId}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {notifyingProductId === group.productId ? 'Sending...' : 'Notify Waitlist'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
            {stockAlerts.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Bell size={24} className="mx-auto text-stone-400" />
                <div className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                  No Back-in-Stock waitlist requests yet
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  When a product is marked out of stock, shoppers can submit their email on the product modal to be notified automatically when restocked.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400">
                      <th className="py-2.5 px-4 font-semibold">Email</th>
                      <th className="py-2.5 px-4 font-semibold">Product</th>
                      <th className="py-2.5 px-4 font-semibold">Variant</th>
                      <th className="py-2.5 px-4 font-semibold">Requested</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {stockAlerts.map((alert) => (
                      <tr key={alert.id}>
                        <td className="py-2.5 px-4 font-medium text-stone-900 dark:text-stone-100">
                          {alert.email}
                        </td>
                        <td className="py-2.5 px-4 text-stone-700 dark:text-stone-300">{alert.productTitle}</td>
                        <td className="py-2.5 px-4 text-stone-500">{alert.variantLabel || 'Any'}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-stone-500">
                          {new Date(alert.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-4 font-semibold capitalize">
                          <span className={alert.status === 'notified' ? 'text-emerald-600' : 'text-amber-600'}>
                            {alert.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteStockAlert(alert.id)}
                            className="text-stone-400 hover:text-red-600 cursor-pointer"
                            aria-label="Remove waitlist entry"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: KLAVIYO API SYNC */}
      {subTab === 'klaviyo' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-6 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Klaviyo REST API v3 Credentials
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Private keys are encrypted server-side and never exposed to storefront visitors.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={klaviyoConfig.enabled}
                  onChange={(e) => setKlaviyoConfig((c) => ({ ...c, enabled: e.target.checked }))}
                  className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                />
                <span>Enable Sync</span>
              </label>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                    <KeyRound size={13} />
                    <span>Klaviyo Private API Key</span>
                  </label>
                  {klaviyoConfig.configured && (
                    <span className="text-[11px] font-mono text-emerald-600">
                      Saved: {klaviyoConfig.maskedPrivateKey}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={klaviyoPrivateKeyInput}
                    onChange={(e) => setKlaviyoPrivateKeyInput(e.target.value)}
                    placeholder={
                      klaviyoConfig.configured
                        ? 'Enter new pk_... key to replace saved key'
                        : 'pk_live_... or pk_...'
                    }
                    className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                  />
                  {klaviyoConfig.configured && (
                    <button
                      type="button"
                      onClick={() => handleSaveKlaviyoConfig(true)}
                      className="px-3 py-2 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap cursor-pointer"
                    >
                      Clear Key
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Default List ID
                  </label>
                  {klaviyoLists.length > 0 ? (
                    <select
                      value={klaviyoConfig.defaultListId}
                      onChange={(e) => setKlaviyoConfig((c) => ({ ...c, defaultListId: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                    >
                      <option value="">Select a Klaviyo list</option>
                      {klaviyoLists.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={klaviyoConfig.defaultListId}
                      onChange={(e) => setKlaviyoConfig((c) => ({ ...c, defaultListId: e.target.value }))}
                      placeholder="e.g. XyZ123"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Klaviyo API Revision Header
                  </label>
                  <select
                    value={klaviyoConfig.revision}
                    onChange={(e) => setKlaviyoConfig((c) => ({ ...c, revision: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
                  >
                    <option value="2026-10-15">2026-10-15</option>
                    <option value="2025-01-15">2025-01-15</option>
                    <option value="2024-10-15">2024-10-15</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-stone-200 dark:border-stone-800 space-y-2">
                <div className="text-xs font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                  <SlidersHorizontal size={13} />
                  <span>Events Mirrored to Klaviyo</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['welcome', 'Newsletter & Signups'],
                      ['cart', 'Abandoned Carts'],
                      ['checkout', 'Started Checkout'],
                      ['orderPlaced', 'Placed Order'],
                      ['orderCancelled', 'Cancelled Order'],
                      ['backInStock', 'Back in Stock Alerts'],
                      ['winBack', 'Win-Back Enrolled'],
                    ] as [keyof KlaviyoSyncEventToggles, string][]
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 text-stone-600 dark:text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(klaviyoConfig.syncEvents?.[key])}
                        onChange={(e) =>
                          setKlaviyoConfig((c) => ({
                            ...c,
                            syncEvents: { ...c.syncEvents, [key]: e.target.checked },
                          }))
                        }
                        className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleSaveKlaviyoConfig(false)}
                  disabled={savingKlaviyo}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <Save size={13} />
                  <span>{savingKlaviyo ? 'Saving...' : 'Save Settings'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleTestKlaviyoConnection}
                  disabled={testingKlaviyo}
                  className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <Check size={13} />
                  <span>{testingKlaviyo ? 'Testing...' : 'Test Connection & Load Lists'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleBackfillKlaviyo}
                  disabled={backfillingKlaviyo || !klaviyoConfig.configured}
                  className="px-3.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Database size={13} />
                  <span>{backfillingKlaviyo ? 'Syncing...' : 'Backfill Subscribers & Customers'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Klaviyo Sync Audit Log */}
          <div className="xl:col-span-6 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
                Recent Klaviyo API Activity
              </span>
              <button
                type="button"
                onClick={loadKlaviyo}
                className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={12} className={loadingKlaviyo ? 'animate-spin' : ''} />
                <span>Refresh</span>
              </button>
            </div>

            {klaviyoLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500 dark:text-stone-400">
                No Klaviyo API sync requests logged yet. Test your connection or enable sync to inspect real-time dispatches.
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-[420px] overflow-y-auto">
                {klaviyoLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-800 dark:text-stone-200">
                        {log.metricName || log.action}
                        {log.email ? ` · ${log.email}` : ''}
                      </span>
                      <span
                        className={cn(
                          'font-mono tabular-nums font-semibold',
                          log.status === 'success' ? 'text-emerald-600' : 'text-red-600'
                        )}
                      >
                        {log.httpStatus ? `HTTP ${log.httpStatus}` : log.status}
                      </span>
                    </div>
                    <div className="text-stone-500 dark:text-stone-400 flex items-center justify-between gap-2">
                      <span className="truncate">{log.message}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* In-App Test Step Modal */}
      {testModalOpen && selectedFlow && selectedStep && (
        <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSendTestStep}
            className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Send Test Flow Step
              </h3>
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Deliver an immediate preview of <strong>{selectedStep.name}</strong> from{' '}
              <strong>{selectedFlow.name}</strong>.
            </p>
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Recipient Email
              </label>
              <input
                type="email"
                required
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100"
              />
            </div>
            {selectedStep.attachCoupon && (
              <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mintLiveTestCoupon}
                  onChange={(e) => setMintLiveTestCoupon(e.target.checked)}
                  className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                />
                <span>Mint a real usable one-time promo code in Firestore for this test</span>
              </label>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingTestStep}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Mail size={13} />
                <span>{sendingTestStep ? 'Sending...' : 'Send Test'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
