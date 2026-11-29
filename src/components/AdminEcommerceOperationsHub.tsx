import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Layers,
  Zap,
  Settings,
  Code,
  Check,
  Copy,
  RefreshCw,
  Play,
  Truck,
  ShieldCheck,
  Cpu,
  Radio,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Plus,
  Trash2,
  Save,
  Database,
  Send,
  Upload,
  Search,
  Wrench,
  Clock,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  FileCode2,
} from 'lucide-react';
import { Product } from '../types';
import { auth } from '../lib/firebase';
import {
  PodProvider,
  PodRoutingRule,
  OrderLineItem,
  ShippingAddress,
  OrderRoutingResult,
  DEFAULT_POD_ROUTING_RULES,
  routeOrder,
} from '../lib/podRoutingEngine';
import {
  DEFAULT_GMC_SHIPPING_RULES,
  ALL_CHECKOUT_GMC_SHIPPING_RULES,
  GmcShippingRule,
  NormalizedGmcCatalogItem,
  MerchantApiProductInput,
  transformProductToGoogleContentApi,
  toMerchantApiProductInput,
} from '../lib/googleContentClient';

interface AdminEcommerceOperationsHubProps {
  availableProducts?: Product[];
}

interface MiddlewareOverview {
  catalogStats: {
    totalParentProducts: number;
    totalExpandedVariants: number;
    readyCount: number;
    warningCount: number;
    errorCount: number;
    sourceBreakdown: {
      baseCount: number;
      livePodCount: number;
      firestoreProductsCount: number;
      firestoreMetaCount: number;
      overrideCount: number;
    };
  };
  seasonalSummary?: {
    gatingEnabled: boolean;
    activeWindows: Array<{ id: string; name: string; startDate?: string; endDate?: string }>;
    inactiveWindows: Array<{ id: string; name: string; startDate?: string; endDate?: string }>;
    includedSeasonalParents: number;
    excludedSeasonalParents: number;
    excludedProductNames: string[];
    expiredSeasonalOfferIds: string[];
  };
  syncStatus: {
    merchantId: string;
    hasServiceAccount: boolean;
    hasSftpAuth: boolean;
    sftpHost: string;
    sftpPort: number;
    sftpFormat: 'xml' | 'tsv';
    sftpScheduleHours: number;
    enableSeasonalSyncGating?: boolean;
    includeCustomSeasonalItems?: boolean;
    gmcShippingRules?: GmcShippingRule[];
    lastSftpSyncAt: string | null;
    lastApiSyncAt: string | null;
  };
  podStatus: {
    isDryRunMode: boolean;
    configuredProviders: {
      printful: boolean;
      printify: boolean;
      gelato: boolean;
    };
    activeRulesCount: number;
    recentDispatches: number;
  };
  recentGmcLogs: any[];
}

interface MaskedVaultCredentials {
  gmcMerchantId: string;
  gmcDataSourceId: string;
  hasServiceAccountJson: boolean;
  serviceAccountEmail: string;
  sftpHost: string;
  sftpPort: number;
  sftpUsername: string;
  hasSftpPassword: boolean;
  sftpPasswordMasked: string;
  hasSftpPrivateKey: boolean;
  sftpRemoteFilename: string;
  sftpFormat: 'xml' | 'tsv';
  sftpScheduleHours: number;
  lastSftpSyncAt: string;
  lastApiSyncAt: string;
  hasPrintfulApiKey: boolean;
  printfulApiKeyMasked: string;
  printfulStoreId: string;
  hasPrintifyApiKey: boolean;
  printifyApiKeyMasked: string;
  printifyShopId: string;
  hasGelatoApiKey: boolean;
  gelatoApiKeyMasked: string;
  gelatoStoreId: string;
  hasGenericWebhookSecret: boolean;
  isDryRunMode: boolean;
  enableSeasonalSyncGating: boolean;
  includeCustomSeasonalItems: boolean;
  gmcShippingRules: GmcShippingRule[];
}

async function adminFetch(url: string, options: RequestInit = {}) {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
  }
  return data;
}

export default function AdminEcommerceOperationsHub({ availableProducts = [] }: AdminEcommerceOperationsHubProps) {
  const [activeTab, setActiveTab] = useState<'gmc_sync' | 'pod_rules' | 'order_logs' | 'credentials'>('gmc_sync');

  // Overview & Full-Catalog Audit State
  const [overview, setOverview] = useState<MiddlewareOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [auditItems, setAuditItems] = useState<NormalizedGmcCatalogItem[]>([]);
  const [auditFilter, setAuditFilter] = useState<'all' | 'ready' | 'warning' | 'error'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Selected SKU / Payload Inspector & Repair State
  const [selectedOfferId, setSelectedOfferId] = useState<string>('');
  const [selectedAuditItem, setSelectedAuditItem] = useState<NormalizedGmcCatalogItem | null>(null);
  const [syncActionStatus, setSyncActionStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string; details?: any } | null>(null);
  const [syncBusy, setSyncBusy] = useState<'sftp' | 'api_batch' | 'api_single' | 'inventory' | 'fix' | null>(null);
  const [rapidPriceInput, setRapidPriceInput] = useState<string>('24.99');
  const [rapidStockInput, setRapidStockInput] = useState<'in stock' | 'out of stock'>('in stock');
  const [fixDescInput, setFixDescInput] = useState('');
  const [fixImageInput, setFixImageInput] = useState('');
  const [gmcLogs, setGmcLogs] = useState<any[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Smart POD Routing Rules State
  const [rules, setRules] = useState<PodRoutingRule[]>(DEFAULT_POD_ROUTING_RULES);
  const [savingRules, setSavingRules] = useState(false);
  const [rulesNotice, setRulesNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Dispatch Ledger & Multi-Item Simulator State
  const [podLogs, setPodLogs] = useState<any[]>([]);
  const [loadingPodLogs, setLoadingPodLogs] = useState(false);
  const [podLogFilter, setPodLogFilter] = useState<'all' | 'dispatched' | 'simulated' | 'failed'>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [retryingLogId, setRetryingLogId] = useState<string | null>(null);

  const [simCart, setSimCart] = useState<OrderLineItem[]>([
    {
      id: '101',
      name: 'Necromancer Dice Club Heavyweight Hoodie',
      sku: 'PF-NECRO-HOOD-BLK-XL',
      quantity: 1,
      price: 49.99,
      tags: ['pod:printful', 'hoodie'],
      provider: 'printful',
    },
    {
      id: 'gelato_2',
      name: 'Neon Nebula Matte Poster 12x18',
      sku: 'GL-POSTER-NEON-12X18',
      quantity: 2,
      price: 24.99,
      variantId: 'gelato_v2_2',
      tags: ['wall-art'],
      provider: 'gelato',
    },
  ]);
  const [simCountry, setSimCountry] = useState('DE');
  const [simRecipientName, setSimRecipientName] = useState('Thorin Oakenshield');
  const [simResult, setSimResult] = useState<OrderRoutingResult | null>(null);
  const [simDispatchLive, setSimDispatchLive] = useState(false);
  const [simBusy, setSimBusy] = useState(false);

  // Webhook Test Bench State
  const [webhookLog, setWebhookLog] = useState<string | null>(null);
  const [simulatingWebhook, setSimulatingWebhook] = useState(false);

  // Credentials & SFTP Vault Form State
  const [maskedCreds, setMaskedCreds] = useState<MaskedVaultCredentials | null>(null);
  const [vaultForm, setVaultForm] = useState({
    gmcMerchantId: '',
    gmcDataSourceId: '',
    serviceAccountJson: '',
    sftpHost: 'partnerupload.google.com',
    sftpPort: 19321,
    sftpUsername: '',
    sftpPassword: '',
    sftpPrivateKey: '',
    sftpRemoteFilename: 'fantasyforge-catalog.xml',
    sftpFormat: 'xml' as 'xml' | 'tsv',
    sftpScheduleHours: 6,
    printfulApiKey: '',
    printfulStoreId: '',
    printifyApiKey: '',
    printifyShopId: '',
    gelatoApiKey: '',
    gelatoStoreId: '',
    genericWebhookSecret: '',
    isDryRunMode: false,
    enableSeasonalSyncGating: true,
    includeCustomSeasonalItems: true,
    gmcShippingRules: DEFAULT_GMC_SHIPPING_RULES,
  });
  const [savingVault, setSavingVault] = useState(false);
  const [testingSftp, setTestingSftp] = useState(false);
  const [vaultNotice, setVaultNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAllMiddlewareData = useCallback(async () => {
    setLoadingOverview(true);
    setOverviewError(null);
    try {
      const [ovRes, auditRes, rulesRes, logsRes, credsRes, gmcLogsRes] = await Promise.all([
        adminFetch('/api/admin/middleware/overview'),
        adminFetch('/api/admin/middleware/catalog-audit?limit=300'),
        adminFetch('/api/admin/pod/rules'),
        adminFetch('/api/admin/pod/logs'),
        adminFetch('/api/admin/middleware/credentials'),
        adminFetch('/api/admin/gmc/logs'),
      ]);

      setOverview(ovRes);
      setAuditItems(auditRes.items || []);
      if ((auditRes.items || []).length > 0 && !selectedOfferId) {
        const first = auditRes.items[0];
        setSelectedOfferId(first.offerId);
        setSelectedAuditItem(first);
        setRapidPriceInput(String(first.price));
        setFixDescInput(first.description);
        setFixImageInput(first.imageLink);
      }
      if (Array.isArray(rulesRes.rules) && rulesRes.rules.length > 0) {
        setRules(rulesRes.rules);
      }
      setPodLogs(logsRes.logs || []);
      setGmcLogs(gmcLogsRes.logs || ovRes.recentGmcLogs || []);
      if (credsRes.credentials) {
        const c: MaskedVaultCredentials = credsRes.credentials;
        setMaskedCreds(c);
        setVaultForm((prev) => ({
          ...prev,
          gmcMerchantId: c.gmcMerchantId || '',
          gmcDataSourceId: c.gmcDataSourceId || '',
          sftpHost: c.sftpHost || 'partnerupload.google.com',
          sftpPort: c.sftpPort || 19321,
          sftpUsername: c.sftpUsername || '',
          sftpRemoteFilename: c.sftpRemoteFilename || 'fantasyforge-catalog.xml',
          sftpFormat: c.sftpFormat || 'xml',
          sftpScheduleHours: c.sftpScheduleHours ?? 6,
          printfulStoreId: c.printfulStoreId || '',
          printifyShopId: c.printifyShopId || '',
          gelatoStoreId: c.gelatoStoreId || '',
          isDryRunMode: Boolean(c.isDryRunMode),
          enableSeasonalSyncGating: c.enableSeasonalSyncGating !== false,
          includeCustomSeasonalItems: c.includeCustomSeasonalItems !== false,
          gmcShippingRules:
            Array.isArray(c.gmcShippingRules) && c.gmcShippingRules.length > 0
              ? c.gmcShippingRules
              : DEFAULT_GMC_SHIPPING_RULES,
        }));
      }
    } catch (err: any) {
      setOverviewError(err?.message || 'Failed to load middleware state');
    } finally {
      setLoadingOverview(false);
    }
  }, [selectedOfferId]);

  useEffect(() => {
    loadAllMiddlewareData();
  }, [loadAllMiddlewareData]);

  const handleSelectAuditItem = (item: NormalizedGmcCatalogItem) => {
    setSelectedOfferId(item.offerId);
    setSelectedAuditItem(item);
    setRapidPriceInput(String(item.price));
    setRapidStockInput(item.availability === 'out_of_stock' ? 'out of stock' : 'in stock');
    setFixDescInput(item.description);
    setFixImageInput(item.imageLink);
  };

  const filteredAuditItems = useMemo(() => {
    const q = auditSearch.toLowerCase().trim();
    return auditItems.filter((item) => {
      if (auditFilter !== 'all' && item.validation.status !== auditFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.offerId.toLowerCase().includes(q) ||
        item.itemGroupId.toLowerCase().includes(q) ||
        item.provider.toLowerCase().includes(q)
      );
    });
  }, [auditItems, auditFilter, auditSearch]);

  const inspectedPayload: MerchantApiProductInput | null = useMemo(() => {
    if (selectedAuditItem?.merchantApiInput) return selectedAuditItem.merchantApiInput;
    if (availableProducts[0]) {
      const shippingRules =
        overview?.syncStatus?.gmcShippingRules || vaultForm.gmcShippingRules || DEFAULT_GMC_SHIPPING_RULES;
      return toMerchantApiProductInput(
        transformProductToGoogleContentApi(availableProducts[0], undefined, { shippingRules })
      );
    }
    return null;
  }, [selectedAuditItem, availableProducts, overview?.syncStatus?.gmcShippingRules, vaultForm.gmcShippingRules]);

  const handleCopyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // --- GMC Sync Handlers ---
  const handleRunFullSftpUpload = async () => {
    setSyncBusy('sftp');
    setSyncActionStatus(null);
    try {
      const res = await adminFetch('/api/admin/gmc/sync-sftp', { method: 'POST', body: JSON.stringify({}) });
      setSyncActionStatus({
        type: res.success ? 'success' : res.simulated ? 'info' : 'error',
        message: res.message || res.log?.message || 'SFTP catalog feed processed.',
        details: res.log,
      });
      await loadAllMiddlewareData();
    } catch (err: any) {
      setSyncActionStatus({ type: 'error', message: err.message });
    } finally {
      setSyncBusy(null);
    }
  };

  const handleRunBatchMerchantApiSync = async () => {
    setSyncBusy('api_batch');
    setSyncActionStatus(null);
    try {
      const res = await adminFetch('/api/admin/gmc/sync-all-api', {
        method: 'POST',
        body: JSON.stringify({ onlyValid: true }),
      });
      setSyncActionStatus({
        type: res.simulated ? 'info' : res.success ? 'success' : 'error',
        message: res.log?.message || 'Batch Merchant API sync completed.',
        details: res.log,
      });
      await loadAllMiddlewareData();
    } catch (err: any) {
      setSyncActionStatus({ type: 'error', message: err.message });
    } finally {
      setSyncBusy(null);
    }
  };

  const handlePushSingleVariantApi = async () => {
    if (!selectedAuditItem) return;
    setSyncBusy('api_single');
    setSyncActionStatus(null);
    try {
      const parentProd =
        availableProducts.find((p) => String(p.id) === selectedAuditItem.parentId) || {
          id: selectedAuditItem.parentId,
          name: selectedAuditItem.title,
          description: selectedAuditItem.description,
          price: selectedAuditItem.price,
          image: selectedAuditItem.imageLink,
          provider: selectedAuditItem.provider,
        };
      const res = await adminFetch('/api/admin/gmc/sync-product', {
        method: 'POST',
        body: JSON.stringify({ product: parentProd, expandVariants: true }),
      });
      setSyncActionStatus({
        type: res.log?.status === 'simulated' ? 'info' : res.success ? 'success' : 'error',
        message: res.log?.message || `Pushed ${res.variantCount || 1} SKU(s) via Merchant API.`,
        details: res.results || res,
      });
      await loadAllMiddlewareData();
    } catch (err: any) {
      setSyncActionStatus({ type: 'error', message: err.message });
    } finally {
      setSyncBusy(null);
    }
  };

  const handleRapidInventoryUpdate = async () => {
    if (!selectedAuditItem) return;
    setSyncBusy('inventory');
    setSyncActionStatus(null);
    try {
      const numericPrice = Number(rapidPriceInput) || selectedAuditItem.price;
      const res = await adminFetch('/api/admin/gmc/inventory-set', {
        method: 'POST',
        body: JSON.stringify({
          offerId: selectedAuditItem.offerId,
          availability: rapidStockInput,
          price: numericPrice,
        }),
      });
      setSyncActionStatus({
        type: res.result?.simulated ? 'info' : 'success',
        message: `Inventory updated for ${selectedAuditItem.offerId}: ${rapidStockInput} at $${numericPrice.toFixed(2)}`,
        details: res.result,
      });
      await loadAllMiddlewareData();
    } catch (err: any) {
      setSyncActionStatus({ type: 'error', message: err.message });
    } finally {
      setSyncBusy(null);
    }
  };

  const handleFixProductAttributes = async () => {
    if (!selectedAuditItem) return;
    setSyncBusy('fix');
    setSyncActionStatus(null);
    try {
      await adminFetch('/api/admin/middleware/fix-product-attribute', {
        method: 'POST',
        body: JSON.stringify({
          parentId: selectedAuditItem.parentId,
          updates: {
            description: fixDescInput.trim(),
            image: fixImageInput.trim(),
            thumbnail_url: fixImageInput.trim(),
            price: Number(rapidPriceInput) || selectedAuditItem.price,
            availability: rapidStockInput === 'out of stock' ? 'out_of_stock' : 'in_stock',
          },
        }),
      });
      setSyncActionStatus({
        type: 'success',
        message: `Saved attribute repair for parent product ${selectedAuditItem.parentId} and refreshed audit.`,
      });
      setLoadingAudit(true);
      await loadAllMiddlewareData();
      setLoadingAudit(false);
    } catch (err: any) {
      setSyncActionStatus({ type: 'error', message: err.message });
    } finally {
      setSyncBusy(null);
    }
  };

  // --- POD Rules Handlers ---
  const handleMoveRule = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rules.length) return;
    const copy = [...rules];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setRules(copy.map((r, i) => ({ ...r, priority: i + 1 })));
  };

  const handleAddRule = () => {
    const nextPriority = rules.length + 1;
    setRules([
      ...rules,
      {
        id: `rule_custom_${Date.now()}`,
        name: `Custom Routing Rule #${nextPriority}`,
        priority: nextPriority,
        isActive: true,
        conditions: {
          tags: ['pod:gelato'],
          skuPrefixes: ['GL-'],
          destinationCountries: [],
        },
        action: {
          targetProvider: 'gelato',
          fallbackProvider: 'printful',
        },
      },
    ]);
  };

  const handleSaveRules = async () => {
    setSavingRules(true);
    setRulesNotice(null);
    try {
      const normalized = rules.map((r, i) => ({ ...r, priority: i + 1 }));
      await adminFetch('/api/admin/pod/rules', {
        method: 'PUT',
        body: JSON.stringify({ rules: normalized }),
      });
      setRules(normalized);
      setRulesNotice({ type: 'success', text: 'Priority rule stack saved and active for live checkouts and webhooks.' });
    } catch (err: any) {
      setRulesNotice({ type: 'error', text: err.message });
    } finally {
      setSavingRules(false);
    }
  };

  // --- POD Order Simulator & Retry Handlers ---
  const handleRunSimulator = async () => {
    setSimBusy(true);
    const orderId = `SIM-${Date.now().toString().slice(-6)}`;
    const recipient: ShippingAddress = {
      name: simRecipientName,
      address1: '42 Mountain Forge Way',
      city: simCountry.toUpperCase() === 'DE' ? 'Munich' : 'Denver',
      state: simCountry.toUpperCase() === 'DE' ? 'BY' : 'CO',
      zip: simCountry.toUpperCase() === 'DE' ? '80331' : '80202',
      country: simCountry.trim().toUpperCase() || 'US',
      email: 'adventurer@fantasyforge.pro',
    };

    try {
      const localPreview = routeOrder(orderId, simCart, recipient, rules);
      setSimResult(localPreview);

      if (simDispatchLive) {
        await adminFetch('/api/admin/pod/route-order', {
          method: 'POST',
          body: JSON.stringify({
            orderId,
            lineItems: simCart,
            recipient,
            rules,
            dispatchLive: true,
          }),
        });
        await loadAllMiddlewareData();
      }
    } catch (err: any) {
      setRulesNotice({ type: 'error', text: err.message });
    } finally {
      setSimBusy(false);
    }
  };

  const handleRetryLogLeg = async (logId: string, provider?: PodProvider) => {
    setRetryingLogId(logId);
    try {
      await adminFetch(`/api/admin/pod/logs/${logId}/retry`, {
        method: 'POST',
        body: JSON.stringify({ provider }),
      });
      setLoadingPodLogs(true);
      const res = await adminFetch('/api/admin/pod/logs');
      setPodLogs(res.logs || []);
    } catch (err: any) {
      setSyncActionStatus({ type: 'error', message: `Retry failed: ${err.message}` });
    } finally {
      setRetryingLogId(null);
      setLoadingPodLogs(false);
    }
  };

  const handleTriggerWebhookTest = async () => {
    setSimulatingWebhook(true);
    setWebhookLog(null);
    try {
      const body = {
        orderId: `EXT-${Date.now().toString().slice(-6)}`,
        channel: 'external_webhook',
        recipient: {
          name: simRecipientName,
          address1: '22 Regent Ave',
          city: 'London',
          zip: 'SW1A 1AA',
          country: simCountry.trim().toUpperCase() || 'GB',
          email: 'adventurer@fantasyforge.pro',
        },
        lineItems: simCart,
      };

      const res = await fetch('/api/webhooks/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      setWebhookLog(JSON.stringify(data, null, 2));
      setTimeout(() => {
        adminFetch('/api/admin/pod/logs').then((r) => setPodLogs(r.logs || [])).catch(() => null);
      }, 600);
    } catch (err: any) {
      setWebhookLog(`Error: ${err.message}`);
    } finally {
      setSimulatingWebhook(false);
    }
  };

  // --- Encrypted Vault & SFTP Connection Handlers ---
  const handleSaveVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVault(true);
    setVaultNotice(null);
    try {
      await adminFetch('/api/admin/middleware/credentials', {
        method: 'POST',
        body: JSON.stringify(vaultForm),
      });
      setVaultForm((prev) => ({
        ...prev,
        serviceAccountJson: '',
        sftpPassword: '',
        sftpPrivateKey: '',
        printfulApiKey: '',
        printifyApiKey: '',
        gelatoApiKey: '',
        genericWebhookSecret: '',
      }));
      await loadAllMiddlewareData();
      setVaultNotice({ type: 'success', text: 'Credentials encrypted with AES-256-GCM and stored in server vault.' });
    } catch (err: any) {
      setVaultNotice({ type: 'error', text: err.message });
    } finally {
      setSavingVault(false);
    }
  };

  const handleTestSftp = async () => {
    setTestingSftp(true);
    setVaultNotice(null);
    try {
      const res = await adminFetch('/api/admin/gmc/test-sftp', {
        method: 'POST',
        body: JSON.stringify({
          sftpHost: vaultForm.sftpHost,
          sftpPort: vaultForm.sftpPort,
          sftpUsername: vaultForm.sftpUsername,
          sftpPassword: vaultForm.sftpPassword || undefined,
          sftpPrivateKey: vaultForm.sftpPrivateKey || undefined,
        }),
      });
      setVaultNotice({ type: 'success', text: res.message || 'SFTP connection verified.' });
      await loadAllMiddlewareData();
    } catch (err: any) {
      setVaultNotice({ type: 'error', text: `SFTP Test Failed: ${err.message}` });
    } finally {
      setTestingSftp(false);
    }
  };

  const handleServiceAccountFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setVaultForm((prev) => ({ ...prev, serviceAccountJson: content }));
    };
    reader.readAsText(file);
  };

  const filteredPodLogs = useMemo(() => {
    if (podLogFilter === 'all') return podLogs;
    return podLogs.filter((l) => l.overallStatus === podLogFilter);
  }, [podLogs, podLogFilter]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 py-4">
      {/* Top Operations Console Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-500/15 text-indigo-400 rounded-xl border border-indigo-500/25">
                <Cpu size={22} />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">
                  E-Commerce Middleware &amp; Logistics Console
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Hybrid GMC Catalog Sync (Merchant API + SFTP Port 19321)</span>
                  <span aria-hidden="true">·</span>
                  <span>Smart Multi-Vendor POD Order Routing</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadAllMiddlewareData}
              disabled={loadingOverview}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loadingOverview ? 'animate-spin' : ''} />
              <span>Refresh Catalog &amp; Logs</span>
            </button>
          </div>
        </div>

        {/* Metrics Strip (Single Elevation, Tabular Numerals, Clean Hairlines) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-800">
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400 font-medium">Parent Catalog Items</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {overview ? overview.catalogStats.totalParentProducts : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {overview
                ? `${overview.catalogStats.sourceBreakdown.baseCount} base · ${overview.catalogStats.sourceBreakdown.livePodCount} POD · ${overview.catalogStats.sourceBreakdown.firestoreProductsCount} DB`
                : 'Aggregating all sources'}
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400 font-medium">Expanded Variant SKUs</div>
            <div className="text-xl font-bold font-mono tabular-nums text-indigo-400 mt-0.5">
              {overview ? overview.catalogStats.totalExpandedVariants : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {overview
                ? `${overview.catalogStats.readyCount} ready · ${overview.catalogStats.warningCount + overview.catalogStats.errorCount} flagged`
                : 'Grouped via item_group_id'}
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400 font-medium">GMC SFTP Schedule</div>
            <div className="text-base font-bold font-mono tabular-nums text-emerald-400 mt-0.5 truncate">
              {overview?.syncStatus.hasSftpAuth
                ? `Every ${overview.syncStatus.sftpScheduleHours || 'Manual'}h`
                : 'SFTP Auth Needed'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 truncate">
              {overview?.syncStatus.lastSftpSyncAt
                ? `Last: ${new Date(overview.syncStatus.lastSftpSyncAt).toLocaleString()}`
                : `${overview?.syncStatus.sftpHost || 'partnerupload.google.com'}:${overview?.syncStatus.sftpPort || 19321}`}
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400 font-medium">POD Fulfillment Engines</div>
            <div className="text-sm font-semibold text-white mt-1">
              {[
                overview?.podStatus.configuredProviders.printful ? 'Printful' : 'Printful (Sim)',
                overview?.podStatus.configuredProviders.printify ? 'Printify' : 'Printify (Sim)',
                overview?.podStatus.configuredProviders.gelato ? 'Gelato' : 'Gelato (Sim)',
              ].join(' · ')}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {overview ? `${overview.podStatus.activeRulesCount} active routing rules` : 'Priority engine ready'}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-6 pt-5 border-t border-slate-800">
          {[
            { id: 'gmc_sync', label: '1. GMC Full-Catalog & SFTP Sync', icon: Layers },
            { id: 'pod_rules', label: '2. POD Rules & Logic Map', icon: Sliders },
            { id: 'order_logs', label: '3. Dispatch Ledger & Simulator', icon: Truck },
            { id: 'credentials', label: '4. Encrypted Vault & SFTP Config', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {overviewError && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl flex items-center justify-between gap-4 text-xs text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{overviewError}</span>
          </div>
          <button
            type="button"
            onClick={loadAllMiddlewareData}
            className="px-3 py-1.5 bg-red-600 text-white rounded-lg font-semibold cursor-pointer whitespace-nowrap"
          >
            Retry
          </button>
        </div>
      )}

      {syncActionStatus && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-2 ${
            syncActionStatus.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              : syncActionStatus.type === 'error'
              ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
              : 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900 text-indigo-900 dark:text-indigo-200'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              {syncActionStatus.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
              <span>{syncActionStatus.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncActionStatus(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: GMC FULL-CATALOG & SFTP SYNC */}
      {activeTab === 'gmc_sync' && (
        <div className="space-y-6">
          {/* Batch Operations Bar */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Full-Catalog Synchronization Controls
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Syncs all {overview?.catalogStats.totalParentProducts || 0} products expanded across{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {overview?.catalogStats.totalExpandedVariants || 0}
                </span>{' '}
                individual size/color SKUs linked by <code className="font-mono">item_group_id</code>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRunFullSftpUpload}
                disabled={syncBusy !== null}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Upload size={14} className={syncBusy === 'sftp' ? 'animate-bounce' : ''} />
                <span>{syncBusy === 'sftp' ? 'Uploading Feed via SFTP...' : 'Upload Full Catalog via SFTP'}</span>
              </button>

              <button
                type="button"
                onClick={handleRunBatchMerchantApiSync}
                disabled={syncBusy !== null}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-stone-800 dark:hover:bg-stone-700 text-white font-semibold text-xs rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send size={14} />
                <span>
                  {syncBusy === 'api_batch' ? 'Pushing Merchant API Batch...' : 'Batch Push Merchant API (productInputs)'}
                </span>
              </button>
            </div>
          </div>

          {/* Seasonal Sync Window & Multi-Country Shipping Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-900 dark:text-stone-100">
                  Limited-Time Seasonal Sync Status
                </span>
                <span
                  className={`px-2 py-0.5 rounded-lg font-semibold ${
                    overview?.seasonalSummary?.gatingEnabled !== false
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-500'
                  }`}
                >
                  {overview?.seasonalSummary?.gatingEnabled !== false ? 'Auto-Gating Active' : 'Paused'}
                </span>
              </div>
              <p className="text-stone-600 dark:text-stone-400">
                Active seasonal drops sync automatically with <code className="font-mono">&lt;g:expiration_date&gt;</code>; ended drops are withheld from SFTP feeds and deleted via Merchant API.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded-lg font-medium">
                  Active Windows: {overview?.seasonalSummary?.activeWindows?.length ?? 0} ({overview?.seasonalSummary?.includedSeasonalParents ?? 0} seasonal parents)
                </span>
                <span className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 rounded-lg font-medium">
                  Withheld Off-Season: {overview?.seasonalSummary?.excludedSeasonalParents ?? 0} parents ({overview?.seasonalSummary?.expiredSeasonalOfferIds?.length ?? 0} SKUs)
                </span>
              </div>
              {overview?.seasonalSummary?.excludedProductNames && overview.seasonalSummary.excludedProductNames.length > 0 && (
                <div className="text-[11px] text-stone-500 truncate">
                  Paused until next event window: {overview.seasonalSummary.excludedProductNames.join(', ')}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-900 dark:text-stone-100">
                  Target Country Shipping Feed Rules (&lt;g:shipping&gt;)
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('credentials')}
                  className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                >
                  Edit Countries →
                </button>
              </div>
              <p className="text-stone-600 dark:text-stone-400">
                Emits explicit rates + handling/transit times per target country in every SFTP upload and API push. The <strong className="text-stone-800 dark:text-stone-200">Auto-Reconcile SFTP Guard</strong> automatically re-uploads whenever new items, seasonal drops, or shipping edits occur.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                {(overview?.syncStatus.gmcShippingRules || vaultForm.gmcShippingRules || DEFAULT_GMC_SHIPPING_RULES).map((r, i) => (
                  <span
                    key={`${r.country}-${i}`}
                    className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-lg font-mono font-semibold"
                  >
                    {r.country}: ${Number(r.price || 0).toFixed(2)} {r.currency || 'USD'} ({r.service || 'Standard'})
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 7 Cols: Pre-Flight Catalog Auditor Table */}
            <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    Expanded Variant SKU Audit ({filteredAuditItems.length})
                  </h3>
                  <p className="text-xs text-stone-500">
                    Click any SKU row to inspect its Merchant API v1 payload or fix missing attributes.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
                  {(['all', 'ready', 'warning', 'error'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setAuditFilter(statusKey)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg capitalize cursor-pointer whitespace-nowrap ${
                        auditFilter === statusKey
                          ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                          : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                      }`}
                    >
                      {statusKey}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter by title, offerId, item_group_id, or provider..."
                  className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="overflow-x-auto border border-stone-200 dark:border-stone-800 rounded-xl max-h-[460px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-stone-50 dark:bg-stone-800/80 text-stone-500 dark:text-stone-400 sticky top-0 border-b border-stone-200 dark:border-stone-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">SKU / Group</th>
                      <th className="py-2.5 px-3 font-semibold">Title &amp; Variant</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Price</th>
                      <th className="py-2.5 px-3 font-semibold">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {loadingAudit || loadingOverview ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-stone-400">
                          Compiling complete paginated catalog...
                        </td>
                      </tr>
                    ) : filteredAuditItems.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-stone-400">
                          No catalog SKUs match the active filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAuditItems.map((item) => {
                        const isSelected = selectedAuditItem?.offerId === item.offerId;
                        return (
                          <tr
                            key={item.offerId}
                            onClick={() => handleSelectAuditItem(item)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                                : 'hover:bg-stone-50 dark:hover:bg-stone-800/50'
                            }`}
                          >
                            <td className="py-2.5 px-3 font-mono text-[11px] text-stone-700 dark:text-stone-300 whitespace-nowrap">
                              <div className="font-semibold">{item.offerId}</div>
                              <div className="text-stone-400">{item.itemGroupId}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-stone-900 dark:text-stone-100 line-clamp-1">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-stone-500">
                                {item.color} · {item.size} · {item.provider} · id_exists: {item.identifierExists ? 'true' : 'false'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
                              ${item.price.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  item.validation.status === 'ready'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : item.validation.status === 'warning'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                {item.validation.status === 'ready' ? (
                                  <CheckCircle2 size={13} />
                                ) : (
                                  <AlertCircle size={13} />
                                )}
                                <span className="capitalize">{item.validation.status}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right 5 Cols: Inspector, Repair & Rapid Stock Push */}
            <div className="lg:col-span-5 space-y-6">
              {selectedAuditItem && (
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <img
                      src={selectedAuditItem.imageLink}
                      alt={selectedAuditItem.title}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-cover border border-stone-200 dark:border-stone-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                        {selectedAuditItem.title}
                      </h3>
                      <div className="text-xs font-mono text-stone-500 mt-0.5">
                        {selectedAuditItem.offerId} · Group: {selectedAuditItem.itemGroupId}
                      </div>
                      {selectedAuditItem.validation.issues.length > 0 && (
                        <ul className="mt-2 space-y-1 text-xs text-amber-700 dark:text-amber-300">
                          {selectedAuditItem.validation.issues.map((iss, idx) => (
                            <li key={idx} className="flex items-center gap-1.5">
                              <AlertCircle size={12} className="shrink-0" />
                              <span>{iss}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Quick Attribute Repair & Rapid Sync */}
                  <div className="space-y-3 pt-3 border-t border-stone-100 dark:border-stone-800 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                          Price ($ USD)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={rapidPriceInput}
                          onChange={(e) => setRapidPriceInput(e.target.value)}
                          className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                          Availability
                        </label>
                        <select
                          value={rapidStockInput}
                          onChange={(e) => setRapidStockInput(e.target.value as any)}
                          className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-semibold"
                        >
                          <option value="in stock">In Stock</option>
                          <option value="out of stock">Out of Stock</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                        Description (min 15 chars recommended)
                      </label>
                      <textarea
                        rows={2}
                        value={fixDescInput}
                        onChange={(e) => setFixDescInput(e.target.value)}
                        className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                        HTTPS Image URL
                      </label>
                      <input
                        type="url"
                        value={fixImageInput}
                        onChange={(e) => setFixImageInput(e.target.value)}
                        className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono text-xs"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleFixProductAttributes}
                        disabled={syncBusy !== null}
                        className="flex-1 py-2 px-3 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-900 dark:text-stone-100 font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Wrench size={13} />
                        <span>Save Attributes</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRapidInventoryUpdate}
                        disabled={syncBusy !== null}
                        className="flex-1 py-2 px-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Zap size={13} />
                        <span>Sync Stock/Price</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handlePushSingleVariantApi}
                      disabled={syncBusy !== null}
                      className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-stone-700 dark:hover:bg-stone-600 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Send size={14} />
                      <span>Push All Variants of Parent via productInputs:insert</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Merchant API v1 ProductInput JSON Inspector */}
              <div className="bg-slate-950 text-indigo-200 border border-slate-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-indigo-400 flex items-center gap-2">
                    <Code size={14} />
                    <span>Merchant API v1 ProductInput JSON</span>
                  </span>
                  {inspectedPayload && (
                    <button
                      type="button"
                      onClick={() => handleCopyText(JSON.stringify(inspectedPayload, null, 2), 'gmc_json')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-mono flex items-center gap-1 cursor-pointer"
                    >
                      <Copy size={12} />
                      <span>{copiedKey === 'gmc_json' ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                <pre className="p-3 bg-slate-900 rounded-xl text-[11px] font-mono leading-relaxed overflow-x-auto max-h-64 border border-slate-800">
                  {inspectedPayload ? JSON.stringify(inspectedPayload, null, 2) : 'Select a catalog SKU to inspect payload'}
                </pre>
              </div>
            </div>
          </div>

          {/* GMC Sync Run History Table */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Recent GMC SFTP &amp; Merchant API Sync Runs
            </h3>
            {gmcLogs.length === 0 ? (
              <p className="text-xs text-stone-500 py-4">
                No sync executions recorded yet. Run an SFTP upload or Batch Merchant API push above.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="border-b border-stone-200 dark:border-stone-800 text-stone-500">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Timestamp</th>
                      <th className="py-2 pr-3 font-semibold">Action / Mode</th>
                      <th className="py-2 pr-3 font-semibold">Summary</th>
                      <th className="py-2 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {gmcLogs.slice(0, 12).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-stone-500 whitespace-nowrap">
                          {log.timestamp ? new Date(log.timestamp).toLocaleString() : '—'}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="py-2.5 pr-3 text-stone-600 dark:text-stone-300">{log.message}</td>
                        <td className="py-2.5 text-right font-mono font-semibold capitalize whitespace-nowrap">
                          <span
                            className={
                              log.status === 'success'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : log.status === 'error'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {log.status}
                          </span>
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

      {/* TAB 2: SMART POD ROUTING RULES & ARCHITECTURE STRATEGY */}
      {activeTab === 'pod_rules' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Prioritized POD Order Routing Stack
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Evaluated top-to-bottom per line item: Metadata &amp; Tags first, SKU Prefixes, then Geo Fallback.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Plus size={14} />
                  <span>Add Rule</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveRules}
                  disabled={savingRules}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Save size={14} />
                  <span>{savingRules ? 'Saving...' : 'Save Priority Rules'}</span>
                </button>
              </div>
            </div>

            {rulesNotice && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  rulesNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                    : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900'
                }`}
              >
                {rulesNotice.text}
              </div>
            )}

            <div className="space-y-3">
              {rules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="p-4 bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 rounded-xl space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-[220px]">
                      <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={rule.name}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setRules(next);
                        }}
                        className="flex-1 bg-transparent border-b border-stone-300 dark:border-stone-600 text-sm font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:border-indigo-500 py-0.5"
                      />
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleMoveRule(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move rule higher"
                        className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveRule(idx, 1)}
                        disabled={idx === rules.length - 1}
                        aria-label="Move rule lower"
                        className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rule.isActive}
                          onChange={(e) => {
                            const next = [...rules];
                            next[idx] = { ...next[idx], isActive: e.target.checked };
                            setRules(next);
                          }}
                          className="rounded text-indigo-600"
                        />
                        <span className="font-semibold">Active</span>
                      </label>
                      {rules.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRules(rules.filter((r) => r.id !== rule.id).map((r, i) => ({ ...r, priority: i + 1 })))}
                          aria-label="Delete rule"
                          className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                        Tags (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={(rule.conditions.tags || []).join(', ')}
                        onChange={(e) => {
                          const tags = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                          const next = [...rules];
                          next[idx] = { ...next[idx], conditions: { ...next[idx].conditions, tags } };
                          setRules(next);
                        }}
                        placeholder="pod:printful, pod:gelato"
                        className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                        SKU Prefixes / Countries (ISO)
                      </label>
                      <input
                        type="text"
                        value={
                          rule.conditions.destinationCountries && rule.conditions.destinationCountries.length > 0
                            ? rule.conditions.destinationCountries.join(', ')
                            : (rule.conditions.skuPrefixes || []).join(', ')
                        }
                        onChange={(e) => {
                          const vals = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                          const next = [...rules];
                          if (rule.conditions.destinationCountries && rule.conditions.destinationCountries.length > 0) {
                            next[idx] = {
                              ...next[idx],
                              conditions: { ...next[idx].conditions, destinationCountries: vals },
                            };
                          } else {
                            next[idx] = {
                              ...next[idx],
                              conditions: { ...next[idx].conditions, skuPrefixes: vals },
                            };
                          }
                          setRules(next);
                        }}
                        placeholder="PF-, PY-, GL- or DE, FR, GB"
                        className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                          Target Supplier
                        </label>
                        <select
                          value={rule.action.targetProvider}
                          onChange={(e) => {
                            const next = [...rules];
                            next[idx] = {
                              ...next[idx],
                              action: { ...next[idx].action, targetProvider: e.target.value as PodProvider },
                            };
                            setRules(next);
                          }}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg font-semibold"
                        >
                          <option value="printful">Printful</option>
                          <option value="printify">Printify</option>
                          <option value="gelato">Gelato</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                          Fallback
                        </label>
                        <select
                          value={rule.action.fallbackProvider || 'printful'}
                          onChange={(e) => {
                            const next = [...rules];
                            next[idx] = {
                              ...next[idx],
                              action: { ...next[idx].action, fallbackProvider: e.target.value as PodProvider },
                            };
                            setRules(next);
                          }}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg font-semibold"
                        >
                          <option value="printful">Printful</option>
                          <option value="printify">Printify</option>
                          <option value="gelato">Gelato</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Architectural Reference: Webhook Payload Map & GMC SFTP vs API Recommendation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-950 text-slate-200 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-mono font-bold">
                <FileCode2 size={15} />
                <span>Webhook-to-POD JSON Translation Matrix</span>
              </div>
              <pre className="text-[11px] font-mono leading-relaxed text-slate-300 overflow-x-auto bg-slate-900 p-3.5 rounded-xl border border-slate-800">
{`[Printful] POST https://api.printful.com/orders
  recipient: { name, address1, city, state_code, country_code, zip, email }
  items: [{ sync_variant_id, external_variant_id, quantity, retail_price }]

[Printify] POST https://api.printify.com/v1/shops/{shopId}/orders.json
  address_to: { first_name, last_name, country, region, city, address1, zip }
  line_items: [{ product_id, variant_id, quantity, sku }]

[Gelato v4] POST https://order.gelatoapis.com/v4/orders
  shippingAddress: { firstName, lastName, addressLine1, city, postCode, countryIsoCode }
  items: [{ itemReferenceId, productUid, quantity, files }]`}
              </pre>
            </div>

            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 space-y-3 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              <div className="flex items-center gap-2 text-stone-900 dark:text-stone-100 font-bold text-sm">
                <Database size={16} className="text-indigo-600" />
                <span>GMC Sync Architecture: Why Hybrid SFTP + Merchant API Wins</span>
              </div>
              <p>
                <strong>Scheduled SFTP Batch (partnerupload.google.com:19321)</strong> acts as the authoritative full-catalog snapshot on cron (every 6h). One XML/TSV upload reconciles every variant SKU, prevents stale/deleted products from lingering, and scales to thousands of items without HTTP rate-limit bottlenecks.
              </p>
              <p>
                <strong>Merchant API (productInputs:insert)</strong> runs alongside SFTP for intra-day price overrides, stockouts, and newly published designs in seconds without waiting for file ingestion cycles.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ORDER DISPATCH LEDGER & SIMULATOR */}
      {activeTab === 'order_logs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols: Live Dispatch Audit Ledger */}
          <div className="lg:col-span-7 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Multi-Vendor POD Dispatch Ledger ({filteredPodLogs.length})
                </h2>
                <p className="text-xs text-stone-500">
                  Tracks every Stripe checkout and webhook order routed to Printful, Printify, or Gelato.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
                {(['all', 'dispatched', 'simulated', 'failed'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setPodLogFilter(statusKey)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg capitalize cursor-pointer whitespace-nowrap ${
                      podLogFilter === statusKey
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {statusKey}
                  </button>
                ))}
              </div>
            </div>

            {loadingPodLogs ? (
              <p className="text-xs text-stone-400 py-8 text-center">Loading dispatch ledger...</p>
            ) : filteredPodLogs.length === 0 ? (
              <p className="text-xs text-stone-400 py-8 text-center">
                No POD order dispatches recorded under this filter yet.
              </p>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                {filteredPodLogs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  const providerEntries = Object.entries(log.providerResults || {}) as [PodProvider, any][];
                  return (
                    <div
                      key={log.id}
                      className="p-4 bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 rounded-xl space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-stone-900 dark:text-stone-100">
                            {log.orderId}
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {log.source} · Dest: {log.recipient?.country || 'US'} · {log.itemCount} item(s) ·{' '}
                            {log.timestamp ? new Date(log.timestamp).toLocaleString() : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`font-semibold capitalize ${
                              log.overallStatus === 'dispatched'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : log.overallStatus === 'failed' || log.overallStatus === 'partial'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-indigo-600 dark:text-indigo-400'
                            }`}
                          >
                            {log.overallStatus}
                          </span>

                          {(log.overallStatus === 'failed' || log.overallStatus === 'partial') && (
                            <button
                              type="button"
                              onClick={() => handleRetryLogLeg(log.id)}
                              disabled={retryingLogId === log.id}
                              className="px-2.5 py-1 bg-red-600 hover:bg-red-500 text-white rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw size={12} />
                              <span>{retryingLogId === log.id ? 'Retrying...' : 'Retry Failed'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                            className="px-2.5 py-1 border border-stone-200 dark:border-stone-700 rounded-lg font-semibold cursor-pointer hover:bg-white dark:hover:bg-stone-700"
                          >
                            {isExpanded ? 'Hide JSON' : 'Inspect'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 text-[11px] text-stone-600 dark:text-stone-300">
                        {providerEntries.map(([prov, res]) => (
                          <span key={prov} className="font-mono">
                            {prov.toUpperCase()}: {res?.status}
                            {res?.remoteOrderId ? ` (${res.remoteOrderId})` : ''}
                          </span>
                        ))}
                      </div>

                      {isExpanded && (
                        <pre className="p-3 bg-slate-950 text-indigo-200 rounded-xl text-[11px] font-mono overflow-x-auto border border-slate-800">
                          {JSON.stringify(log, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 5 Cols: Multi-Item Simulator & Webhook Bench */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 space-y-4 text-xs">
              <div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Play size={15} className="text-indigo-600" />
                  <span>Multi-Vendor Order Routing Simulator</span>
                </h3>
                <p className="text-stone-500 mt-0.5">
                  Evaluate multi-line carts against live priority rules and destination country hubs.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    value={simRecipientName}
                    onChange={(e) => setSimRecipientName(e.target.value)}
                    className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    Country (ISO-2)
                  </label>
                  <input
                    type="text"
                    value={simCountry}
                    onChange={(e) => setSimCountry(e.target.value.toUpperCase())}
                    placeholder="DE, GB, US"
                    className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono font-bold uppercase"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between font-semibold text-stone-600 dark:text-stone-300">
                  <span>Simulated Cart Line Items ({simCart.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSimCart([
                        ...simCart,
                        {
                          id: String(Date.now()),
                          name: 'Guild Emblem Tee',
                          sku: 'PY-GUILD-TEE-L',
                          quantity: 1,
                          price: 24.99,
                          tags: [],
                          provider: 'printify',
                        },
                      ])
                    }
                    className="text-indigo-600 hover:underline cursor-pointer"
                  >
                    + Add Line Item
                  </button>
                </div>

                {simCart.map((item, i) => (
                  <div
                    key={String(item.id)}
                    className="p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl grid grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={item.sku || ''}
                      onChange={(e) => {
                        const next = [...simCart];
                        next[i] = { ...next[i], sku: e.target.value };
                        setSimCart(next);
                      }}
                      placeholder="SKU"
                      className="col-span-5 px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg font-mono text-[11px]"
                    />
                    <input
                      type="text"
                      value={(item.tags || []).join(', ')}
                      onChange={(e) => {
                        const next = [...simCart];
                        next[i] = {
                          ...next[i],
                          tags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        };
                        setSimCart(next);
                      }}
                      placeholder="tags (e.g. pod:printful)"
                      className="col-span-5 px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => setSimCart(simCart.filter((_, idx) => idx !== i))}
                      className="col-span-2 text-red-500 hover:text-red-400 font-semibold text-right cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-stone-600 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={simDispatchLive}
                  onChange={(e) => setSimDispatchLive(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span>Also execute &amp; log via server POD dispatcher endpoint</span>
              </label>

              <button
                type="button"
                onClick={handleRunSimulator}
                disabled={simBusy}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {simBusy ? 'Evaluating Route...' : 'Evaluate Order Routing & Inspect JSON'}
              </button>

              {simResult && (
                <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                  {simResult.decisions.map((d, idx) => (
                    <div key={idx} className="p-2.5 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700">
                      <div className="font-semibold text-stone-900 dark:text-stone-100">
                        {d.sku} → {d.assignedProvider.toUpperCase()} ({d.matchedRuleName})
                      </div>
                      <div className="text-[11px] text-stone-500">{d.reason}</div>
                    </div>
                  ))}
                  <pre className="p-3 bg-slate-950 text-emerald-300 rounded-xl text-[11px] font-mono overflow-x-auto max-h-56 border border-slate-800">
                    {JSON.stringify(simResult.batchPayloadsByProvider, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Webhook Ingress Test Bench */}
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Radio size={15} className="text-indigo-600" />
                  <span>Webhook Ingress Test Bench</span>
                </h3>
                <span className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 rounded-lg font-mono text-[11px] font-semibold">
                  POST /api/webhooks/orders
                </span>
              </div>
              <button
                type="button"
                onClick={handleTriggerWebhookTest}
                disabled={simulatingWebhook}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {simulatingWebhook ? 'Sending Test Webhook...' : 'Send Sample Order Webhook'}
              </button>
              {webhookLog && (
                <pre className="p-3 bg-slate-950 text-emerald-300 rounded-xl text-[11px] font-mono overflow-x-auto max-h-48 border border-slate-800">
                  {webhookLog}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ENCRYPTED VAULT & SFTP CONFIGURATION */}
      {activeTab === 'credentials' && (
        <form onSubmit={handleSaveVault} className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* Left Column: Google Merchant Center API + SFTP Vault */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Google Merchant Center API &amp; SFTP Vault
                </h2>
                <p className="text-stone-500 mt-0.5">
                  Configure both SFTP feed delivery (`19321`) and real-time Merchant API credentials.
                </p>
              </div>
              <ShieldCheck size={18} className="text-emerald-600" />
            </div>

            <div className="p-3 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 rounded-xl space-y-1.5 text-[11px] text-stone-700 dark:text-stone-300">
              <div className="font-bold text-indigo-900 dark:text-indigo-200">
                Where to find these in Google Merchant Center:
              </div>
              <ul className="space-y-1 list-disc list-inside">
                <li>
                  <strong>Merchant Center ID:</strong> Shown in the top-right corner of <strong>merchants.google.com</strong> next to your store name (or in the URL after <code className="font-mono">?a=</code>).
                </li>
                <li>
                  <strong>Data Source ID (optional for SFTP):</strong> Under <strong>Settings → Data sources → Product sources</strong>. Needed only for instant <em>Merchant API</em> delta pushes; SFTP uploads work without it.
                </li>
                <li>
                  <strong>SFTP Host &amp; Port:</strong> Google uses the fixed server <code className="font-mono font-semibold">partnerupload.google.com</code> on port <code className="font-mono font-semibold">19321</code> for all accounts (already pre-filled below).
                </li>
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Merchant Center ID
                </label>
                <input
                  type="text"
                  value={vaultForm.gmcMerchantId}
                  onChange={(e) => setVaultForm({ ...vaultForm, gmcMerchantId: e.target.value })}
                  placeholder="e.g. 123456789"
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Data Source ID <span className="font-normal text-stone-400">(API only)</span>
                </label>
                <input
                  type="text"
                  value={vaultForm.gmcDataSourceId}
                  onChange={(e) => setVaultForm({ ...vaultForm, gmcDataSourceId: e.target.value })}
                  placeholder="Optional for SFTP (e.g. 104298374)"
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-stone-700 dark:text-stone-300">
                  Google Service Account JSON {maskedCreds?.hasServiceAccountJson && `(${maskedCreds.serviceAccountEmail || 'Configured'})`}
                </label>
                <label className="text-indigo-600 font-semibold cursor-pointer hover:underline">
                  Upload .json
                  <input type="file" accept=".json,application/json" onChange={handleServiceAccountFileUpload} className="hidden" />
                </label>
              </div>
              <textarea
                rows={3}
                value={vaultForm.serviceAccountJson}
                onChange={(e) => setVaultForm({ ...vaultForm, serviceAccountJson: e.target.value })}
                placeholder={
                  maskedCreds?.hasServiceAccountJson
                    ? 'Service Account JSON encrypted in vault. Paste new JSON only to replace.'
                    : 'Paste Google Cloud Service Account JSON credentials here (optional if using SFTP)...'
                }
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono text-[11px]"
              />
            </div>

            <div className="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-3">
              <div className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-2">
                <Upload size={14} className="text-indigo-600" />
                <span>GMC SFTP Feed Server Settings</span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    SFTP Host <span className="font-normal text-stone-400">(Google default)</span>
                  </label>
                  <input
                    type="text"
                    value={vaultForm.sftpHost}
                    onChange={(e) => setVaultForm({ ...vaultForm, sftpHost: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    Port <span className="font-normal text-stone-400">(19321)</span>
                  </label>
                  <input
                    type="number"
                    value={vaultForm.sftpPort}
                    onChange={(e) => setVaultForm({ ...vaultForm, sftpPort: Number(e.target.value) || 19321 })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">SFTP Username</label>
                  <input
                    type="text"
                    value={vaultForm.sftpUsername}
                    onChange={(e) => setVaultForm({ ...vaultForm, sftpUsername: e.target.value })}
                    placeholder="mc-sftp-username"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    SFTP Password {maskedCreds?.hasSftpPassword && `(${maskedCreds.sftpPasswordMasked})`}
                  </label>
                  <input
                    type="password"
                    value={vaultForm.sftpPassword}
                    onChange={(e) => setVaultForm({ ...vaultForm, sftpPassword: e.target.value })}
                    placeholder={maskedCreds?.hasSftpPassword ? 'Leave blank to keep existing' : 'Enter SFTP password'}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">Remote Filename</label>
                  <input
                    type="text"
                    value={vaultForm.sftpRemoteFilename}
                    onChange={(e) => setVaultForm({ ...vaultForm, sftpRemoteFilename: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1">Format</label>
                  <select
                    value={vaultForm.sftpFormat}
                    onChange={(e) => setVaultForm({ ...vaultForm, sftpFormat: e.target.value as any })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-semibold"
                  >
                    <option value="xml">RSS 2.0 XML</option>
                    <option value="tsv">Google TSV</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 dark:text-stone-300 mb-1 flex items-center gap-1">
                    <Clock size={12} /> Auto Schedule
                  </label>
                  <select
                    value={vaultForm.sftpScheduleHours}
                    onChange={(e) => setVaultForm({ ...vaultForm, sftpScheduleHours: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-semibold"
                  >
                    <option value={0}>Manual Only</option>
                    <option value={4}>Every 4 Hours</option>
                    <option value={6}>Every 6 Hours</option>
                    <option value={12}>Every 12 Hours</option>
                    <option value={24}>Every 24 Hours</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleTestSftp}
                disabled={testingSftp}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-semibold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {testingSftp ? 'Testing SFTP Connection...' : 'Test SFTP Connection (Port 19321)'}
              </button>
            </div>

            {/* Seasonal Date-Window Gating & Target Country Shipping Rules */}
            <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-3">
              <div className="font-bold text-stone-800 dark:text-stone-200">
                Seasonal Drop Sync &amp; Country Shipping Rules
              </div>

              <label className="flex items-start gap-2 cursor-pointer text-stone-700 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={vaultForm.enableSeasonalSyncGating}
                  onChange={(e) => setVaultForm({ ...vaultForm, enableSeasonalSyncGating: e.target.checked })}
                  className="mt-0.5 rounded text-indigo-600"
                />
                <span>
                  Auto-sync limited-time seasonal items only during active <code className="font-mono">Seasonal Vault</code> dates (and automatically remove them from GMC when ended)
                </span>
              </label>

              <label className="flex items-start gap-2 cursor-pointer text-stone-700 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={vaultForm.includeCustomSeasonalItems}
                  onChange={(e) => setVaultForm({ ...vaultForm, includeCustomSeasonalItems: e.target.checked })}
                  className="mt-0.5 rounded text-indigo-600"
                />
                <span>
                  Include custom standalone seasonal items created in Seasonal Manager when their drop window is active
                </span>
              </label>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-stone-600 dark:text-stone-300">
                    GMC Feed Shipping Rates (&lt;g:shipping&gt;)
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setVaultForm({
                          ...vaultForm,
                          gmcShippingRules: ALL_CHECKOUT_GMC_SHIPPING_RULES.map((r) => ({ ...r })),
                        })
                      }
                      className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                    >
                      Load All 19 Checkout Countries
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setVaultForm({
                          ...vaultForm,
                          gmcShippingRules: [
                            ...(vaultForm.gmcShippingRules || []),
                            {
                              country: 'CA',
                              service: 'Standard International',
                              price: 8.95,
                              currency: 'USD',
                              minHandlingTime: 1,
                              maxHandlingTime: 3,
                              minTransitTime: 4,
                              maxTransitTime: 9,
                            },
                          ],
                        })
                      }
                      className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} /> Add Country
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {(vaultForm.gmcShippingRules || []).map((rule, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        maxLength={2}
                        value={rule.country}
                        onChange={(e) => {
                          const next = [...vaultForm.gmcShippingRules];
                          next[idx] = { ...rule, country: e.target.value.toUpperCase() };
                          setVaultForm({ ...vaultForm, gmcShippingRules: next });
                        }}
                        placeholder="US"
                        className="col-span-2 px-2 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg font-mono text-center uppercase"
                      />
                      <input
                        type="text"
                        value={rule.service || ''}
                        onChange={(e) => {
                          const next = [...vaultForm.gmcShippingRules];
                          next[idx] = { ...rule, service: e.target.value };
                          setVaultForm({ ...vaultForm, gmcShippingRules: next });
                        }}
                        placeholder="Standard"
                        className="col-span-5 px-2 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={rule.price}
                        onChange={(e) => {
                          const next = [...vaultForm.gmcShippingRules];
                          next[idx] = { ...rule, price: Number(e.target.value) || 0 };
                          setVaultForm({ ...vaultForm, gmcShippingRules: next });
                        }}
                        className="col-span-3 px-2 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg font-mono text-right"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVaultForm({
                            ...vaultForm,
                            gmcShippingRules: vaultForm.gmcShippingRules.filter((_, i) => i !== idx),
                          })
                        }
                        className="col-span-2 py-1.5 text-red-500 hover:text-red-400 font-semibold cursor-pointer text-center"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: POD Supplier API Keys & Webhook Security */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 space-y-4">
            <div className="pb-3 border-b border-stone-100 dark:border-stone-800">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Print-on-Demand APIs &amp; Webhook Secrets
              </h2>
              <p className="text-stone-500 mt-0.5">
                Existing keys are masked server-side; leave any secret blank to preserve its current value.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Printful API Token {maskedCreds?.hasPrintfulApiKey && `(${maskedCreds.printfulApiKeyMasked})`}
                </label>
                <input
                  type="password"
                  value={vaultForm.printfulApiKey}
                  onChange={(e) => setVaultForm({ ...vaultForm, printfulApiKey: e.target.value })}
                  placeholder={maskedCreds?.hasPrintfulApiKey ? 'Encrypted in vault' : 'pf_token_...'}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Printful Store ID (optional)
                </label>
                <input
                  type="text"
                  value={vaultForm.printfulStoreId}
                  onChange={(e) => setVaultForm({ ...vaultForm, printfulStoreId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Printify API Key {maskedCreds?.hasPrintifyApiKey && `(${maskedCreds.printifyApiKeyMasked})`}
                </label>
                <input
                  type="password"
                  value={vaultForm.printifyApiKey}
                  onChange={(e) => setVaultForm({ ...vaultForm, printifyApiKey: e.target.value })}
                  placeholder={maskedCreds?.hasPrintifyApiKey ? 'Encrypted in vault' : 'py_token_...'}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Printify Shop ID
                </label>
                <input
                  type="text"
                  value={vaultForm.printifyShopId}
                  onChange={(e) => setVaultForm({ ...vaultForm, printifyShopId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Gelato API Key {maskedCreds?.hasGelatoApiKey && `(${maskedCreds.gelatoApiKeyMasked})`}
                </label>
                <input
                  type="password"
                  value={vaultForm.gelatoApiKey}
                  onChange={(e) => setVaultForm({ ...vaultForm, gelatoApiKey: e.target.value })}
                  placeholder={maskedCreds?.hasGelatoApiKey ? 'Encrypted in vault' : 'gelato_key_...'}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Gelato Store ID
                </label>
                <input
                  type="text"
                  value={vaultForm.gelatoStoreId}
                  onChange={(e) => setVaultForm({ ...vaultForm, gelatoStoreId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                External Order Webhook Secret (HMAC) <span className="font-normal text-stone-400">(optional — only if connecting external sales channels)</span>
              </label>
              <input
                type="password"
                value={vaultForm.genericWebhookSecret}
                onChange={(e) => setVaultForm({ ...vaultForm, genericWebhookSecret: e.target.value })}
                placeholder={maskedCreds?.hasGenericWebhookSecret ? 'Encrypted in vault' : 'Optional passphrase for /api/webhooks/orders'}
                className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono"
              />
            </div>

            <label className="flex items-center gap-2 pt-2 cursor-pointer text-stone-700 dark:text-stone-300">
              <input
                type="checkbox"
                checked={vaultForm.isDryRunMode}
                onChange={(e) => setVaultForm({ ...vaultForm, isDryRunMode: e.target.checked })}
                className="rounded text-indigo-600"
              />
              <span>Enable Dry-Run Mode for incoming POD order webhooks (validates &amp; logs payloads without live charge)</span>
            </label>

            {vaultNotice && (
              <div
                className={`p-3 rounded-xl font-semibold ${
                  vaultNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                    : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900'
                }`}
              >
                {vaultNotice.text}
              </div>
            )}

            <button
              type="submit"
              disabled={savingVault}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save size={15} />
              <span>{savingVault ? 'Encrypting & Saving...' : 'Save Encrypted Credentials & Schedule'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
