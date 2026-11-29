import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  AVAILABLE_PROMOTION_PAGES,
  DEFAULT_ONE_TIME_CAMPAIGNS,
  formatCampaignRewardSummary,
  formatTierBreakdownText,
  issueOneTimeSignupCode,
  loadOneTimeCampaignsFromFirestore,
  loadOneTimeCodesFromFirestore,
  OneTimeCodeCampaign,
  OneTimeDiscountTier,
  OneTimeGeneratedCode,
  PARTY_BUNDLE_DEFAULT_TIERS,
  PromotionPageOption,
  resendOneTimeCodeEmail,
  saveOneTimeCampaignsToFirestore,
  setOneTimeCodeStatus,
} from '../lib/oneTimeDiscountCodes';
import { DEFAULT_EMAIL_TEMPLATES, initializeEmailSystem } from '../utils/emailEngine';
import { getAllEmailTemplates } from '../lib/receiptEmailService';
import { Product } from '../types';

interface AdminOneTimeCodesProps {
  onOpenEmailBuilder?: () => void;
  availableProducts?: Product[];
}

export const AdminOneTimeCodes: React.FC<AdminOneTimeCodesProps> = ({
  onOpenEmailBuilder,
  availableProducts = [],
}) => {
  const [campaigns, setCampaigns] = useState<OneTimeCodeCampaign[]>(DEFAULT_ONE_TIME_CAMPAIGNS);
  const [codes, setCodes] = useState<OneTimeGeneratedCode[]>([]);
  const [availableTemplates, setAvailableTemplates] = useState<Array<{ id: string; name: string; subject: string }>>([]);
  const [pageOptions, setPageOptions] = useState<PromotionPageOption[]>(AVAILABLE_PROMOTION_PAGES);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Campaign Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [codePrefix, setCodePrefix] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [discountValue, setDiscountValue] = useState<number>(15);
  const [isTiered, setIsTiered] = useState<boolean>(false);
  const [discountTiers, setDiscountTiers] = useState<OneTimeDiscountTier[]>(PARTY_BUNDLE_DEFAULT_TIERS);
  const [appliesToPages, setAppliesToPages] = useState<string[]>(['all-optin']);
  const [targetContentScope, setTargetContentScope] = useState<
    'all' | 'party_bundle' | 'category' | 'specific_products'
  >('all');
  const [targetProductIds, setTargetProductIds] = useState<string[]>([]);
  const [minOrderSubtotal, setMinOrderSubtotal] = useState<number>(0);
  const [minItemCount, setMinItemCount] = useState<number>(1);
  const [requiredCategory, setRequiredCategory] = useState<'all' | 'apparel' | 'drinkware' | 'accessories'>('all');
  const [freeShipping, setFreeShipping] = useState(false);
  const [allowStacking, setAllowStacking] = useState(false);
  const [emailTemplateId, setEmailTemplateId] = useState('tpl-onetime-signup-code');
  const [description, setDescription] = useState('');

  // Test / Manual Issue State
  const [testEmail, setTestEmail] = useState('');
  const [testName, setTestName] = useState('');
  const [testCampaignId, setTestCampaignId] = useState('camp-party-bundle-tiered-20');
  const [issuingTestCode, setIssuingTestCode] = useState(false);

  // Ledger Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unused' | 'used' | 'revoked'>('all');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [resendingCode, setResendingCode] = useState<string | null>(null);

  const showNotice = (type: 'success' | 'error' | 'info', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [loadedCampaigns, loadedCodes, emailSys] = await Promise.all([
        loadOneTimeCampaignsFromFirestore(),
        loadOneTimeCodesFromFirestore(),
        initializeEmailSystem(),
      ]);
      setCampaigns(loadedCampaigns);
      if (loadedCampaigns.length > 0 && !loadedCampaigns.some(c => c.id === testCampaignId)) {
        setTestCampaignId(loadedCampaigns[0].id);
      }
      setCodes(loadedCodes);

      // Load custom Page Builder pages if any exist in settings/page_layouts
      try {
        const layoutsSnap = await getDoc(doc(db, 'settings', 'page_layouts'));
        if (layoutsSnap.exists() && Array.isArray(layoutsSnap.data().pages)) {
          const customPages: PromotionPageOption[] = [];
          layoutsSnap.data().pages.forEach((p: any) => {
            if (p && p.id && !AVAILABLE_PROMOTION_PAGES.some(def => def.id === p.id)) {
              customPages.push({
                id: String(p.id),
                label: p.name || `Custom Page (${p.id})`,
                path: p.slug ? `/${p.slug}` : `/pages/${p.id}`,
                badge: p.isLandingPage ? 'Landing Page' : 'Custom Page',
                description: p.metaDescription || 'Custom Page Builder layout',
              });
            }
          });
          setPageOptions([...AVAILABLE_PROMOTION_PAGES, ...customPages]);
        }
      } catch {}

      // Combine Email Builder templates and Receipt/Form Email templates
      const mergedTemplates = new Map<string, { id: string; name: string; subject: string }>();
      (emailSys.templates || DEFAULT_EMAIL_TEMPLATES).forEach(t => {
        mergedTemplates.set(t.id, { id: t.id, name: t.name, subject: t.subject });
      });
      try {
        const receiptTemplates = await getAllEmailTemplates();
        receiptTemplates.forEach(t => {
          if (!mergedTemplates.has(t.id)) {
            mergedTemplates.set(t.id, { id: t.id, name: t.name, subject: t.subjectTemplate });
          }
        });
      } catch {}
      setAvailableTemplates(Array.from(mergedTemplates.values()));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
    const handleUpdated = () => {
      loadOneTimeCodesFromFirestore().then(setCodes);
      loadOneTimeCampaignsFromFirestore().then(setCampaigns);
    };
    window.addEventListener('one-time-codes-updated', handleUpdated);
    window.addEventListener('one-time-campaigns-updated', handleUpdated);
    return () => {
      window.removeEventListener('one-time-codes-updated', handleUpdated);
      window.removeEventListener('one-time-campaigns-updated', handleUpdated);
    };
  }, []);

  const resetCampaignForm = () => {
    setEditingId(null);
    setName('');
    setCodePrefix('');
    setDiscountType('percent');
    setDiscountValue(15);
    setIsTiered(false);
    setDiscountTiers(PARTY_BUNDLE_DEFAULT_TIERS);
    setAppliesToPages(['all-optin']);
    setTargetContentScope('all');
    setTargetProductIds([]);
    setMinOrderSubtotal(0);
    setMinItemCount(1);
    setRequiredCategory('all');
    setFreeShipping(false);
    setAllowStacking(false);
    setEmailTemplateId('tpl-onetime-signup-code');
    setDescription('');
  };

  const handleLoadPartyBundleTemplate = () => {
    setName('Party Bundle Tiered Signup Code (Up to $20 Off)');
    setCodePrefix('PARTY20');
    setIsTiered(true);
    setDiscountTiers(PARTY_BUNDLE_DEFAULT_TIERS);
    setDiscountType('flat');
    setDiscountValue(20);
    setAppliesToPages(['party-kit']);
    setTargetContentScope('party_bundle');
    setMinOrderSubtotal(0);
    setMinItemCount(2);
    setFreeShipping(true);
    setAllowStacking(false);
    setEmailTemplateId('tpl-onetime-signup-code');
    setDescription(
      'Up to $20.00 OFF Party Adventure Kits based on how many items you choose (2 items: $5 off · 3 items: $10 off · 4 items: $15 off · 5+ items: $20 off)'
    );
    showNotice('info', 'Loaded Party Bundle Tiered Preset (2 items=$5, 3=$10, 4=$15, 5+=$20 off)!');
  };

  const handleEditCampaign = (camp: OneTimeCodeCampaign) => {
    setEditingId(camp.id);
    setName(camp.name);
    setCodePrefix(camp.codePrefix);
    setDiscountType(camp.discountType);
    setDiscountValue(camp.discountValue);
    setIsTiered(Boolean(camp.isTiered));
    setDiscountTiers(
      Array.isArray(camp.discountTiers) && camp.discountTiers.length > 0
        ? camp.discountTiers
        : PARTY_BUNDLE_DEFAULT_TIERS
    );
    setAppliesToPages(
      Array.isArray(camp.appliesToPages) && camp.appliesToPages.length > 0
        ? camp.appliesToPages
        : ['all-optin']
    );
    setTargetContentScope(camp.targetContentScope || 'all');
    setTargetProductIds((camp.targetProductIds || []).map(String));
    setMinOrderSubtotal(camp.minOrderSubtotal || 0);
    setMinItemCount(camp.minItemCount || 1);
    setRequiredCategory(camp.requiredCategory || 'all');
    setFreeShipping(Boolean(camp.freeShipping));
    setAllowStacking(Boolean(camp.allowStacking));
    setEmailTemplateId(camp.emailTemplateId || 'tpl-onetime-signup-code');
    setDescription(camp.description || '');
  };

  const handleTogglePageOption = (pageId: string) => {
    setAppliesToPages(prev => {
      if (prev.includes(pageId)) {
        const next = prev.filter(p => p !== pageId);
        return next.length > 0 ? next : ['all-optin'];
      }
      return [...prev, pageId];
    });
  };

  const handleAddTierRow = () => {
    const highestItems =
      discountTiers.length > 0 ? Math.max(...discountTiers.map(t => t.minItems)) : 1;
    const highestVal =
      discountTiers.length > 0 ? Math.max(...discountTiers.map(t => t.discountValue)) : 0;
    const nextItems = highestItems + 1;
    const nextVal = highestVal + 5;
    setDiscountTiers(prev => [
      ...prev,
      {
        id: `tier-${Date.now()}`,
        minItems: nextItems,
        minSubtotal: 0,
        discountType: 'flat',
        discountValue: nextVal,
        freeShipping: nextItems >= 4,
        label: `${nextItems}+ Items Chosen — $${nextVal}.00 Off`,
      },
    ]);
  };

  const handleUpdateTierRow = (id: string, updates: Partial<OneTimeDiscountTier>) => {
    setDiscountTiers(prev =>
      prev.map(t => {
        if (t.id !== id) return t;
        const merged = { ...t, ...updates };
        const valText =
          merged.discountType === 'percent'
            ? `${merged.discountValue}% Off`
            : `$${Number(merged.discountValue).toFixed(2)} Off`;
        merged.label = `${merged.minItems}+ Items Chosen — ${valText}${
          merged.freeShipping ? ' + Free Shipping' : ''
        }`;
        return merged;
      })
    );
  };

  const handleRemoveTierRow = (id: string) => {
    if (discountTiers.length <= 1) return;
    setDiscountTiers(prev => prev.filter(t => t.id !== id));
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPrefix = codePrefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleanName || !cleanPrefix) {
      showNotice('error', 'Please provide both a Promotion Name and a Code Prefix (e.g. PARTY20).');
      return;
    }

    const sortedTiers = isTiered
      ? [...discountTiers].sort((a, b) => a.minItems - b.minItems)
      : undefined;
    const maxTierVal =
      sortedTiers && sortedTiers.length > 0
        ? sortedTiers[sortedTiers.length - 1].discountValue
        : Number(discountValue) || 0;
    const maxTierType =
      sortedTiers && sortedTiers.length > 0
        ? sortedTiers[sortedTiers.length - 1].discountType
        : discountType;
    const lowestTierMinItems =
      sortedTiers && sortedTiers.length > 0
        ? sortedTiers[0].minItems
        : Math.max(1, Number(minItemCount) || 1);

    const resolvedProductNames =
      targetContentScope === 'specific_products' && targetProductIds.length > 0
        ? availableProducts
            .filter(p => targetProductIds.includes(String(p.id)))
            .map(p => p.name)
        : undefined;

    const existing = editingId ? campaigns.find(c => c.id === editingId) : null;
    const newCampaign: OneTimeCodeCampaign = {
      id: existing ? existing.id : `camp-${Date.now()}`,
      name: cleanName,
      codePrefix: cleanPrefix,
      discountType: maxTierType,
      discountValue: maxTierVal,
      isTiered,
      discountTiers: sortedTiers,
      appliesToPages: appliesToPages.length > 0 ? appliesToPages : ['all-optin'],
      targetContentScope,
      targetProductIds: targetContentScope === 'specific_products' ? targetProductIds : undefined,
      targetProductNames: resolvedProductNames,
      minOrderSubtotal: Number(minOrderSubtotal) || 0,
      minItemCount: lowestTierMinItems,
      requiredCategory: targetContentScope === 'category' ? requiredCategory : 'all',
      freeShipping,
      allowStacking,
      emailTemplateId: emailTemplateId || 'tpl-onetime-signup-code',
      description:
        description.trim() ||
        (isTiered && sortedTiers
          ? `Up to ${maxTierType === 'percent' ? `${maxTierVal}%` : `$${maxTierVal}`} off based on items chosen (${formatTierBreakdownText(sortedTiers)})`
          : `${discountType === 'percent' ? `${discountValue}% off` : `$${discountValue} off`} — Single-use signup code`),
      isActive: existing ? existing.isActive : true,
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
    };

    const updated = editingId
      ? campaigns.map(c => (c.id === editingId ? newCampaign : c))
      : [newCampaign, ...campaigns];

    setCampaigns(updated);
    await saveOneTimeCampaignsToFirestore(updated);
    showNotice(
      'success',
      editingId
        ? `Updated One-Time Code Campaign "${cleanName}"!`
        : `Created One-Time Code Campaign "${cleanName}"!`
    );
    resetCampaignForm();
  };

  const handleToggleCampaignActive = async (camp: OneTimeCodeCampaign) => {
    const updated = campaigns.map(c => (c.id === camp.id ? { ...c, isActive: !c.isActive } : c));
    setCampaigns(updated);
    await saveOneTimeCampaignsToFirestore(updated);
    showNotice('info', `${camp.name} is now ${!camp.isActive ? 'Active' : 'Paused'}.`);
  };

  const handleDeleteCampaign = async (id: string) => {
    const target = campaigns.find(c => c.id === id);
    const updated = campaigns.filter(c => c.id !== id);
    setCampaigns(updated);
    await saveOneTimeCampaignsToFirestore(updated);
    if (editingId === id) resetCampaignForm();
    showNotice('info', `Deleted campaign "${target?.name || id}".`);
  };

  const handleIssueTestOrManualCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim() || !testEmail.includes('@')) {
      showNotice('error', 'Enter a valid subscriber email address to generate & email a one-time code.');
      return;
    }
    setIssuingTestCode(true);
    try {
      const result = await issueOneTimeSignupCode({
        email: testEmail.trim(),
        name: testName.trim() || undefined,
        campaignId: testCampaignId,
        source: 'Admin Manual / Test Dispatch',
      });

      const refreshed = await loadOneTimeCodesFromFirestore();
      setCodes(refreshed);

      if (result.alreadyIssued) {
        showNotice('error', result.message);
      } else if (result.success) {
        showNotice('success', result.message);
        setTestEmail('');
        setTestName('');
      } else {
        showNotice('error', result.message);
      }
    } finally {
      setIssuingTestCode(false);
    }
  };

  const handleResendEmail = async (code: string) => {
    setResendingCode(code);
    try {
      const res = await resendOneTimeCodeEmail(code);
      const refreshed = await loadOneTimeCodesFromFirestore();
      setCodes(refreshed);
      showNotice(res.success ? 'success' : 'error', res.message);
    } finally {
      setResendingCode(null);
    }
  };

  const handleToggleRevoke = async (record: OneTimeGeneratedCode) => {
    if (record.status === 'used') {
      showNotice(
        'error',
        `Code ${record.code} has already been used on Order #${record.orderId || 'completed'} and cannot be reactivated.`
      );
      return;
    }
    const nextStatus = record.status === 'revoked' ? 'unused' : 'revoked';
    await setOneTimeCodeStatus(record.code, nextStatus);
    const refreshed = await loadOneTimeCodesFromFirestore();
    setCodes(refreshed);
    showNotice(
      'info',
      nextStatus === 'revoked'
        ? `Deactivated code ${record.code} (${record.recipientEmail}).`
        : `Re-activated unused code ${record.code} (${record.recipientEmail}).`
    );
  };

  const filteredCodes = useMemo(() => {
    return codes.filter(c => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (campaignFilter !== 'all' && c.campaignId !== campaignFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = c.code.toLowerCase().includes(q);
        const matchEmail = c.recipientEmail.toLowerCase().includes(q);
        const matchCamp = c.campaignName.toLowerCase().includes(q);
        const matchOrder = (c.orderId || '').toLowerCase().includes(q);
        return matchCode || matchEmail || matchCamp || matchOrder;
      }
      return true;
    });
  }, [codes, statusFilter, campaignFilter, searchQuery]);

  const stats = useMemo(() => {
    const activeCampaigns = campaigns.filter(c => c.isActive).length;
    const totalGenerated = codes.length;
    const unusedActive = codes.filter(c => c.status === 'unused' && c.isActive).length;
    const usedRedeemed = codes.filter(c => c.status === 'used').length;
    return { activeCampaigns, totalGenerated, unusedActive, usedRedeemed };
  }, [campaigns, codes]);

  const getPageLabel = (pageId: string) => {
    const found = pageOptions.find(p => p.id === pageId);
    return found ? found.label : pageId;
  };

  return (
    <div className="space-y-8">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 shadow-lg ${
            toast.type === 'success'
              ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200'
              : toast.type === 'error'
              ? 'bg-rose-950/80 border-rose-500/40 text-rose-200'
              : 'bg-indigo-950/80 border-indigo-500/40 text-indigo-200'
          }`}
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : toast.type === 'error' ? (
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
            ) : (
              <Sparkles className="w-5 h-5 text-indigo-400 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-xs uppercase tracking-wider opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header & Architecture Banner */}
      <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
              <KeyRound className="w-3.5 h-3.5" /> Single-Use Signup Code Engine & Tiered Bundle Rules
            </div>
            <h3 className="text-xl font-bold text-white">
              One-Time Generated Landing Page Discount Codes
            </h3>
            <p className="text-sm text-slate-300 mt-1 max-w-3xl">
              Generate collision-free, single-use discount codes when visitors sign up on targeted pages, forms, newsletter widgets, or the <strong>Party Adventure Kit Builder</strong>. Configure single-rate discounts or <strong>multi-step item tiers</strong> (e.g. Party Bundle up to $20 off based on how many items they choose).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenEmailBuilder && (
              <button
                type="button"
                onClick={onOpenEmailBuilder}
                className="px-4 py-2.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Mail className="w-4 h-4" /> Open Email Templates & Logs
              </button>
            )}
            <button
              type="button"
              onClick={refreshAll}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2 transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Sync Database
            </button>
          </div>
        </div>

        {/* 4 Rule Safeguard Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-800">
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5">
            <div className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" /> 1. Page & Content Targeting
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Choose which pages (e.g. Party Adventure Kit, Homepage, Seasonal Vault) and product scopes each code applies to.
            </p>
          </div>
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5">
            <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" /> 2. Item-Count Tier Scaling
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Scale rewards by how many items the customer chooses (e.g. 2 items = $5 off up to 5+ items = $20 off).
            </p>
          </div>
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5">
            <div className="text-xs font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> 3. Email-Locked & Single-Use
            </div>
            <p className="text-xs text-slate-400 mt-1">
              1 code per email per promotion. Checkout requires the matching signup email and deactivates the code after use.
            </p>
          </div>
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5">
            <div className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> 4. Bound Email Template
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Injects <code className="text-amber-300">{'{{perk.code}}'}</code> and the full tier breakdown into the chosen Email Template.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
            Active Signup Promotions
          </span>
          <div className="text-2xl font-black text-white mt-1 font-mono">{stats.activeCampaigns}</div>
          <span className="text-[11px] text-slate-500">Single-rate & tiered campaigns</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
            Total Codes Generated
          </span>
          <div className="text-2xl font-black text-amber-400 mt-1 font-mono">{stats.totalGenerated}</div>
          <span className="text-[11px] text-slate-500">Collision-free database records</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
            Unused & Active Codes
          </span>
          <div className="text-2xl font-black text-emerald-400 mt-1 font-mono">{stats.unusedActive}</div>
          <span className="text-[11px] text-slate-500">Locked to subscriber emails</span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
            Redeemed & Deactivated
          </span>
          <div className="text-2xl font-black text-sky-400 mt-1 font-mono">{stats.usedRedeemed}</div>
          <span className="text-[11px] text-slate-500">Auto-deactivated after checkout</span>
        </div>
      </div>

      {/* Campaign Builder + Campaigns List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Create / Edit One-Time Code Promotion Campaign */}
        <form
          onSubmit={handleSaveCampaign}
          className="xl:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6 self-start"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
            <div>
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                {editingId ? (
                  <>
                    <Edit3 className="w-4 h-4 text-amber-400" /> Edit One-Time Code Promotion
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-amber-400" /> Create One-Time Code Promotion
                  </>
                )}
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Configure code prefix, target page/content, single or tiered item-count discounts, and email template.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadPartyBundleTemplate}
                className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-all"
                title="Pre-fill with the Party Bundle Tiered $5-$20 Off setup"
              >
                <Users className="w-3.5 h-3.5" /> Load Party Bundle Preset ($20 Max)
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetCampaignForm}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* STEP 1: Promotion Name & Prefix */}
          <div className="space-y-3">
            <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <span>Step 1 · Promotion Identity & Code Prefix</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Promotion Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Party Bundle Tiered Code (Up to $20 Off)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Code Prefix *
                </label>
                <input
                  type="text"
                  value={codePrefix}
                  onChange={e => setCodePrefix(e.target.value.toUpperCase())}
                  placeholder="e.g. PARTY20"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono text-amber-300 focus:border-amber-500 outline-none"
                  required
                />
                <span className="text-[10px] text-slate-500">
                  Generates unique code: <code className="text-slate-300">{codePrefix || 'PARTY20'}-8X4K2P</code>
                </span>
              </div>
            </div>
          </div>

          {/* STEP 2: Content & Page Assignment */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Step 2 · Choose Which Content / Page & Products It Applies To</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {appliesToPages.length} page{appliesToPages.length === 1 ? '' : 's'} selected
              </span>
            </div>

            {/* Target Pages / Content Selection Grid */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-2">
                Which Website Page(s) or Sections Does This Promotion Apply To?
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {pageOptions.map(page => {
                  const selected = appliesToPages.includes(page.id);
                  return (
                    <label
                      key={page.id}
                      onClick={() => handleTogglePageOption(page.id)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex items-start gap-2.5 ${
                        selected
                          ? 'bg-sky-500/15 border-sky-500/50 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => {}}
                        className="mt-0.5 rounded border-slate-700 text-sky-500 focus:ring-sky-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{page.label}</span>
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 shrink-0">
                            {page.path}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{page.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Eligible Cart / Product Scope at Checkout */}
            <div className="pt-2 border-t border-slate-800/80 space-y-3">
              <label className="block text-xs font-bold text-slate-300">
                What Cart Items / Content Does the Discount Apply To at Checkout?
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'all', label: 'All Store Items', desc: 'Entire catalog' },
                  { id: 'party_bundle', label: 'Party Bundle / Kit', desc: 'Multi-item party gear' },
                  { id: 'category', label: 'Specific Category', desc: 'Apparel, Mugs, etc.' },
                  { id: 'specific_products', label: 'Select Products', desc: 'Handpicked items' },
                ].map(scope => (
                  <button
                    key={scope.id}
                    type="button"
                    onClick={() => setTargetContentScope(scope.id as any)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      targetContentScope === scope.id
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{scope.label}</div>
                    <div className="text-[10px] opacity-75 mt-0.5">{scope.desc}</div>
                  </button>
                ))}
              </div>

              {targetContentScope === 'category' && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Select Required Product Category
                  </label>
                  <select
                    value={requiredCategory}
                    onChange={e => setRequiredCategory(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 outline-none"
                  >
                    <option value="apparel">Apparel & Cloaks Only</option>
                    <option value="drinkware">Tavern Drinkware & Mugs Only</option>
                    <option value="accessories">Bags of Holding & Accessories Only</option>
                    <option value="all">All Categories</option>
                  </select>
                </div>
              )}

              {targetContentScope === 'specific_products' && availableProducts.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    Select Eligible Catalog Products ({targetProductIds.length} selected)
                  </label>
                  <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-lg bg-slate-900 border border-slate-800">
                    {availableProducts.map(prod => {
                      const pid = String(prod.id);
                      const checked = targetProductIds.includes(pid);
                      return (
                        <label
                          key={pid}
                          className={`flex items-center gap-2 p-1.5 rounded text-xs cursor-pointer ${
                            checked ? 'bg-amber-500/20 text-amber-200 font-bold' : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setTargetProductIds(prev =>
                                prev.includes(pid) ? prev.filter(i => i !== pid) : [...prev, pid]
                              )
                            }
                            className="rounded border-slate-700 text-amber-500"
                          />
                          <span className="truncate">{prod.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* STEP 3: Discount Mode — Standard Single Discount vs Tiered by Item Count */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Step 3 · Discount Structure (Single Rate vs. Item-Count Tiers)</span>
              </div>

              {/* Mode Switch */}
              <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsTiered(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    !isTiered
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Single Discount
                </button>
                <button
                  type="button"
                  onClick={() => setIsTiered(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                    isTiered
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Zap className="w-3 h-3" /> Tiered by Item Count
                </button>
              </div>
            </div>

            {!isTiered ? (
              /* Standard Single Discount Mode */
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Type
                  </label>
                  <select
                    value={discountType}
                    onChange={e => setDiscountType(e.target.value as 'percent' | 'flat')}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 outline-none"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat">Flat ($)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Amount ({discountType === 'percent' ? '%' : '$'})
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    value={discountValue}
                    onChange={e => setDiscountValue(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono text-white focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Min Spend ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={minOrderSubtotal}
                    onChange={e => setMinOrderSubtotal(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono text-white focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    Min Items
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minItemCount}
                    onChange={e => setMinItemCount(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono text-white focus:border-amber-500 outline-none"
                  />
                </div>
              </div>
            ) : (
              /* Tiered Item-Count Discount Builder (e.g. Party Bundle Up to $20 Off) */
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-300">
                      Multi-Tier Volume / Party Bundle Discount Ladder
                    </div>
                    <p className="text-[11px] text-slate-300">
                      Checkout automatically detects how many items the customer has chosen and applies their highest unlocked tier!
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDiscountTiers(PARTY_BUNDLE_DEFAULT_TIERS)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold"
                    >
                      Reset to $5/$10/$15/$20 Tiers
                    </button>
                    <button
                      type="button"
                      onClick={handleAddTierRow}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Tier
                    </button>
                  </div>
                </div>

                {/* Tier Rows */}
                <div className="space-y-2">
                  {[...discountTiers]
                    .sort((a, b) => a.minItems - b.minItems)
                    .map((tier, idx) => (
                      <div
                        key={tier.id}
                        className="grid grid-cols-12 gap-2 items-center bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs"
                      >
                        <div className="col-span-3">
                          <label className="block text-[10px] text-slate-400 font-bold uppercase">
                            Tier {idx + 1}: Min Items
                          </label>
                          <div className="flex items-center gap-1 mt-0.5">
                            <input
                              type="number"
                              min={1}
                              value={tier.minItems}
                              onChange={e =>
                                handleUpdateTierRow(tier.id, {
                                  minItems: Math.max(1, Number(e.target.value)),
                                })
                              }
                              className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono font-bold text-white"
                            />
                            <span className="text-[11px] text-slate-400">items</span>
                          </div>
                        </div>

                        <div className="col-span-3">
                          <label className="block text-[10px] text-slate-400 font-bold uppercase">
                            Discount Type
                          </label>
                          <select
                            value={tier.discountType}
                            onChange={e =>
                              handleUpdateTierRow(tier.id, {
                                discountType: e.target.value as 'flat' | 'percent',
                              })
                            }
                            className="w-full mt-0.5 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white"
                          >
                            <option value="flat">Flat ($ Off)</option>
                            <option value="percent">Percent (% Off)</option>
                          </select>
                        </div>

                        <div className="col-span-3">
                          <label className="block text-[10px] text-slate-400 font-bold uppercase">
                            Reward ({tier.discountType === 'percent' ? '%' : '$'})
                          </label>
                          <input
                            type="number"
                            min={1}
                            step="0.5"
                            value={tier.discountValue}
                            onChange={e =>
                              handleUpdateTierRow(tier.id, {
                                discountValue: Math.max(1, Number(e.target.value)),
                              })
                            }
                            className="w-full mt-0.5 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono font-bold text-emerald-400"
                          />
                        </div>

                        <div className="col-span-2 flex flex-col justify-center">
                          <label className="text-[10px] text-slate-400 font-bold uppercase">
                            Free Ship
                          </label>
                          <label className="inline-flex items-center gap-1 mt-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(tier.freeShipping)}
                              onChange={e =>
                                handleUpdateTierRow(tier.id, { freeShipping: e.target.checked })
                              }
                              className="rounded border-slate-700 text-emerald-500"
                            />
                            <span className="text-[10px] text-slate-300">Yes</span>
                          </label>
                        </div>

                        <div className="col-span-1 text-right">
                          {discountTiers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTierRow(tier.id)}
                              className="p-1.5 rounded bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300"
                              title="Remove Tier"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>

                {/* Live Tier Summary Bar */}
                <div className="p-3 rounded-xl bg-slate-900/90 border border-amber-500/30 text-xs text-amber-200 flex items-center justify-between gap-2">
                  <span className="font-bold">Active Tier Ladder Preview:</span>
                  <span className="font-mono text-[11px] text-amber-300">
                    {formatTierBreakdownText(discountTiers)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* STEP 4: Bound Email Template & Stacking Policy */}
          <div className="space-y-3">
            <div className="text-[11px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" />
              <span>Step 4 · Bound Email Template & Promotion Stacking Policy</span>
            </div>

            <div className="bg-indigo-950/30 border border-indigo-500/30 rounded-xl p-3.5 space-y-2">
              <label className="block text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" /> Linked Email Template (Sent on Signup) *
              </label>
              <select
                value={emailTemplateId}
                onChange={e => setEmailTemplateId(e.target.value)}
                className="w-full bg-slate-950 border border-indigo-500/40 rounded-lg px-3 py-2 text-sm text-white focus:border-indigo-400 outline-none"
              >
                {availableTemplates.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.id})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Injects <code className="text-amber-300">{'{{perk.code}}'}</code>,{' '}
                <code className="text-amber-300">{'{{discount_code}}'}</code>, and the full tier breakdown into{' '}
                <code className="text-amber-300">{'{{perk.description}}'}</code>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer bg-slate-950/60 border border-slate-800 p-3 rounded-xl">
                <input
                  type="checkbox"
                  checked={allowStacking}
                  onChange={e => setAllowStacking(e.target.checked)}
                  className="mt-0.5 rounded border-slate-700 text-amber-500 focus:ring-amber-500"
                />
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-amber-400" /> Allow Stacking
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Default off: promotions don&apos;t stack unless checked. Customer Tag discounts always apply.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer bg-slate-950/60 border border-slate-800 p-3 rounded-xl">
                <input
                  type="checkbox"
                  checked={freeShipping}
                  onChange={e => setFreeShipping(e.target.checked)}
                  className="mt-0.5 rounded border-slate-700 text-amber-500 focus:ring-amber-500"
                />
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-emerald-400" /> Include Free Shipping
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Unlocks free standard shipping when this code is applied.
                  </p>
                </div>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Customer-Facing Description (Optional Override)
              </label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Auto-generated from your single discount or item tier rules if left blank"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-amber-500 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-500/20"
          >
            {editingId ? (
              <>
                <CheckCircle2 className="w-4 h-4" /> Save One-Time Promotion Changes
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" /> Create One-Time Code Promotion
              </>
            )}
          </button>
        </form>

        {/* Right: Active Campaigns List + Test / Manual Code Dispatcher */}
        <div className="xl:col-span-6 space-y-6">
          {/* Active Campaigns Cards */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-white">
                  Configured One-Time Code Promotions ({campaigns.length})
                </h4>
                <p className="text-xs text-slate-400">
                  Each promotion shows its assigned pages/content, item-count tier structure, and bound email template.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {campaigns.map(camp => {
                const tplName =
                  availableTemplates.find(t => t.id === camp.emailTemplateId)?.name || camp.emailTemplateId;
                const issuedCount = codes.filter(c => c.campaignId === camp.id).length;
                const usedCount = codes.filter(c => c.campaignId === camp.id && c.status === 'used').length;
                const pageIds =
                  Array.isArray(camp.appliesToPages) && camp.appliesToPages.length > 0
                    ? camp.appliesToPages
                    : ['all-optin'];

                return (
                  <div
                    key={camp.id}
                    className={`p-4 rounded-xl border transition-all ${
                      camp.isActive
                        ? 'bg-slate-950/80 border-slate-800 hover:border-amber-500/40'
                        : 'bg-slate-950/40 border-slate-800/50 opacity-60'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">{camp.name}</span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 font-mono text-xs font-bold text-amber-300">
                            {camp.codePrefix}-XXXXXX
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
                            {formatCampaignRewardSummary(camp)}
                          </span>
                          {camp.allowStacking ? (
                            <span className="px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-[11px] font-bold text-indigo-300">
                              Stackable
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-semibold text-slate-400">
                              Non-Stacking
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-400">{camp.description}</p>

                        {/* Tier Ladder Pill Breakdown if Tiered */}
                        {camp.isTiered && camp.discountTiers && camp.discountTiers.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 mr-1">
                              Item Tiers:
                            </span>
                            {[...camp.discountTiers]
                              .sort((a, b) => a.minItems - b.minItems)
                              .map(t => (
                                <span
                                  key={t.id}
                                  className="px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-500/30 text-[11px] font-mono text-emerald-200"
                                >
                                  {t.minItems}+ items →{' '}
                                  {t.discountType === 'percent' ? `${t.discountValue}%` : `$${t.discountValue}`} off
                                  {t.freeShipping ? ' + Free Ship' : ''}
                                </span>
                              ))}
                          </div>
                        )}

                        {/* Applied Content / Pages Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 mr-1">
                            Applies To:
                          </span>
                          {pageIds.map(pid => (
                            <span
                              key={pid}
                              className="px-2 py-0.5 rounded-md bg-sky-950/60 border border-sky-500/30 text-[11px] text-sky-200 font-medium"
                            >
                              {getPageLabel(pid)}
                            </span>
                          ))}
                          {camp.targetContentScope === 'party_bundle' && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-950/60 border border-amber-500/30 text-[11px] text-amber-200 font-medium">
                              Scope: Party Bundle Items
                            </span>
                          )}
                          {camp.targetContentScope === 'category' && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-950/60 border border-amber-500/30 text-[11px] text-amber-200 font-medium">
                              Category: {camp.requiredCategory}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1 text-indigo-300 font-medium">
                            <Mail className="w-3 h-3" /> Template: {tplName}
                          </span>
                          <span>•</span>
                          <span>
                            Issued: <strong className="text-white font-mono">{issuedCount}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            Redeemed: <strong className="text-emerald-400 font-mono">{usedCount}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleCampaignActive(camp)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                            camp.isActive
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-800 border-slate-700 text-slate-400'
                          }`}
                        >
                          {camp.isActive ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditCampaign(camp)}
                          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                          title="Edit Promotion, Pages & Tiers"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCampaign(camp.id)}
                          className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300"
                          title="Delete Campaign"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Test / Manual Signup Code Generator & Deduplication Tester */}
          <form
            onSubmit={handleIssueTestOrManualCode}
            className="bg-slate-900 border border-indigo-500/30 rounded-2xl p-6 space-y-4"
          >
            <div>
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-indigo-400" /> Test or Manually Issue a One-Time Signup Code
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Simulate a landing page or Party Bundle signup. Enter the same email twice for the same promotion to verify duplicate blocking.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                  Subscriber Email *
                </label>
                <input
                  type="email"
                  value={testEmail}
                  onChange={e => setTestEmail(e.target.value)}
                  placeholder="adventurer@example.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                  Subscriber Name
                </label>
                <input
                  type="text"
                  value={testName}
                  onChange={e => setTestName(e.target.value)}
                  placeholder="Optional Name"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                  Promotion Campaign
                </label>
                <select
                  value={testCampaignId}
                  onChange={e => setTestCampaignId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none"
                >
                  {campaigns.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.codePrefix})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={issuingTestCode}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                {issuingTestCode ? 'Generating & Emailing Code...' : 'Generate & Email One-Time Code'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Generated Codes & Redemption Database Ledger */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h4 className="text-base font-bold text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-400" /> One-Time Generated Codes & Redemption Database ({filteredCodes.length})
            </h4>
            <p className="text-xs text-slate-400">
              Every generated code is logged below. Once redeemed by the matching email at checkout, its status automatically transitions to <strong>Used / Inactive</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search code, email, or order..."
                className="bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-amber-500 outline-none w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="unused">Unused / Active</option>
              <option value="used">Used / Inactive</option>
              <option value="revoked">Revoked</option>
            </select>

            <select
              value={campaignFilter}
              onChange={e => setCampaignFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-500 outline-none"
            >
              <option value="all">All Promotions</option>
              {campaigns.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/90 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Generated Code</th>
                <th className="py-3 px-4">Locked Signup Email</th>
                <th className="py-3 px-4">Promotion, Pages & Tiers</th>
                <th className="py-3 px-4">Bound Email Template</th>
                <th className="py-3 px-4">Status & Checkout Redemption</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {filteredCodes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No generated one-time discount codes match the current filter. Use the test generator above or submit an opt-in landing page signup form!
                  </td>
                </tr>
              ) : (
                filteredCodes.map(record => (
                  <tr key={record.code} className="hover:bg-slate-950/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono font-black text-sm px-2.5 py-1 rounded-lg border ${
                            record.status === 'unused' && record.isActive
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-500 line-through'
                          }`}
                        >
                          {record.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(record.code);
                            showNotice('info', `Copied ${record.code} to clipboard.`);
                          }}
                          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300"
                          title="Copy Code"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Issued {new Date(record.createdAt).toLocaleString()}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{record.recipientEmail}</div>
                      <div className="text-[11px] text-slate-400">
                        Source: <span className="text-slate-300">{record.source}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-200">{record.campaignName}</div>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="text-emerald-400 font-mono font-bold">
                          {formatCampaignRewardSummary(record)}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          • {record.allowStacking ? 'Stackable' : 'Non-Stacking'}
                        </span>
                      </div>
                      {record.isTiered && record.discountTiers?.length ? (
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {formatTierBreakdownText(record.discountTiers)}
                        </div>
                      ) : null}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-indigo-300 font-medium flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>{record.emailTemplateName || record.emailTemplateId}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {record.emailSent
                          ? `Sent ${record.emailSentAt ? new Date(record.emailSentAt).toLocaleTimeString() : ''}`
                          : 'Pending'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {record.status === 'unused' && record.isActive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Unused / Active
                        </span>
                      ) : record.status === 'used' ? (
                        <div>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold text-xs">
                            <Lock className="w-3.5 h-3.5" /> Used / Inactive
                          </span>
                          <div className="text-[11px] text-slate-400 mt-1">
                            By <strong className="text-slate-200">{record.usedByEmail || record.recipientEmail}</strong>
                            {record.orderId ? ` · Order #${record.orderId.slice(0, 8)}` : ''}
                            {record.usedAt ? ` · ${new Date(record.usedAt).toLocaleString()}` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold text-xs">
                          <XCircle className="w-3.5 h-3.5" /> Revoked / Inactive
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={resendingCode === record.code}
                          onClick={() => handleResendEmail(record.code)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-950/80 border border-slate-700 hover:border-indigo-500/40 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition-all"
                          title="Resend Bound Email Template with Code"
                        >
                          <Send className="w-3 h-3 text-indigo-400" />
                          {resendingCode === record.code ? 'Sending...' : 'Resend Email'}
                        </button>

                        {record.status !== 'used' && (
                          <button
                            type="button"
                            onClick={() => handleToggleRevoke(record)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all ${
                              record.status === 'revoked'
                                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                                : 'bg-rose-950/40 border-rose-500/30 text-rose-300 hover:bg-rose-950/70'
                            }`}
                          >
                            {record.status === 'revoked' ? 'Reactivate' : 'Deactivate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
