import React, { useState, useEffect, Suspense } from 'react';
import { auth } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Check, 
  Trash2, 
  Search, 
  Filter, 
  ShieldCheck, 
  Image as ImageIcon, 
  Users, 
  Award, 
  Maximize2, 
  X, 
  RefreshCw,
  Activity, 
  ExternalLink,
  Star,
  Sparkles,
  ShieldAlert,
  CheckSquare,
  Square,
  ArrowRight,
  Coins,
  Pencil,
  Edit3,
  Save,
  Tag,
  Percent,
  Calendar,
  DollarSign,
  PlusCircle,
  Target,
  Share2,
  Palette,
  FileText,
  Package,
  Copy,
  Zap,
  CheckCircle2,
  Layers,
  Lock,
  Key,
  Banknote,
  SearchCheck,
  Mail,
  Gift,
  Upload,
  Camera,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MessageSquare,
  ImageOff,
  Truck,
  Crown,
  AlertTriangle,
  Eye,
  EyeOff,
  ToggleLeft,
  ToggleRight,
  Pause,
  Bell,
  ArrowLeft,
  GripVertical,
  Pin,
  PinOff,
  RotateCcw,
  SlidersHorizontal,
  Compass,
  FolderKanban,
  Globe,
  UserCheck,
  Ruler,
  FlaskConical
} from 'lucide-react';
import { doc, updateDoc, deleteDoc, collection, getDocs, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { cn } from '../lib/utils';
import { getLocalDisabledProductIds, getLocalHiddenProductIds, setProductVisibilityStatus, subscribeToItemVisibility } from '../lib/catalogVisibility';
import { DEFAULT_FORGE_COUPONS, ForgeCoupon, getDeletedCouponCodes, addDeletedCouponCode, clearDeletedCouponCode } from '../data/defaultCoupons';
import AdminProductPricingModal from './AdminProductPricingModal';
import AdminPricingRulesManager from './AdminPricingRulesManager';
import AdminProviderSyncVerifier from './AdminProviderSyncVerifier';
import { 
  DEFAULT_PRICING_CONFIG, 
  subscribePricingConfig, 
  getEffectiveProductPrice 
} from '../lib/pricingService';
import { PricingRuleConfig, Product } from '../types';
import { getEffectiveProductThumbnail, getCustomProductImages, subscribeToCustomProductImages } from '../lib/productCustomImages';
import ProductImageManagerModal from './ProductImageManagerModal';
import { Brain } from 'lucide-react';

// Helper to dynamically import lazy React sub-modules with automatic retry & fallback recovery
function lazyWithRetry<T extends { default: React.ComponentType<any> }>(
  componentImport: () => Promise<T>,
  retries = 5,
  baseInterval = 600
): React.LazyExoticComponent<T['default']> {
  return React.lazy(() =>
    new Promise<T>((resolve, reject) => {
      const attempt = (remainingRetries: number) => {
        componentImport()
          .then((res) => {
            sessionStorage.removeItem('admin_chunk_retry_refreshed_at');
            sessionStorage.removeItem('admin_chunk_retry_refreshed');
            resolve(res);
          })
          .catch((error) => {
            if (remainingRetries <= 0) {
              console.warn('[AdminConsole lazyWithRetry] Failed after retries:', error);
              const lastRefresh = Number(sessionStorage.getItem('admin_chunk_retry_refreshed_at') || '0');
              const now = Date.now();
              if (!lastRefresh || now - lastRefresh > 30000) {
                sessionStorage.setItem('admin_chunk_retry_refreshed_at', String(now));
                sessionStorage.setItem('admin_chunk_retry_refreshed', 'true');
                window.location.reload();
                return;
              }
              reject(error);
              return;
            }
            const delay = Math.min(baseInterval * Math.pow(1.4, retries - remainingRetries), 3500);
            setTimeout(() => {
              attempt(remainingRetries - 1);
            }, delay);
          });
      };
      attempt(retries);
    })
  );
}

const AdminAffiliateManagement = lazyWithRetry(() => import('./AdminAffiliateManagement'));
const PageBuilder = lazyWithRetry(() => import('./PageBuilder'));
const FinanceDashboard = lazyWithRetry(() => import('./FinanceDashboard'));
const ClientManagement = lazyWithRetry(() => import('./ClientManagement'));
const AdminOrdersManagement = lazyWithRetry(() => import('./AdminOrdersManagement'));
const AnalyticsAdsDashboard = lazyWithRetry(() => import('./AnalyticsAdsDashboard'));
const SeoAuditDashboard = lazyWithRetry(() => import('./SeoAuditDashboard'));
const NewsletterAnalyticsDashboard = lazyWithRetry(() => import('./NewsletterAnalyticsDashboard'));
const AdminNewsletterEngine = lazyWithRetry(() => import('./AdminNewsletterEngine'));
const AdminEmailAutomationsHub = lazyWithRetry(() => import('./AdminEmailAutomationsHub'));
const AdminRoyaltyManagement = lazyWithRetry(() => import('./AdminRoyaltyManagement'));
const AdminSeasonalManager = lazyWithRetry(() => import('./AdminSeasonalManager'));
const AdminGalleryUploadModal = lazyWithRetry(() => import('./AdminGalleryUploadModal'));
const AdminSecurityAuditor = lazyWithRetry(() => import('./AdminSecurityAuditor'));
const AdminEmailManager = lazyWithRetry(() => import('./AdminEmailManager').then(m => ({ default: m.AdminEmailManager })));
const ReceiptEmailCustomizer = lazyWithRetry(() => import('./ReceiptEmailCustomizer'));
const AdminReviewModeration = lazyWithRetry(() => import('./AdminReviewModeration'));
const AdminFillerMediaManager = lazyWithRetry(() => import('./AdminFillerMediaManager'));
const AdminMediaLibrary = lazyWithRetry(() => import('./AdminMediaLibrary'));
const AdminImageOptimizer = lazyWithRetry(() => import('./AdminImageOptimizer'));
const AdminBlogComments = lazyWithRetry(() => import('./AdminBlogComments'));
const AdminAutoDiscounts = lazyWithRetry(() => import('./AdminAutoDiscounts'));
const AdminAiTrainer = lazyWithRetry(() => import('./AdminAiTrainer'));
const AdminRolesManagement = lazyWithRetry(() => import('./AdminRolesManagement'));
const DiscordNotificationManager = lazyWithRetry(() => import('./DiscordNotificationManager'));
const AdminSecretLinksManager = lazyWithRetry(() => import('./AdminSecretLinksManager'));
const AdminFormSubmissionsManager = lazyWithRetry(() => import('./AdminFormSubmissionsManager'));
const AdminSandboxManager = lazyWithRetry(() => import('./AdminSandboxManager'));
const AdminPhotoModels = lazyWithRetry(() => import('./AdminPhotoModels'));
const AdminEcommerceOperationsHub = lazyWithRetry(() => import('./AdminEcommerceOperationsHub'));
const AdminOneTimeCodes = lazyWithRetry(() => import('./AdminOneTimeCodes').then(m => ({ default: m.AdminOneTimeCodes })));

const AdminTabLoading = () => (
  <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 my-6 shadow-sm">
    <div className="w-10 h-10 rounded-full border-3 border-amber-500/20 border-t-amber-500 animate-spin mb-3" />
    <p className="text-xs uppercase tracking-widest font-black text-stone-500 font-sans">Loading Admin Module...</p>
  </div>
);

interface AdminModuleErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface AdminModuleErrorBoundaryState {
  hasError: boolean;
  error?: Error | null;
}

class AdminModuleErrorBoundary extends React.Component<AdminModuleErrorBoundaryProps, AdminModuleErrorBoundaryState> {
  constructor(props: AdminModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): AdminModuleErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn('[AdminModuleErrorBoundary] Caught sub-module error:', error, errorInfo);
  }

  reset = () => {
    sessionStorage.removeItem('admin_chunk_retry_refreshed');
    sessionStorage.removeItem('admin_chunk_retry_refreshed_at');
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 my-6 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-4">
            <RefreshCw className="w-6 h-6 animate-pulse" />
          </div>
          <h3 className="text-lg font-heading font-bold text-stone-900 dark:text-stone-100 mb-2">
            {this.props.fallbackTitle || 'Admin Tab Reconnecting'}
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400 max-w-md mb-5 leading-relaxed">
            This administration tab module was momentarily busy compiling or refreshing. Tap Reconnect to mount it now.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={this.reset}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs uppercase tracking-wider rounded-xl transition shadow flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reconnect Tab
            </button>
            <button
              onClick={() => {
                sessionStorage.removeItem('admin_chunk_retry_refreshed');
                sessionStorage.removeItem('admin_chunk_retry_refreshed_at');
                window.location.reload();
              }}
              className="px-4 py-2.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 font-medium text-xs rounded-xl transition cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}


interface Submission {
  id: string;
  userId: string;
  userDisplayName: string;
  userPhotoURL: string;
  imageUrl: string;
  caption: string;
  productName: string;
  status: 'pending' | 'approved' | 'rejected';
  earnedCredits: number;
  createdAt: any;
  featured?: boolean;
  rejectReason?: string;
  altText?: string;
  isFlagged?: boolean;
  safetyScore?: 'clean' | 'flagged' | 'rejected';
  safetyFlags?: string[];
  safetyDetails?: string;
  moderationNotes?: string;
}

interface AdminConsoleProps {
  submissions: Submission[];
  onRefresh: () => void;
  availableProducts?: any[];
  onRefreshProducts?: () => Promise<void> | void;
  gelatoError?: string | null;
  printifyError?: string | null;
  onNavigate?: (view: string, params?: any) => void;
  brandSettings?: any;
  onUpdateBranding?: (updated: any) => Promise<void> | void;
  pageLayouts?: any[];
  initialTab?: AdminTabId;
}

const REJECT_REASONS = [
  "Low Photo Quality / Motion Blur",
  "Incorrect Tagged Product (Off-Topic)",
  "Safety Guidelines / Inappropriate Theme",
  "Duplicate Photo Submission",
  "Other / Admin Discretion"
];

const POINTS_PRESETS = [50, 100, 200, 500];

export type AdminTabId = 'pending' | 'active' | 'rejected' | 'all' | 'products' | 'operations_hub' | 'photomodels' | 'secretlinks' | 'formsubmissions' | 'builder' | 'coupons' | 'finance' | 'orders' | 'clients' | 'roles' | 'analytics' | 'seo' | 'newsletter' | 'automations' | 'affiliates' | 'royalties' | 'seasonal' | 'security' | 'sandbox' | 'receipts' | 'reviews' | 'blogcomments' | 'fillermedia' | 'imageoptimizer' | 'aitraining' | 'notifications';

export const DEFAULT_ADMIN_TAB_ORDER: AdminTabId[] = [
  'pending',
  'active',
  'operations_hub',
  'secretlinks',
  'formsubmissions',
  'reviews',
  'blogcomments',
  'rejected',
  'all',
  'products',
  'photomodels',
  'fillermedia',
  'imageoptimizer',
  'builder',
  'coupons',
  'orders',
  'clients',
  'roles',
  'finance',
  'receipts',
  'notifications',
  'analytics',
  'seo',
  'newsletter',
  'automations',
  'affiliates',
  'royalties',
  'seasonal',
  'sandbox',
  'security',
  'aitraining'
];

export const DEFAULT_PINNED_TABS: AdminTabId[] = ['pending', 'active', 'coupons', 'sandbox', 'security'];

const getStoredTabOrder = (): AdminTabId[] => {
  try {
    const raw = localStorage.getItem('fantasy_forge_admin_tab_order');
    if (raw) {
      const parsed: AdminTabId[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed.filter(t => DEFAULT_ADMIN_TAB_ORDER.includes(t));
        const missing = DEFAULT_ADMIN_TAB_ORDER.filter(t => !valid.includes(t));
        return [...valid, ...missing];
      }
    }
  } catch (e) {
    // fallback
  }
  return DEFAULT_ADMIN_TAB_ORDER;
};

const getStoredPinnedTabs = (): AdminTabId[] => {
  try {
    const raw = localStorage.getItem('fantasy_forge_admin_pinned_tabs');
    if (raw) {
      const parsed: AdminTabId[] = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(t => DEFAULT_ADMIN_TAB_ORDER.includes(t));
      }
    }
  } catch (e) {
    // fallback
  }
  return DEFAULT_PINNED_TABS;
};

export default function AdminConsole({ 
  submissions, 
  onRefresh, 
  availableProducts = [], 
  onRefreshProducts,
  gelatoError,
  printifyError,
  onNavigate,
  brandSettings,
  onUpdateBranding,
  pageLayouts = [],
  initialTab
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTabId>(() => {
    if (initialTab) return initialTab;
    try {
      const saved = sessionStorage.getItem('fantasy_forge_admin_active_tab');
      if (saved) return saved as AdminTabId;
    } catch (_) {}
    return 'pending';
  });

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    try {
      sessionStorage.setItem('fantasy_forge_admin_active_tab', activeTab);
    } catch (_) {}
  }, [activeTab]);
  const [promoSubTab, setPromoSubTab] = useState<'autodiscounts' | 'coupons' | 'onetime'>('autodiscounts');

  useEffect(() => {
    const handleJumpToOneTime = () => {
      setActiveTab('coupons');
      setPromoSubTab('onetime');
    };
    window.addEventListener('admin-open-onetime-codes', handleJumpToOneTime);
    return () => window.removeEventListener('admin-open-onetime-codes', handleJumpToOneTime);
  }, []);
  const [tabCategoryFilter, setTabCategoryFilter] = useState<'all' | 'community' | 'operations' | 'marketing' | 'system'>('all');
  const [controlViewMode, setControlViewMode] = useState<'strip' | 'grid' | 'reorder'>('strip');
  const [tabOrder, setTabOrder] = useState<AdminTabId[]>(getStoredTabOrder);
  const [pinnedTabs, setPinnedTabs] = useState<AdminTabId[]>(getStoredPinnedTabs);
  const [moduleSearchQuery, setModuleSearchQuery] = useState('');
  const [draggedTabId, setDraggedTabId] = useState<AdminTabId | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<AdminTabId | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const handleMoveTab = (sourceId: AdminTabId, targetId: AdminTabId) => {
    if (sourceId === targetId) return;
    setTabOrder(prev => {
      const newOrder = [...prev];
      const sourceIdx = newOrder.indexOf(sourceId);
      const targetIdx = newOrder.indexOf(targetId);
      if (sourceIdx === -1 || targetIdx === -1) return prev;
      newOrder.splice(sourceIdx, 1);
      newOrder.splice(targetIdx, 0, sourceId);
      try {
        localStorage.setItem('fantasy_forge_admin_tab_order', JSON.stringify(newOrder));
      } catch (e) {}
      return newOrder;
    });
  };

  const shiftTabPosition = (tabId: AdminTabId, direction: 'left' | 'right', e?: React.MouseEvent) => {
    e?.stopPropagation();
    setTabOrder(prev => {
      const idx = prev.indexOf(tabId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const newOrder = [...prev];
      const [item] = newOrder.splice(idx, 1);
      newOrder.splice(targetIdx, 0, item);
      try {
        localStorage.setItem('fantasy_forge_admin_tab_order', JSON.stringify(newOrder));
      } catch (e) {}
      return newOrder;
    });
  };

  const togglePinTab = (tabId: AdminTabId, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPinnedTabs(prev => {
      const isPinned = prev.includes(tabId);
      const next = isPinned ? prev.filter(t => t !== tabId) : [...prev, tabId];
      try {
        localStorage.setItem('fantasy_forge_admin_pinned_tabs', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const resetTabOrder = () => {
    setTabOrder(DEFAULT_ADMIN_TAB_ORDER);
    try {
      localStorage.removeItem('fantasy_forge_admin_tab_order');
    } catch (e) {}
  };
  
  // Product syncing transition states
  const [syncingProducts, setSyncingProducts] = useState<Record<string | number, boolean>>({});
  const [syncStatuses, setSyncStatuses] = useState<Record<string | number, boolean>>({});
  const [dismissedGelatoNotice, setDismissedGelatoNotice] = useState(false);
  const [dismissedPrintifyNotice, setDismissedPrintifyNotice] = useState(false);
  const [isRecheckingCatalog, setIsRecheckingCatalog] = useState(false);

  // Zero-Cost AI Agent Watchdog & Marketing States
  const [aiAuditLoading, setAiAuditLoading] = useState(false);
  const [aiAuditReport, setAiAuditReport] = useState<any | null>(null);
  const [aiAuditCached, setAiAuditCached] = useState(false);
  const [showMarketingModal, setShowMarketingModal] = useState(false);
  const [marketingProduct, setMarketingProduct] = useState<any | null>(null);
  const [marketingType, setMarketingType] = useState<'social' | 'newsletter'>('social');
  const [marketingPromoCode, setMarketingPromoCode] = useState('FORGE10');
  const [marketingResult, setMarketingResult] = useState<string | null>(null);
  const [isGeneratingMarketing, setIsGeneratingMarketing] = useState(false);
  const [copiedMarketing, setCopiedMarketing] = useState(false);

  // Live Server Stripe Gateway Status & Quick Key Manager (Admin Only)
  const [stripeGatewayStatus, setStripeGatewayStatus] = useState<{
    configured: boolean;
    isRestrictedKey?: boolean;
    isInvalidPrefix?: boolean;
    isModeMismatch?: boolean;
    isAccountMismatch?: boolean;
    pubSnippet?: string | null;
    secSnippet?: string | null;
    pubMode?: string | null;
    secMode?: string | null;
    message?: string | null;
  } | null>(null);
  const [showAdminStripeKeyPanel, setShowAdminStripeKeyPanel] = useState(false);
  const [adminStripePubInput, setAdminStripePubInput] = useState('');
  const [adminStripeSecInput, setAdminStripeSecInput] = useState('');
  const [showAdminSecKey, setShowAdminSecKey] = useState(false);
  const [isSavingAdminStripeKeys, setIsSavingAdminStripeKeys] = useState(false);
  const [adminStripeFeedback, setAdminStripeFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [financeInitialSubTab, setFinanceInitialSubTab] = useState<'overview' | 'accounts' | 'taxes' | 'stripe-payouts'>('overview');

  const fetchAdminStripeStatus = async () => {
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/config/stripe?t=${Date.now()}`, {
        headers: {
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        setStripeGatewayStatus(data);
        return data;
      }
    } catch (err) {
      console.warn('Failed to fetch Stripe gateway status:', err);
    }
    return null;
  };

  useEffect(() => {
    fetchAdminStripeStatus();
    const handleSync = () => {
      fetchAdminStripeStatus();
    };
    window.addEventListener('admin-stripe-status-updated', handleSync);
    return () => window.removeEventListener('admin-stripe-status-updated', handleSync);
  }, []);

  const handleSaveAdminStripeKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    const pub = adminStripePubInput.trim();
    const sec = adminStripeSecInput.trim();
    if (!pub.startsWith('pk_') || !sec.startsWith('sk_') || sec.includes('...')) {
      setAdminStripeFeedback({
        type: 'error',
        text: 'Please paste both a full Publishable Key (pk_live_... or pk_test_...) and a full Secret Key (sk_live_... or sk_test_...).'
      });
      return;
    }

    setIsSavingAdminStripeKeys(true);
    setAdminStripeFeedback(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/config/stripe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({ publishableKey: pub, secretKey: sec })
      });
      const data = await res.json().catch(() => ({}));
      await fetchAdminStripeStatus();
      window.dispatchEvent(new CustomEvent('admin-stripe-status-updated'));

      if (!res.ok) {
        setAdminStripeFeedback({ type: 'error', text: data.error || 'Failed to save Stripe keys.' });
        return;
      }
      if (data.isModeMismatch || data.isAccountMismatch || data.isInvalidPrefix || !data.configured) {
        setAdminStripeFeedback({
          type: 'error',
          text: data.message || 'Keys are mismatched. Both Publishable and Secret keys must belong to the same mode (LIVE or TEST) and Stripe account.'
        });
        return;
      }
      setAdminStripeFeedback({
        type: 'success',
        text: 'Stripe keys verified and active! Live card checkout is now enabled across your storefront.'
      });
    } catch (err) {
      setAdminStripeFeedback({ type: 'error', text: 'Failed to save Stripe keys: ' + String(err) });
    } finally {
      setIsSavingAdminStripeKeys(false);
    }
  };

  const handleClearAdminStripeKeys = async () => {
    setIsSavingAdminStripeKeys(true);
    setAdminStripeFeedback(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/config/stripe/clear', {
        method: 'POST',
        headers: {
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        }
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setAdminStripeFeedback({ type: 'error', text: errData.error || 'Failed to clear Stripe keys.' });
        return;
      }
      setAdminStripePubInput('');
      setAdminStripeSecInput('');
      await fetchAdminStripeStatus();
      window.dispatchEvent(new CustomEvent('admin-stripe-status-updated'));
      setAdminStripeFeedback({
        type: 'info',
        text: 'All saved Stripe keys cleared. Paste a matching Publishable Key and Secret Key below to re-activate checkout.'
      });
    } catch (err) {
      setAdminStripeFeedback({ type: 'error', text: 'Failed to clear Stripe keys: ' + String(err) });
    } finally {
      setIsSavingAdminStripeKeys(false);
    }
  };

  const handleRunAiCatalogAudit = async (forceFresh = false) => {
    setAiAuditLoading(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/ai/agent/audit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          products: availableProducts,
          gelatoStatus: gelatoError ? 'error' : 'ok',
          printifyStatus: 'ok',
          forceFresh
        })
      });
      const data = await res.json();
      if (data.success && data.report) {
        setAiAuditReport(data.report);
        setAiAuditCached(Boolean(data.isCached));
      }
    } catch (err) {
      console.warn("AI Catalog audit request failed:", err);
    } finally {
      setAiAuditLoading(false);
    }
  };

  const handleGenerateMarketing = async (prod?: any) => {
    const target = prod || marketingProduct || availableProducts[0];
    if (!target) return;
    setIsGeneratingMarketing(true);
    setMarketingResult(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/ai/agent/marketing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          type: marketingType,
          productTitle: target.name || target.title,
          description: target.description,
          price: target.price,
          promoCode: marketingPromoCode
        })
      });
      const data = await res.json();
      if (data.success && data.copy) {
        setMarketingResult(data.copy);
      }
    } catch (err) {
      console.warn("Marketing generation failed:", err);
    } finally {
      setIsGeneratingMarketing(false);
    }
  };

  const handleRecheckCatalog = async () => {
    setIsRecheckingCatalog(true);
    try {
      await onRefreshProducts();
      setDismissedGelatoNotice(false);
      setDismissedPrintifyNotice(false);
    } catch {
      // ignore
    } finally {
      setIsRecheckingCatalog(false);
    }
  };

  const isRecentSync = (lastSynced?: number) => {
    if (!lastSynced) return false;
    return (Date.now() - lastSynced) < 5 * 60 * 1000; // 5 minutes represent a recent sync
  };

  const formatLastSynced = (timestamp?: number) => {
    if (!timestamp) return "Never synced";
    const diffMs = Date.now() - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHrs = Math.floor(diffMin / 60);

    if (diffSec < 10) return "Just now";
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffMin === 1) return "1 minute ago";
    if (diffMin < 60) return `${diffMin} minutes ago`;
    if (diffHrs === 1) return "1 hour ago";
    if (diffHrs < 24) return `${diffHrs} hours ago`;
    
    const date = new Date(timestamp);
    return date.toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const handleForceManualSync = async (productId: string | number) => {
    setSyncingProducts(prev => ({ ...prev, [productId]: true }));
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const response = await fetch(`/api/products/${productId}/sync`, {
        method: 'POST',
        headers: {
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        }
      });
      if (response.ok) {
        // Play success check animation
        setSyncStatuses(prev => ({ ...prev, [productId]: true }));
        setTimeout(() => {
          setSyncStatuses(prev => ({ ...prev, [productId]: false }));
        }, 3000);

        // Force-refresh parent products
        if (onRefreshProducts) {
          await onRefreshProducts();
        }
      } else {
        console.error("Force manual product sync failed:", await response.text());
      }
    } catch (err) {
      console.error("Force manual product sync error:", err);
    } finally {
      setSyncingProducts(prev => ({ ...prev, [productId]: false }));
    }
  };
  
  // Editing states for captions and tagged products
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState<string>('');
  const [editProductName, setEditProductName] = useState<string>('');
  const [editAltText, setEditAltText] = useState<string>('');
  
  // Feature states
  const [selectedSubmissionIds, setSelectedSubmissionIds] = useState<string[]>([]);
  const [spotlightUserSubmissions, setSpotlightUserSubmissions] = useState<{
    userId: string;
    displayName: string;
    photoURL: string;
    items: Submission[];
  } | null>(null);
  
  // Custom points config state (per submission ID mapping)
  const [customPoints, setCustomPoints] = useState<Record<string, number>>({});
  
  // Direct gallery upload modal state
  const [isDirectUploadOpen, setIsDirectUploadOpen] = useState(false);

  // --- Promo Coupon Management ---
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [isSyncingCoupons, setIsSyncingCoupons] = useState(false);
  const [couponFilter, setCouponFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscountType, setCouponDiscountType] = useState<'percent' | 'flat'>('percent');
  const [couponDiscountValue, setCouponDiscountValue] = useState<number>(10);
  const [couponMinSubtotal, setCouponMinSubtotal] = useState<number>(0);
  const [couponMinItems, setCouponMinItems] = useState<number>(1);
  const [couponRequiredCategory, setCouponRequiredCategory] = useState<string>('all');
  const [couponRequireGuildMember, setCouponRequireGuildMember] = useState<boolean>(false);
  const [couponFreeShipping, setCouponFreeShipping] = useState<boolean>(false);
  const [couponFirstTimeOnly, setCouponFirstTimeOnly] = useState<boolean>(false);
  const [couponMinLoyaltyTier, setCouponMinLoyaltyTier] = useState<string>('all');
  const [couponAllowStacking, setCouponAllowStacking] = useState<boolean>(false);
  const [couponStartActive, setCouponStartActive] = useState<boolean>(false);
  const [couponDescription, setCouponDescription] = useState('');
  const [couponTargetType, setCouponTargetType] = useState<'all' | 'single' | 'group'>('all');
  const [couponSelectedProductIds, setCouponSelectedProductIds] = useState<(string | number)[]>([]);
  const [couponProductSearch, setCouponProductSearch] = useState('');
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');

  const fetchCoupons = async () => {
    setLoadingCoupons(true);
    setCouponError('');
    try {
      const deletedCodes = new Set(getDeletedCouponCodes());
      const qSnap = await getDocs(collection(db, 'coupons'));
      let list = qSnap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((c: any) => !deletedCodes.has(String(c.id).toUpperCase()) && !deletedCodes.has(String(c.code || '').toUpperCase()));

      // If registry is empty AND no deletions have been performed by admin, seed defaults
      if (list.length === 0 && deletedCodes.size === 0) {
        try {
          for (const defCoupon of DEFAULT_FORGE_COUPONS) {
            await setDoc(doc(db, 'coupons', defCoupon.id), defCoupon, { merge: true });
          }
          const seededSnap = await getDocs(collection(db, 'coupons'));
          list = seededSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch {
          list = [...DEFAULT_FORGE_COUPONS];
        }
      }

      list.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setCoupons(list);
    } catch (err) {
      console.error("Error fetching coupons:", err);
      const deletedCodes = new Set(getDeletedCouponCodes());
      setCoupons(DEFAULT_FORGE_COUPONS.filter(dc => !deletedCodes.has(String(dc.id).toUpperCase()) && !deletedCodes.has(String(dc.code).toUpperCase())));
    } finally {
      setLoadingCoupons(false);
    }
  };

  const handleSyncExistingCoupons = async () => {
    setIsSyncingCoupons(true);
    setCouponError('');
    setCouponSuccess('');
    try {
      // Clear deleted blacklist for default coupons so syncing restores them
      for (const coupon of DEFAULT_FORGE_COUPONS) {
        clearDeletedCouponCode(coupon.id);
        clearDeletedCouponCode(coupon.code);
        // Note: Default coupons are seeded with isActive: false so they are NOT defaulted on
        await setDoc(doc(db, 'coupons', coupon.id), { ...coupon, isActive: false }, { merge: true });
      }
      setCouponSuccess(`Successfully synchronized all ${DEFAULT_FORGE_COUPONS.length} Forge Promo Codes into the Live Registry as Inactive / Paused. You can now activate only the ones you want!`);
      await fetchCoupons();
    } catch (err) {
      console.error("Error syncing coupons:", err);
      setCouponError("Could not write all codes to cloud. In-memory defaults loaded.");
      await fetchCoupons();
    } finally {
      setIsSyncingCoupons(false);
    }
  };

  const handleDeactivateAllCoupons = async () => {
    setIsSyncingCoupons(true);
    setCouponError('');
    setCouponSuccess('');
    try {
      const qSnap = await getDocs(collection(db, 'coupons'));
      for (const couponDoc of qSnap.docs) {
        await setDoc(doc(db, 'coupons', couponDoc.id), { isActive: false, updatedAt: new Date().toISOString() }, { merge: true });
      }
      setCoupons(prev => prev.map(c => ({ ...c, isActive: false })));
      setCouponSuccess('All promo coupons are now deactivated and paused. None will apply at checkout until you choose to turn them on.');
    } catch (err) {
      console.error("Error pausing all coupons:", err);
      setCouponError("Could not deactivate all coupons in cloud. Please check network.");
    } finally {
      setIsSyncingCoupons(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'coupons') {
      fetchCoupons();
    }
  }, [activeTab]);

  // --- Items Sync Product Visibility Toggle State ---
  const [disabledProductIds, setDisabledProductIds] = useState<string[]>(getLocalDisabledProductIds());
  const [hiddenProductIds, setHiddenProductIds] = useState<string[]>(getLocalHiddenProductIds());
  const [togglingProductId, setTogglingProductId] = useState<string | number | null>(null);
  const [itemSyncFilter, setItemSyncFilter] = useState<'all' | 'on' | 'hidden' | 'off'>('all');
  const [selectedCustomProduct, setSelectedCustomProduct] = useState<any | null>(null);
  const [showAdminImageManager, setShowAdminImageManager] = useState(false);
  const [, setCustomImagesVer] = useState(0);

  React.useEffect(() => {
    const unsub = subscribeToItemVisibility((disabledIds, hiddenIds) => {
      setDisabledProductIds(disabledIds);
      setHiddenProductIds(hiddenIds);
    });
    const unsubImages = subscribeToCustomProductImages(() => {
      setCustomImagesVer(v => v + 1);
    });
    const unsubPricing = subscribePricingConfig((cfg) => {
      setPricingConfig(cfg);
    });
    return () => {
      unsub();
      unsubImages();
      unsubPricing();
    };
  }, []);

  const handleSetProductVisibilityStatus = async (productId: string | number, status: 'on' | 'hidden' | 'off') => {
    setTogglingProductId(productId);
    try {
      const res = await setProductVisibilityStatus(productId, status);
      setDisabledProductIds(res.disabledProductIds);
      setHiddenProductIds(res.hiddenProductIds);
    } catch (err) {
      console.error("Failed to update product visibility status:", err);
    } finally {
      setTogglingProductId(null);
    }
  };

  // --- Combinations Management ---
  const [combinations, setCombinations] = useState<any[]>([]);
  const [loadingCombinations, setLoadingCombinations] = useState(false);
  const [combName, setCombName] = useState('');
  const [selectedProdIds, setSelectedProdIds] = useState<(number | string)[]>([]);
  const [combMergeColorPalette, setCombMergeColorPalette] = useState(false);
  const [productsSubTab, setProductsSubTab] = useState<'sync' | 'pricing' | 'sync_health' | 'combinations'>('sync');
  const [pricingConfig, setPricingConfig] = useState<PricingRuleConfig>(DEFAULT_PRICING_CONFIG);
  const [selectedPricingProduct, setSelectedPricingProduct] = useState<Product | null>(null);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [combSearchQuery, setCombSearchQuery] = useState('');
  const [editingCombId, setEditingCombId] = useState<string | null>(null);
  const [selectedProviderFilter, setSelectedProviderFilter] = useState<'all' | 'printful' | 'gelato' | 'printify'>('all');

  const fetchCombinations = async () => {
    setLoadingCombinations(true);
    try {
      const qSnap = await getDocs(collection(db, 'combinations'));
      const list = qSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      list.sort((a: any, b: any) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setCombinations(list);
    } catch (err) {
      console.error("Error fetching combinations:", err);
      handleFirestoreError(err, OperationType.LIST, 'combinations');
    } finally {
      setLoadingCombinations(false);
    }
  };

  const handleCreateCombination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!combName.trim()) {
      alert("Please enter a name for this combination.");
      return;
    }
    if (selectedProdIds.length === 0) {
      alert("Please select at least one product to combine.");
      return;
    }

    try {
      const isEditing = !!editingCombId;
      const combId = isEditing ? editingCombId : 'comb_' + Date.now();
      const firstProduct = availableProducts.find(p => String(p.id) === String(selectedProdIds[0]));
      const thumbnailUrl = firstProduct?.thumbnail_url || '';

      const updatedCombination = {
        id: combId,
        name: combName.trim(),
        productIds: selectedProdIds.map((pid) => {
          const s = String(pid).trim();
          return /^\d+$/.test(s) ? Number(s) : s;
        }),
        thumbnailUrl,
        mergeColorPalette: combMergeColorPalette,
        createdAt: isEditing ? (combinations.find(c => c.id === combId)?.createdAt || new Date().toISOString()) : new Date().toISOString()
      };

      await setDoc(doc(db, 'combinations', combId), updatedCombination);
      setCombName('');
      setSelectedProdIds([]);
      setCombMergeColorPalette(false);
      setEditingCombId(null);
      await fetchCombinations();
    } catch (err) {
      console.error("Error saving combination:", err);
      handleFirestoreError(err, OperationType.WRITE, `combinations/${editingCombId || 'comb_new'}`);
    }
  };

  const handleDeleteCombination = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this combination? Individual listings will not be affected.")) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'combinations', id));
      await fetchCombinations();
    } catch (err) {
      console.error("Error deleting combination:", err);
      handleFirestoreError(err, OperationType.DELETE, `combinations/${id}`);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'coupons') {
      fetchCoupons();
    } else if (activeTab === 'products') {
      fetchCombinations();
    }
  }, [activeTab]);

  const handleEditCoupon = (coupon: any) => {
    setEditingCouponId(coupon.id);
    setCouponCode(coupon.code || coupon.id);
    setCouponDiscountType(coupon.discountType || 'percent');
    setCouponDiscountValue(Number(coupon.discountValue ?? 10));
    setCouponMinSubtotal(Number(coupon.minOrderSubtotal || 0));
    setCouponMinItems(Number(coupon.minItemCount || 1));
    setCouponRequiredCategory(coupon.requiredCategory || 'all');
    setCouponRequireGuildMember(Boolean(coupon.requireGuildMember));
    setCouponFreeShipping(Boolean(coupon.freeShipping));
    setCouponFirstTimeOnly(Boolean(coupon.firstTimeOnly));
    setCouponMinLoyaltyTier(coupon.minLoyaltyTier || 'all');
    setCouponAllowStacking(Boolean(coupon.allowStacking));
    setCouponStartActive(Boolean(coupon.isActive));
    setCouponDescription(coupon.description || '');
    setCouponTargetType(coupon.targetType || 'all');
    setCouponSelectedProductIds(coupon.targetProductIds || []);
    setCouponProductSearch('');
    setCouponError('');
    setCouponSuccess(`Editing promo "${coupon.code || coupon.id}" — adjust settings (including Allow Stacking) on the left and click Save.`);
  };

  const handleCancelEditCoupon = () => {
    setEditingCouponId(null);
    setCouponCode('');
    setCouponDescription('');
    setCouponMinSubtotal(0);
    setCouponMinItems(1);
    setCouponRequiredCategory('all');
    setCouponRequireGuildMember(false);
    setCouponFreeShipping(false);
    setCouponFirstTimeOnly(false);
    setCouponAllowStacking(false);
    setCouponStartActive(false);
    setCouponMinLoyaltyTier('all');
    setCouponDiscountValue(couponDiscountType === 'percent' ? 10 : 5);
    setCouponTargetType('all');
    setCouponSelectedProductIds([]);
    setCouponProductSearch('');
    setCouponError('');
    setCouponSuccess('');
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    setCouponSuccess('');

    const formattedCode = couponCode.trim().toUpperCase();
    if (!formattedCode) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    if (couponDiscountValue <= 0 && !couponFreeShipping) {
      setCouponError('Discount value must be greater than zero.');
      return;
    }

    if (couponTargetType === 'single' && couponSelectedProductIds.length === 0) {
      setCouponError('Please pick a single item from the catalog for this promotion.');
      return;
    }

    if (couponTargetType === 'group' && couponSelectedProductIds.length === 0) {
      setCouponError('Please select at least 1 item for this group promotion.');
      return;
    }

    try {
      const couponId = editingCouponId || formattedCode;
      const existingCoupon = coupons.find(c => c.id === couponId);
      const selectedProds = (availableProducts || []).filter((p: any) => 
        couponSelectedProductIds.map(String).includes(String(p.id))
      );
      const targetProductNames = selectedProds.map((p: any) => p.name || `Item #${p.id}`);

      const newCoupon = {
        id: couponId,
        code: formattedCode,
        discountType: couponDiscountType,
        discountValue: Number(couponDiscountValue),
        minOrderSubtotal: Number(couponMinSubtotal || 0),
        minItemCount: Number(couponMinItems || 1),
        requiredCategory: couponRequiredCategory || 'all',
        requireGuildMember: Boolean(couponRequireGuildMember),
        freeShipping: Boolean(couponFreeShipping),
        firstTimeOnly: Boolean(couponFirstTimeOnly),
        minLoyaltyTier: couponMinLoyaltyTier || 'all',
        allowStacking: Boolean(couponAllowStacking),
        description: couponDescription.trim(),
        isActive: Boolean(couponStartActive),
        targetType: couponTargetType,
        targetProductIds: couponTargetType === 'all' ? [] : couponSelectedProductIds,
        targetProductNames: couponTargetType === 'all' ? [] : targetProductNames,
        createdAt: existingCoupon?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'coupons', couponId), newCoupon, { merge: true });
      setCouponSuccess(
        editingCouponId
          ? `Updated promo "${formattedCode}" (${couponAllowStacking ? 'Stackable' : 'Non-Stackable'}, ${couponStartActive ? 'Active' : 'Inactive'})!`
          : `Coupon code "${formattedCode}" has been forged as ${couponStartActive ? 'Active' : 'Inactive (Paused)'} (${couponAllowStacking ? 'Stackable' : 'Non-Stackable'})!`
      );
      
      // Reset fields
      setEditingCouponId(null);
      setCouponCode('');
      setCouponDescription('');
      setCouponMinSubtotal(0);
      setCouponMinItems(1);
      setCouponRequiredCategory('all');
      setCouponRequireGuildMember(false);
      setCouponFreeShipping(false);
      setCouponFirstTimeOnly(false);
      setCouponAllowStacking(false);
      setCouponStartActive(false);
      setCouponMinLoyaltyTier('all');
      setCouponDiscountValue(couponDiscountType === 'percent' ? 10 : 5);
      setCouponTargetType('all');
      setCouponSelectedProductIds([]);
      setCouponProductSearch('');

      await fetchCoupons();
    } catch (err) {
      console.error("Error creating coupon:", err);
      setCouponError("Failed to forge the coupon. Permissions denied or server error.");
    }
  };

  const handleToggleCouponStacking = async (id: string, currentStacking: boolean) => {
    setCouponError('');
    setCouponSuccess('');
    const target = coupons.find(c => c.id === id);
    const codeName = target?.code || id;
    const nextStacking = !currentStacking;

    setCoupons(prev => prev.map(c => c.id === id ? { ...c, allowStacking: nextStacking } : c));

    try {
      await setDoc(doc(db, 'coupons', id), {
        ...(target || {}),
        allowStacking: nextStacking,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      setCouponSuccess(
        nextStacking
          ? `Promo "${codeName}" is now Stackable — it can combine with other promotions at checkout.`
          : `Promo "${codeName}" is now Non-Stackable — it will not stack with other promotions (Customer Tag discounts still apply).`
      );
    } catch (err) {
      console.error("Error updating coupon stacking:", err);
      setCouponError("Failed to update promotion stacking setting.");
      await fetchCoupons();
    }
  };

  const handleToggleCouponActive = async (id: string, currentActive: boolean) => {
    setCouponError('');
    setCouponSuccess('');
    const target = coupons.find(c => c.id === id);
    const codeName = target?.code || id;
    const nextActive = !currentActive;

    // Optimistic UI update
    setCoupons(prev => prev.map(c => c.id === id ? { ...c, isActive: nextActive } : c));

    try {
      await setDoc(doc(db, 'coupons', id), {
        ...(target || {}),
        isActive: nextActive,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      setCouponSuccess(`Promo "${codeName}" is now ${nextActive ? 'Active' : 'Inactive / Paused'}.`);
    } catch (err) {
      console.error("Error updating coupon:", err);
      setCouponError("Failed to alter status. Make sure rules are loaded.");
      // Rollback on fail
      await fetchCoupons();
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    setCouponError('');
    setCouponSuccess('');
    const target = coupons.find(c => c.id === id);
    const codeStr = (target?.code || id).toUpperCase();

    // 1. Blacklist from future resurrection
    addDeletedCouponCode(id);
    addDeletedCouponCode(codeStr);

    // 2. Optimistic UI deletion
    setCoupons(prev => prev.filter(c => c.id !== id && String(c.code || '').toUpperCase() !== codeStr));
    setCouponSuccess(`Promo coupon "${codeStr}" has been permanently deleted.`);

    // 3. Delete from Firestore
    try {
      await deleteDoc(doc(db, 'coupons', id));
    } catch (err) {
      console.warn("Firestore delete warning (non-fatal if offline/unseeded):", err);
    }
  };
  
  // Inline reject reason dialog state
  const [rejectingSub, setRejectingSub] = useState<Submission | null>(null);
  const [chosenRejectReason, setChosenRejectReason] = useState(REJECT_REASONS[0]);
  const [customRejectText, setCustomRejectText] = useState("");

  // Bulk reject dialog state
  const [bulkRejecting, setBulkRejecting] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState(REJECT_REASONS[0]);

  // Statistics
  const totalSubmissions = submissions.length;
  const pendingCount = submissions.filter(s => s.status === 'pending').length;
  const approvedCount = submissions.filter(s => s.status === 'approved').length;
  const rejectedCount = submissions.filter(s => s.status === 'rejected').length;

  const totalPointsDistributed = submissions
    .filter(s => s.status === 'approved')
    .reduce((sum, s) => sum + (s.earnedCredits || 0), 0);

  // Approval Rate metric
  const reviewCompleteCount = approvedCount + rejectedCount;
  const approvalRatePercent = reviewCompleteCount > 0 
    ? Math.round((approvedCount / reviewCompleteCount) * 100) 
    : 100;

  // Extract unique product tags for filter & chart
  const uniqueProducts = Array.from(new Set(submissions.map(s => (s.productName || '').trim()))).filter(Boolean);

  // Combined selection list for product editing
  const productNames = Array.from(new Set([
    ...(availableProducts || []).map(p => (p?.name || '').trim()),
    ...uniqueProducts
  ])).filter(Boolean);

  // Map product counts for stats chart
  const productDistribution = uniqueProducts.map(pName => {
    const total = submissions.filter(s => s.productName === pName).length;
    const approved = submissions.filter(s => s.productName === pName && s.status === 'approved').length;
    return { name: pName, total, approved };
  }).sort((a,b) => b.total - a.total);

  // Single Actions
  const startEditing = (sub: Submission) => {
    setEditingId(sub.id);
    setEditCaption(sub.caption || '');
    setEditProductName(sub.productName || '');
    setEditAltText(sub.altText || sub.caption || '');
  };

  const handleSaveEdit = async (id: string) => {
    setActioningId(id);
    try {
      const docRef = doc(db, 'submissions', id);
      await updateDoc(docRef, { 
        caption: editCaption,
        productName: editProductName,
        altText: editAltText
      });
      setEditingId(null);
      onRefresh();
    } catch (error) {
      console.error("Error saving submission edit:", error);
    } finally {
      setActioningId(null);
    }
  };

  const handleApprove = async (id: string) => {
    setActioningId(id);
    try {
      const docRef = doc(db, 'submissions', id);
      const points = customPoints[id] ?? 20;
      await updateDoc(docRef, { 
        status: 'approved',
        earnedCredits: points,
        rejectReason: null // clear any previous reject reason
      });
      onRefresh();
    } catch (error) {
      console.error("Error approving submission:", error);
    } finally {
      setActioningId(null);
    }
  };

  const executeReject = async () => {
    if (!rejectingSub) return;
    const id = rejectingSub.id;
    setActioningId(id);
    try {
      const docRef = doc(db, 'submissions', id);
      const reason = chosenRejectReason === "Other / Admin Discretion" && customRejectText.trim()
        ? customRejectText
        : chosenRejectReason;

      await updateDoc(docRef, { 
        status: 'rejected',
        rejectReason: reason,
        earnedCredits: 0
      });
      setRejectingSub(null);
      setCustomRejectText("");
      onRefresh();
    } catch (error) {
      console.error("Error rejecting submission:", error);
    } finally {
      setActioningId(null);
    }
  };

  const handleToggleFeatured = async (sub: Submission) => {
    setActioningId(sub.id);
    try {
      const docRef = doc(db, 'submissions', sub.id);
      await updateDoc(docRef, { 
        featured: !sub.featured 
      });
      onRefresh();
    } catch (error) {
      console.error("Error toggling featured status:", error);
    } finally {
      setActioningId(null);
    }
  };

  const handleDeletePermanent = async (id: string) => {
    if (!window.confirm("WARNING: Are you sure you want to PERMANENTLY delete this photo submission? This action is irreversible.")) {
      return;
    }
    setActioningId(id);
    try {
      const docRef = doc(db, 'submissions', id);
      await deleteDoc(docRef);
      setSelectedSubmissionIds(prev => prev.filter(selId => selId !== id));
      onRefresh();
    } catch (error) {
      console.error("Error permanently deleting submission:", error);
    } finally {
      setActioningId(null);
    }
  };

  // Bulk Actions
  const handleToggleSelectAll = () => {
    const pageIds = filteredSubmissions.map(s => s.id);
    const areAllSelected = pageIds.every(id => selectedSubmissionIds.includes(id));
    
    if (areAllSelected) {
      setSelectedSubmissionIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedSubmissionIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedSubmissionIds.length === 0) return;
    if (!window.confirm(`Are you sure you want to bulk approve ${selectedSubmissionIds.length} submissions and award them 20 credits each?`)) {
      return;
    }
    setActioningId("bulk");
    try {
      await Promise.all(selectedSubmissionIds.map(async (id) => {
        const docRef = doc(db, 'submissions', id);
        await updateDoc(docRef, { 
          status: 'approved',
          earnedCredits: 20,
          rejectReason: null
        });
      }));
      setSelectedSubmissionIds([]);
      onRefresh();
    } catch (error) {
      console.error("Error during bulk approval:", error);
    } finally {
      setActioningId(null);
    }
  };

  const handleBulkReject = async () => {
    if (selectedSubmissionIds.length === 0) return;
    setActioningId("bulk");
    try {
      await Promise.all(selectedSubmissionIds.map(async (id) => {
        const docRef = doc(db, 'submissions', id);
        await updateDoc(docRef, { 
          status: 'rejected',
          rejectReason: bulkRejectReason,
          earnedCredits: 0
        });
      }));
      setSelectedSubmissionIds([]);
      setBulkRejecting(false);
      onRefresh();
    } catch (error) {
      console.error("Error during bulk rejection:", error);
    } finally {
      setActioningId(null);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedSubmissionIds.length === 0) return;
    if (!window.confirm(`CRITICAL WARNING: You are deleting ${selectedSubmissionIds.length} photo submissions permanently. Continue?`)) {
      return;
    }
    setActioningId("bulk");
    try {
      await Promise.all(selectedSubmissionIds.map(async (id) => {
        const docRef = doc(db, 'submissions', id);
        await deleteDoc(docRef);
      }));
      setSelectedSubmissionIds([]);
      onRefresh();
    } catch (error) {
      console.error("Error during bulk deletion:", error);
    } finally {
      setActioningId(null);
    }
  };

  // Submitter Profile Spotlight Detail Calculator
  const openSpotlight = (sub: Submission) => {
    const userSubs = submissions.filter(s => s.userId === sub.userId);
    setSpotlightUserSubmissions({
      userId: sub.userId,
      displayName: sub.userDisplayName,
      photoURL: sub.userPhotoURL,
      items: userSubs
    });
  };

  const toggleSelectCard = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedSubmissionIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  // Filter list
  const filteredSubmissions = submissions.filter(sub => {
    // Tab Filter
    if (activeTab === 'pending' && sub.status !== 'pending') return false;
    if (activeTab === 'active' && sub.status !== 'approved') return false;
    if (activeTab === 'rejected' && sub.status !== 'rejected') return false;
    
    // Search Filter
    const query = (searchQuery || '').toLowerCase();
    const matchesSearch = 
      (sub.userDisplayName || '').toLowerCase().includes(query) || 
      (sub.caption || '').toLowerCase().includes(query) ||
      (sub.productName || '').toLowerCase().includes(query);
    
    // Product Tag Filter
    const matchesProduct = productFilter === 'all' || sub.productName === productFilter;

    return matchesSearch && matchesProduct;
  });

  const getModuleTabClass = (isActive: boolean) => cn(
    "flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg font-bold text-xs shrink-0 transition-all cursor-pointer",
    isActive
      ? "bg-white dark:bg-stone-800 text-gray-900 dark:text-amber-400 shadow-sm ring-1 ring-black/5 dark:ring-amber-500/30 font-black"
      : "text-gray-600 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100 hover:bg-white/60 dark:hover:bg-stone-800/60"
  );

  return (
    <div className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-gray-950 via-gray-900 to-gray-800 rounded-[32px] p-8 md:p-12 text-white mb-10 shadow-xl overflow-hidden relative border border-white/5">
        <div className="absolute top-0 right-0 w-[420px] h-[420px] bg-brand-soft/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl -ml-20 -mb-20 pointer-events-none pointer-events-none" />
        
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="space-y-4 lg:col-span-5">
            <div className="inline-flex items-center gap-2 bg-white/10 px-4 py-1.5 rounded-full border border-white/10 backdrop-blur-md">
              <ShieldCheck size={14} className="text-teal-400" />
              <span className="text-[10px] font-bold tracking-widest uppercase">Premium Store Admin Console</span>
            </div>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-heading font-black tracking-tight leading-none">
              Forge Legends <span className="text-brand-soft">Moderation Hub</span>
            </h1>
            <p className="text-gray-300 text-xs md:text-sm leading-relaxed font-medium">
              Maintain the community gallery standards in real-time. Review pending photo designs, award flexible Forge Embers, pin outstanding stories, examine submitter histories, and run bulk moderation tasks.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsDirectUploadOpen(true)}
                className="bg-teal-500 hover:bg-teal-400 text-gray-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-lg shadow-teal-500/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Zap size={14} className="fill-current" />
                <span>⚡ Direct Upload to Live Gallery</span>
              </button>
            </div>
          </div>

          {/* Quick Stats Dashboard / SVG Graphs */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-4 lg:col-span-7">
            
            {/* Metric 1: Total Points Distributed with Gold sparklings */}
            <div className="bg-white/5 border border-white/10 p-4 rounded-3xl relative overflow-hidden backdrop-blur-sm flex flex-col justify-between min-w-0">
              <div className="flex justify-between items-start gap-1">
                <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider truncate">Points Shared</span>
                <Award size={14} className="text-yellow-400 shrink-0" />
              </div>
              <div className="mt-3 min-w-0">
                <strong className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-100 to-yellow-400 flex items-center gap-1 leading-none truncate">
                  {totalPointsDistributed.toLocaleString()}
                </strong>
                <p className="text-[9px] text-gray-400 font-medium mt-1 truncate">Loyalty coins granted</p>
              </div>
            </div>

            {/* Metric 2: Approval Rate Circle Gauge */}
            <div className="bg-white/5 border border-white/10 p-4 rounded-3xl backdrop-blur-sm flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                {/* SVG circular progress */}
                <svg className="absolute w-full h-full rotate-90 scale-x-[-1]" viewBox="0 0 36 36">
                  <path
                    className="text-white/10"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-teal-400 transition-all duration-1000"
                    strokeWidth="3.5"
                    strokeDasharray={`${approvalRatePercent}, 100`}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="text-[10px] font-black">{approvalRatePercent}%</span>
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[9px] text-gray-400 font-bold uppercase tracking-wider truncate">Approval Rate</span>
                <span className="text-xs text-gray-300 font-bold block truncate" title={`${approvedCount} of ${reviewCompleteCount} approved`}>
                  {approvedCount} of {reviewCompleteCount}
                </span>
              </div>
            </div>

            {/* Metric 3: Simple Trend line Sparkline */}
            <div className="bg-white/5 border border-white/10 p-4 rounded-3xl backdrop-blur-sm flex flex-col justify-between min-w-0">
              <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider truncate">Queue Health</span>
              <div className="mt-2 flex items-end justify-between gap-1.5 min-w-0">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <strong className="text-2xl font-black text-orange-400 leading-none block truncate">{pendingCount}</strong>
                  <p className="text-[9px] text-orange-300 font-semibold truncate">Pending</p>
                </div>
                {/* Micro SVG Sparkline representing pending vs approved ratios */}
                <svg className="w-12 h-6 text-orange-400 shrink-0" viewBox="0 0 40 20">
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d={`M2,${18 - (pendingCount * 2 % 15)} Q10,${4 + (rejectedCount * 3 % 15)} 20,${18 - (approvedCount * 1.5 % 15)} T38,5`}
                  />
                </svg>
              </div>
            </div>

            {/* Metric 4: Direct Interactive Distribution Summary */}
            <div className="bg-white/5 border border-white/10 p-4 rounded-3xl backdrop-blur-sm flex flex-col justify-between min-w-0">
              <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider truncate">Rejected Queue</span>
              <div className="mt-2 text-left min-w-0">
                <strong className="text-2xl font-black text-red-400 leading-none block truncate">{rejectedCount}</strong>
                <p className="text-[9px] text-red-300 font-semibold mt-1 truncate">Audit Log entries</p>
              </div>
            </div>

          </div>
        </div>

        {/* Tagged Products mini bar-chart breakdown inside header */}
        {productDistribution.length > 0 && (
          <div className="relative z-10 mt-6 pt-6 border-t border-white/10">
            <h4 className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-3 flex items-center gap-1.5">
              <Activity size={10} className="text-teal-400" />
              Photos Contribution Breakdown by Tagged Products
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {productDistribution.slice(0, 5).map(prod => {
                const percentage = Math.round((prod.total / Math.max(1, totalSubmissions)) * 100);
                return (
                  <div key={`breakdown-${prod.name}`} className="bg-white/5 p-2 rounded-2xl border border-white/5">
                    <div className="flex justify-between text-[10px] text-gray-300 font-bold mb-1 truncate">
                      <span className="truncate pr-1">{prod.name}</span>
                      <span className="text-gray-400 shrink-0">{prod.total}</span>
                    </div>
                    {/* Horizontal Miniature custom Progress bar */}
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-teal-400 to-emerald-400 rounded-full"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Prominent Global Stripe Payment Alert Banner & Quick Key Manager (visible across all Admin tabs whenever keys need fixing) */}
      {stripeGatewayStatus && !stripeGatewayStatus.configured && (
        <div className="mb-6 rounded-[24px] border-2 border-amber-400/70 bg-amber-50 dark:bg-amber-950/35 p-5 shadow-md space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5">
                <AlertTriangle size={22} />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-200 text-[10px] font-black uppercase tracking-wider border border-amber-500/30">
                    Action Required · Checkout Paused
                  </span>
                  <h3 className="font-heading font-black text-base text-amber-950 dark:text-amber-100">
                    {stripeGatewayStatus.isModeMismatch
                      ? 'Stripe Key Mode Mismatch (Live vs Test Keys)'
                      : stripeGatewayStatus.isAccountMismatch
                        ? 'Stripe Account Mismatch Between Publishable & Secret Key'
                        : 'Stripe Payment Keys Not Configured'}
                  </h3>
                </div>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed max-w-3xl">
                  {stripeGatewayStatus.message || 'Customers cannot complete real card purchases until a matching Publishable Key (pk_...) and Secret Key (sk_...) from the same Stripe account and mode are saved.'}
                </p>
                {(stripeGatewayStatus.pubSnippet || stripeGatewayStatus.secSnippet) && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-mono">
                    <span className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-stone-900 border border-amber-300 dark:border-amber-800 text-stone-800 dark:text-stone-200">
                      Publishable: <strong>{stripeGatewayStatus.pubSnippet || 'Missing'}</strong> ({stripeGatewayStatus.pubMode || 'none'})
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-stone-900 border border-amber-300 dark:border-amber-800 text-stone-800 dark:text-stone-200">
                      Secret: <strong>{stripeGatewayStatus.secSnippet || 'Missing'}</strong> ({stripeGatewayStatus.secMode || 'none'})
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAdminStripeKeyPanel(prev => !prev)}
                className="px-4 py-2.5 bg-stone-950 hover:bg-stone-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-stone-950 font-black text-xs rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
              >
                <Key size={14} />
                <span>{showAdminStripeKeyPanel ? 'Hide Stripe Key Form' : 'Resubmit Stripe Keys'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFinanceInitialSubTab('stripe-payouts');
                  setActiveTab('finance');
                  setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('admin-open-stripe-keys'));
                  }, 50);
                }}
                className="px-3.5 py-2.5 bg-white hover:bg-amber-100/70 dark:bg-stone-900 dark:hover:bg-stone-800 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Finance &amp; Stripe</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {showAdminStripeKeyPanel && (
            <form onSubmit={handleSaveAdminStripeKeys} className="p-4 sm:p-5 rounded-2xl bg-stone-950 text-stone-100 border border-stone-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-heading font-black text-sm text-white flex items-center gap-2">
                    <Key size={15} className="text-amber-400" />
                    <span>Resubmit Matching Stripe Live Checkout Keys</span>
                  </h4>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    Copy both keys from Stripe Dashboard &rarr; Developers &rarr; API keys (same account, both <code className="text-stone-200">pk_live_...</code> + <code className="text-stone-200">sk_live_...</code>).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearAdminStripeKeys}
                  disabled={isSavingAdminStripeKeys}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-300 hover:text-rose-200 hover:bg-rose-950/50 border border-rose-900/60 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={12} />
                  <span>Clear All Keys</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-stone-300 block">
                    Publishable Key (pk_live_... or pk_test_...)
                  </label>
                  <input
                    type="text"
                    placeholder="pk_live_51..."
                    value={adminStripePubInput}
                    onChange={(e) => setAdminStripePubInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-stone-300 block">
                    Secret Key (sk_live_... or sk_test_...)
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminSecKey ? 'text' : 'password'}
                      placeholder="sk_live_51..."
                      value={adminStripeSecInput}
                      onChange={(e) => setAdminStripeSecInput(e.target.value)}
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminSecKey(prev => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200 cursor-pointer"
                    >
                      {showAdminSecKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              </div>

              {adminStripeFeedback && (
                <div className={cn(
                  "p-3 rounded-xl text-xs font-semibold border",
                  adminStripeFeedback.type === 'success' && "bg-emerald-950/70 border-emerald-800 text-emerald-300",
                  adminStripeFeedback.type === 'error' && "bg-rose-950/70 border-rose-800 text-rose-300",
                  adminStripeFeedback.type === 'info' && "bg-sky-950/70 border-sky-800 text-sky-300"
                )}>
                  {adminStripeFeedback.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => fetchAdminStripeStatus()}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-stone-300 hover:text-white bg-stone-800 hover:bg-stone-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={12} />
                  <span>Re-check</span>
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdminStripeKeys}
                  className="px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 size={14} />
                  <span>{isSavingAdminStripeKeys ? 'Saving & Verifying...' : 'Save & Activate Stripe Keys'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Enhanced Consolidated & Reorderable Control Center Bar */}
      <div className="bg-white/95 dark:bg-stone-900/95 backdrop-blur-md rounded-[28px] border border-stone-200/90 dark:border-stone-800 shadow-md mb-6 p-4 sm:p-6 flex flex-col gap-4 transition-all">
        
        {/* Top Deck: Structure Consolidator, View Switcher & Utility Actions */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pb-3 border-b border-stone-200/70 dark:border-stone-800">
          
          {/* Left: View Mode Consolidator Switcher & Category Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Segmented Controls */}
            <div className="flex items-center bg-stone-100 dark:bg-stone-950 p-1 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-inner">
              <button
                type="button"
                onClick={() => setControlViewMode('strip')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  controlViewMode === 'strip'
                    ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-amber-400 shadow-xs font-black ring-1 ring-black/5"
                    : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"
                )}
                title="Streamlined Workflow Navigation Bar"
              >
                <SlidersHorizontal size={13} />
                <span className="tracking-wide">Bar View</span>
              </button>

              <button
                type="button"
                onClick={() => setControlViewMode('grid')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  controlViewMode === 'grid'
                    ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-amber-400 shadow-xs font-black ring-1 ring-black/5"
                    : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"
                )}
                title="Consolidated Functional Category Grid"
              >
                <LayoutGrid size={13} />
                <span className="tracking-wide">Consolidated Hub</span>
              </button>

              <button
                type="button"
                onClick={() => setControlViewMode('reorder')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  controlViewMode === 'reorder'
                    ? "bg-amber-500 text-slate-950 shadow-xs font-black ring-1 ring-amber-400"
                    : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"
                )}
                title="Reorder Tab Positions & Pin Favorites"
              >
                <GripVertical size={13} />
                <span className="tracking-wide">Reorder Positions</span>
              </button>
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-1 overflow-x-auto py-0.5 scrollbar-none">
              {[
                { id: 'all', label: `All (${DEFAULT_ADMIN_TAB_ORDER.length})` },
                { id: 'community', label: 'Community (7)' },
                { id: 'operations', label: 'Operations (8)' },
                { id: 'marketing', label: 'Growth (5)' },
                { id: 'system', label: 'Security & Core (2)' }
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTabCategoryFilter(cat.id as any)}
                  className={cn(
                    "px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer",
                    tabCategoryFilter === cat.id
                      ? "bg-stone-900 dark:bg-stone-800 text-white dark:text-amber-400 font-black shadow-xs"
                      : "bg-stone-100 dark:bg-stone-850 text-stone-600 dark:text-stone-300 hover:bg-stone-200/80 dark:hover:bg-stone-750"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Quick Module Filter & Action Operations */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Instant Module Jump Finder */}
            <div className="relative w-40 sm:w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500" size={13} />
              <input
                type="text"
                placeholder="Filter 22 modules..."
                value={moduleSearchQuery}
                onChange={(e) => setModuleSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:outline-none focus:border-amber-500 font-semibold text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500"
              />
              {moduleSearchQuery && (
                <button
                  onClick={() => setModuleSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Direct Upload Button */}
            <button
              type="button"
              onClick={() => setIsDirectUploadOpen(true)}
              className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm shrink-0 active:scale-95"
              title="Upload photo directly to live gallery"
            >
              <Zap size={13} />
              <span>Direct Upload</span>
            </button>

            {/* Group Select Button for Moderation Queues */}
            {['pending', 'active', 'rejected', 'all'].includes(activeTab) && filteredSubmissions.length > 0 && (
              <button
                onClick={handleToggleSelectAll}
                className="px-3 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 rounded-xl font-bold text-xs text-stone-700 dark:text-stone-300 flex items-center justify-center gap-1.5 cursor-pointer transition-all shrink-0"
              >
                {filteredSubmissions.every(s => selectedSubmissionIds.includes(s.id)) ? (
                  <CheckSquare size={13} className="text-teal-500" />
                ) : (
                  <Square size={13} />
                )}
                <span>
                  {filteredSubmissions.every(s => selectedSubmissionIds.includes(s.id)) ? 'Deselect' : 'Select Page'}
                </span>
              </button>
            )}

            {/* Gallery Submissions Search Input */}
            {['pending', 'active', 'rejected', 'all'].includes(activeTab) && (
              <div className="relative w-40 sm:w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500" size={13} />
                <input
                  type="text"
                  placeholder="Search user, caption..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-7 py-1.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:outline-none focus:border-amber-500 font-semibold text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500"
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}

            {/* Tag Select Filter */}
            {['pending', 'active', 'rejected', 'all'].includes(activeTab) && (
              <div className="relative w-36">
                <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500" size={12} />
                <select
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value)}
                  className="w-full bg-stone-50 dark:bg-stone-950 pl-7 pr-3 py-1.5 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:outline-none focus:border-amber-500 font-bold appearance-none cursor-pointer text-stone-900 dark:text-stone-100"
                >
                  <option value="all">All Products</option>
                  {uniqueProducts.map((pName, idx) => (
                    <option key={`filter-${pName}-${idx}`} value={pName} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">{pName}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Navigation Mode Rendering */}
        {(() => {
          // Module metadata registry
          const MODULES: Record<AdminTabId, {
            id: AdminTabId;
            label: string;
            shortLabel: string;
            category: 'community' | 'operations' | 'marketing' | 'system';
            icon: React.ComponentType<{ size?: number; className?: string }>;
            iconColor: string;
            badge?: number | string;
            description: string;
          }> = {
            pending: {
              id: 'pending',
              label: 'Pending Review',
              shortLabel: 'Pending',
              category: 'community',
              icon: Activity,
              iconColor: 'text-orange-500',
              badge: pendingCount > 0 ? pendingCount : undefined,
              description: 'Examine new submissions, award embers, or decline'
            },
            active: {
              id: 'active',
              label: 'Live Gallery',
              shortLabel: 'Gallery',
              category: 'community',
              icon: ShieldCheck,
              iconColor: 'text-teal-500',
              badge: approvedCount,
              description: 'Active public adventurer artifact showcase'
            },
            reviews: {
              id: 'reviews',
              label: 'Customer Reviews',
              shortLabel: 'Reviews',
              category: 'community',
              icon: MessageSquare,
              iconColor: 'text-amber-500',
              description: 'Product star ratings, customer photos & replies'
            },
            blogcomments: {
              id: 'blogcomments',
              label: 'Blog Comments',
              shortLabel: 'Comments',
              category: 'community',
              icon: MessageSquare,
              iconColor: 'text-teal-500',
              description: 'Guild post commentary and discussion moderation'
            },
            rejected: {
              id: 'rejected',
              label: 'Rejected Log',
              shortLabel: 'Rejected',
              category: 'community',
              icon: ShieldAlert,
              iconColor: 'text-red-500',
              badge: rejectedCount,
              description: 'Declined submissions archive with audit details'
            },
            all: {
              id: 'all',
              label: 'Audit Logs',
              shortLabel: 'Audit Logs',
              category: 'community',
              icon: Users,
              iconColor: 'text-stone-500 dark:text-stone-400',
              badge: totalSubmissions,
              description: 'Complete audit history across all moderation actions'
            },
            royalties: {
              id: 'royalties',
              label: 'Co-Design Royalties',
              shortLabel: 'Royalties',
              category: 'community',
              icon: Palette,
              iconColor: 'text-amber-500',
              description: 'Community creator earnings, commissions, and payouts'
            },
            products: {
              id: 'products',
              label: 'Items Sync',
              shortLabel: 'Catalog Sync',
              category: 'operations',
              icon: Sparkles,
              iconColor: 'text-purple-500',
              badge: availableProducts.length,
              description: 'Printify & Gelato sync status and item toggles'
            },
            photomodels: {
              id: 'photomodels',
              label: 'Photo Models & Sizing',
              shortLabel: 'Model Sizing',
              category: 'operations',
              icon: UserCheck,
              iconColor: 'text-amber-500',
              description: 'Photo model body measurements & universal listing match rules'
            },
            fillermedia: {
              id: 'fillermedia',
              label: 'Saved Media & Assets Library',
              shortLabel: 'Saved Media',
              category: 'operations',
              icon: FolderKanban,
              iconColor: 'text-amber-500',
              description: 'Upload, manage, and find saved images, videos & media assets'
            },
            imageoptimizer: {
              id: 'imageoptimizer',
              label: 'Image Optimizer & Health Audit',
              shortLabel: 'Image Optimizer',
              category: 'operations',
              icon: Sparkles,
              iconColor: 'text-amber-500',
              description: 'Audit image sizes, convert to modern WebP, and accelerate Core Web Vitals'
            },
            formsubmissions: {
              id: 'formsubmissions',
              label: 'Form Submissions Manager',
              shortLabel: 'Form Submits',
              category: 'operations',
              icon: FileText,
              iconColor: 'text-amber-500',
              description: 'Inspect, manage, and export user form entries from custom site forms'
            },
            builder: {
              id: 'builder',
              label: 'Site Builder',
              shortLabel: 'Site Builder',
              category: 'operations',
              icon: Pencil,
              iconColor: 'text-teal-500',
              description: 'Visual drag-and-drop page, layout & blog editor'
            },
            coupons: {
              id: 'coupons',
              label: 'Promos & Auto Discounts',
              shortLabel: 'Promotions',
              category: 'operations',
              icon: Tag,
              iconColor: 'text-amber-500',
              description: 'Codes, party kit tiers, and automatic volume discounts'
            },
            finance: {
              id: 'finance',
              label: 'Finance & Taxes',
              shortLabel: 'Finance',
              category: 'operations',
              icon: Banknote,
              iconColor: 'text-emerald-500',
              description: 'Revenue analytics, margins, and sales tax compliance'
            },
            orders: {
              id: 'orders',
              label: 'Orders',
              shortLabel: 'Orders',
              category: 'operations',
              icon: Package,
              iconColor: 'text-amber-500',
              description: 'All orders placed, status tracking, purchased items, and carrier fulfillment'
            },
            clients: {
              id: 'clients',
              label: 'Customers',
              shortLabel: 'Customers',
              category: 'operations',
              icon: Users,
              iconColor: 'text-blue-500',
              description: 'Customer directory, profiles, contact details, tags, and notes'
            },
            receipts: {
              id: 'receipts',
              label: 'Receipts & Tracking Emails',
              shortLabel: 'Email Templates',
              category: 'operations',
              icon: FileText,
              iconColor: 'text-amber-500',
              description: 'Transactional email branding and layout editor'
            },
            notifications: {
              id: 'notifications',
              label: 'Discord & Order Alerts',
              shortLabel: 'Discord Alerts',
              category: 'operations',
              icon: Bell,
              iconColor: 'text-indigo-400',
              description: 'Real-time order webhook dispatch and guild bot pings'
            },
            operations_hub: {
              id: 'operations_hub',
              label: 'Google & POD Operations',
              shortLabel: 'Google & POD Hub',
              category: 'operations',
              icon: Globe,
              iconColor: 'text-amber-500',
              description: 'Google Content API v2.1 Merchant Sync & Smart POD Order Routing (Printful, Printify, Gelato)'
            },
            analytics: {
              id: 'analytics',
              label: 'Ads & Analytics',
              shortLabel: 'Analytics',
              category: 'marketing',
              icon: Target,
              iconColor: 'text-indigo-600',
              description: 'Campaign performance, conversion funnels, and ROAS'
            },
            seo: {
              id: 'seo',
              label: 'SEO Audit',
              shortLabel: 'SEO Audit',
              category: 'marketing',
              icon: SearchCheck,
              iconColor: 'text-emerald-600',
              description: 'Schema JSON-LD, meta cards, and search health'
            },
            newsletter: {
              id: 'newsletter',
              label: 'Newsletter',
              shortLabel: 'Newsletter',
              category: 'marketing',
              icon: Mail,
              iconColor: 'text-amber-500',
              description: 'Subscriber broadcasts and campaign delivery'
            },
            automations: {
              id: 'automations',
              label: 'Email Flows & Klaviyo',
              shortLabel: 'Email Flows',
              category: 'marketing',
              icon: Zap,
              iconColor: 'text-emerald-600',
              description: 'Multi-step email automations, abandoned carts, win-back, and Klaviyo API sync'
            },
            affiliates: {
              id: 'affiliates',
              label: 'Affiliates',
              shortLabel: 'Affiliates',
              category: 'marketing',
              icon: Share2,
              iconColor: 'text-purple-600',
              description: 'Partner ambassador links, conversions, and rewards'
            },
            seasonal: {
              id: 'seasonal',
              label: 'Seasonal Events',
              shortLabel: 'Seasonal',
              category: 'marketing',
              icon: Gift,
              iconColor: 'text-red-500',
              description: 'Holiday vaults, Halloween drops, and winter festivals'
            },
            secretlinks: {
              id: 'secretlinks',
              label: 'Secret Links & Exclusive Options',
              shortLabel: 'Secret Links',
              category: 'marketing',
              icon: Key,
              iconColor: 'text-amber-500',
              description: 'Shareable VIP links for specific persons or groups, custom options & secret pages'
            },
            sandbox: {
              id: 'sandbox',
              label: 'Sandbox Mode & Staging',
              shortLabel: 'Sandbox',
              category: 'system',
              icon: FlaskConical,
              iconColor: 'text-amber-500',
              description: 'Stage new features, preview safely as admin, and dry-run Antigravity agent writes'
            },
            security: {
              id: 'security',
              label: 'Security & Vulnerabilities',
              shortLabel: 'Security',
              category: 'system',
              icon: ShieldAlert,
              iconColor: 'text-amber-500',
              description: 'Firestore security rules audit, CVE scanner & sanitization'
            },
            roles: {
              id: 'roles',
              label: 'Guild Roles & Permissions (RBAC)',
              shortLabel: 'User Roles',
              category: 'system',
              icon: Crown,
              iconColor: 'text-amber-500',
              description: 'Assign Admin, Blogger, Developer, and Customer roles with RBAC security'
            },
            aitraining: {
              id: 'aitraining',
              label: 'AI Scribe Training',
              shortLabel: 'AI Scribe',
              category: 'system',
              icon: Brain,
              iconColor: 'text-amber-500',
              description: 'Guild lore assistant instructions, guidelines & memory'
            }
          };

          // Filter by category and search query
          const orderedList = tabOrder.map(id => MODULES[id]).filter(Boolean);
          const filteredList = orderedList.filter(mod => {
            const matchesCat = tabCategoryFilter === 'all' || mod.category === tabCategoryFilter;
            const matchesQuery = !moduleSearchQuery || 
              mod.label.toLowerCase().includes(moduleSearchQuery.toLowerCase()) ||
              mod.shortLabel.toLowerCase().includes(moduleSearchQuery.toLowerCase()) ||
              mod.description.toLowerCase().includes(moduleSearchQuery.toLowerCase());
            return matchesCat && matchesQuery;
          });

          // Pinned modules
          const pinnedList = pinnedTabs.map(id => MODULES[id]).filter(Boolean);

          // 1. REORDER MODE: Interactive drag, move left/right, and pin positions
          if (controlViewMode === 'reorder') {
            return (
              <div className="bg-stone-50 dark:bg-stone-950 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-200 dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold">
                      <GripVertical size={16} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                        Module Position Studio & Organizer
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Drag and drop items to position them, or use the ◀ and ▶ shift buttons. Click ★ to pin favorites to the front.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={resetTabOrder}
                      className="px-3 py-1.5 text-xs font-bold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                    >
                      <RotateCcw size={12} />
                      <span>Reset Order</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setControlViewMode('strip')}
                      className="px-4 py-1.5 text-xs font-black text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-xl transition-all cursor-pointer shadow-sm"
                    >
                      Done Reordering
                    </button>
                  </div>
                </div>

                {/* Reorderable Items Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                  {orderedList.map((mod, idx) => {
                    const IconComp = mod.icon;
                    const isPinned = pinnedTabs.includes(mod.id);
                    const isDragging = draggedTabId === mod.id;
                    const isDragOver = dragOverTabId === mod.id;

                    return (
                      <div
                        key={mod.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', mod.id);
                          setDraggedTabId(mod.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverTabId !== mod.id) setDragOverTabId(mod.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverTabId === mod.id) setDragOverTabId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverTabId(null);
                          if (draggedTabId) {
                            handleMoveTab(draggedTabId, mod.id);
                            setDraggedTabId(null);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedTabId(null);
                          setDragOverTabId(null);
                        }}
                        className={cn(
                          "group relative bg-white dark:bg-stone-900 p-3 rounded-2xl border transition-all select-none flex items-center justify-between gap-2 shadow-xs cursor-grab active:cursor-grabbing",
                          isDragging ? "opacity-40 scale-95 border-amber-500 border-dashed" : "opacity-100",
                          isDragOver ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-400" : "border-stone-200/80 dark:border-stone-800 hover:border-amber-500/60"
                        )}
                      >
                        {/* Position Number & Grab Handle */}
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-grab shrink-0">
                            <GripVertical size={14} />
                          </div>
                          <span className="text-[10px] font-mono font-black text-stone-400 dark:text-stone-500 shrink-0 w-5">
                            #{idx + 1}
                          </span>
                          <div className={cn("p-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 shrink-0", mod.iconColor)}>
                            <IconComp size={14} />
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                              {mod.label}
                            </h5>
                            <span className="text-[10px] text-stone-400 capitalize truncate block">
                              {mod.category}
                            </span>
                          </div>
                        </div>

                        {/* Position Move & Pin Controls */}
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Pin Toggle */}
                          <button
                            type="button"
                            onClick={(e) => togglePinTab(mod.id, e)}
                            className={cn(
                              "p-1.5 rounded-lg text-xs transition-all cursor-pointer",
                              isPinned
                                ? "text-amber-500 bg-amber-500/10 hover:bg-amber-500/20"
                                : "text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                            )}
                            title={isPinned ? "Unpin from favorites" : "Pin to quick access favorites"}
                          >
                            <Star size={13} className={isPinned ? "fill-amber-500" : ""} />
                          </button>

                          {/* Move Left / Up */}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => shiftTabPosition(mod.id, 'left', e)}
                            className={cn(
                              "p-1.5 rounded-lg text-xs transition-all cursor-pointer",
                              idx === 0
                                ? "text-stone-300 dark:text-stone-700 cursor-not-allowed"
                                : "text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 active:scale-90"
                            )}
                            title="Move item left / earlier in sequence"
                          >
                            <ChevronLeft size={14} />
                          </button>

                          {/* Move Right / Down */}
                          <button
                            type="button"
                            disabled={idx === orderedList.length - 1}
                            onClick={(e) => shiftTabPosition(mod.id, 'right', e)}
                            className={cn(
                              "p-1.5 rounded-lg text-xs transition-all cursor-pointer",
                              idx === orderedList.length - 1
                                ? "text-stone-300 dark:text-stone-700 cursor-not-allowed"
                                : "text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 active:scale-90"
                            )}
                            title="Move item right / later in sequence"
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          // 2. CONSOLIDATED GRID HUB: Functional quadrants organizing all 22 modules
          if (controlViewMode === 'grid') {
            const categoriesDef = [
              {
                id: 'community',
                title: 'Community & Moderation',
                subtitle: 'Gallery submissions, reviews, and community audits',
                icon: ShieldCheck,
                color: 'text-teal-500',
                border: 'border-teal-500/20',
                bg: 'bg-teal-500/5',
                items: orderedList.filter(m => m.category === 'community')
              },
              {
                id: 'operations',
                title: 'Shop & Operations',
                subtitle: 'Fulfillment, orders, site builder, and promotions',
                icon: Package,
                color: 'text-purple-500',
                border: 'border-purple-500/20',
                bg: 'bg-purple-500/5',
                items: orderedList.filter(m => m.category === 'operations')
              },
              {
                id: 'marketing',
                title: 'Growth & Marketing',
                subtitle: 'SEO audit, ad conversion attribution, and events',
                icon: Target,
                color: 'text-amber-500',
                border: 'border-amber-500/20',
                bg: 'bg-amber-500/5',
                items: orderedList.filter(m => m.category === 'marketing')
              },
              {
                id: 'system',
                title: 'Security & Core System',
                subtitle: 'Firestore auditing, CVE checks, and AI scribe tuning',
                icon: Lock,
                color: 'text-rose-500',
                border: 'border-rose-500/20',
                bg: 'bg-rose-500/5',
                items: orderedList.filter(m => m.category === 'system')
              }
            ];

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categoriesDef.map(cat => {
                  const CatIcon = cat.icon;
                  const matchingItems = cat.items.filter(m => {
                    if (!moduleSearchQuery) return true;
                    return m.label.toLowerCase().includes(moduleSearchQuery.toLowerCase()) ||
                      m.description.toLowerCase().includes(moduleSearchQuery.toLowerCase());
                  });

                  if (tabCategoryFilter !== 'all' && tabCategoryFilter !== cat.id) return null;
                  if (matchingItems.length === 0) return null;

                  return (
                    <div
                      key={cat.id}
                      className={cn(
                        "p-4 rounded-3xl border bg-stone-50/60 dark:bg-stone-950/50 flex flex-col justify-between gap-3 shadow-xs",
                        cat.border
                      )}
                    >
                      <div>
                        {/* Domain Category Header */}
                        <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-stone-200/60 dark:border-stone-800">
                          <div className="flex items-center gap-2">
                            <div className={cn("p-1.5 rounded-xl bg-white dark:bg-stone-900 shadow-xs", cat.color)}>
                              <CatIcon size={16} />
                            </div>
                            <div>
                              <h4 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                                {cat.title}
                              </h4>
                              <p className="text-[10px] text-stone-500 dark:text-stone-400">
                                {cat.subtitle}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-stone-400 dark:text-stone-500 bg-white dark:bg-stone-900 px-2 py-0.5 rounded-lg border border-stone-200 dark:border-stone-800">
                            {matchingItems.length}
                          </span>
                        </div>

                        {/* Modules in this Category */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {matchingItems.map(mod => {
                            const IconComp = mod.icon;
                            const isActive = activeTab === mod.id;
                            const isPinned = pinnedTabs.includes(mod.id);

                            return (
                              <button
                                key={mod.id}
                                type="button"
                                onClick={() => {
                                  setActiveTab(mod.id);
                                  setSelectedSubmissionIds([]);
                                }}
                                className={cn(
                                  "p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 group relative",
                                  isActive
                                    ? "bg-stone-900 text-white dark:bg-amber-500 dark:text-slate-950 border-stone-900 dark:border-amber-400 shadow-sm"
                                    : "bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-850 text-stone-900 dark:text-stone-100 border-stone-200/80 dark:border-stone-800"
                                )}
                              >
                                <div className="flex items-start gap-2 min-w-0">
                                  <div className={cn(
                                    "p-1.5 rounded-xl shrink-0 mt-0.5",
                                    isActive
                                      ? "bg-white/10 dark:bg-black/10 text-white dark:text-slate-950"
                                      : cn("bg-stone-100 dark:bg-stone-800", mod.iconColor)
                                  )}>
                                    <IconComp size={15} />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <h5 className="text-xs font-bold truncate">
                                        {mod.label}
                                      </h5>
                                    </div>
                                    <p className={cn(
                                      "text-[10px] leading-tight line-clamp-1 mt-0.5",
                                      isActive ? "text-white/80 dark:text-black/80" : "text-stone-400 dark:text-stone-400"
                                    )}>
                                      {mod.description}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {mod.badge !== undefined && (
                                    <span className={cn(
                                      "text-[10px] px-1.5 py-0.5 rounded-full font-black",
                                      isActive
                                        ? "bg-white text-stone-900 dark:bg-black dark:text-amber-400"
                                        : "bg-amber-500 text-slate-950"
                                    )}>
                                      {mod.badge}
                                    </span>
                                  )}
                                  <div
                                    onClick={(e) => togglePinTab(mod.id, e)}
                                    className={cn(
                                      "p-1 rounded-md opacity-40 group-hover:opacity-100 transition-opacity",
                                      isPinned ? "opacity-100 text-amber-500" : ""
                                    )}
                                    title={isPinned ? "Pinned favorite" : "Pin module"}
                                  >
                                    <Star size={11} className={isPinned ? "fill-amber-500 text-amber-500" : ""} />
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          }

          // 3. STREAMLINED WORKFLOW BAR (Default): Scrollable track with pinned favorites & direct drag
          return (
            <div className="space-y-2.5">
              {/* Pinned Favorites Quick Access Strip */}
              {pinnedList.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 shrink-0 flex items-center gap-1 mr-1">
                    <Star size={11} className="fill-amber-500 text-amber-500" />
                    <span>Pinned:</span>
                  </span>

                  {pinnedList.map(mod => {
                    const IconComp = mod.icon;
                    const isActive = activeTab === mod.id;

                    return (
                      <button
                        key={`pinned-${mod.id}`}
                        type="button"
                        onClick={() => {
                          setActiveTab(mod.id);
                          setSelectedSubmissionIds([]);
                        }}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border",
                          isActive
                            ? "bg-stone-950 dark:bg-amber-500 text-white dark:text-slate-950 font-black border-stone-950 dark:border-amber-400 shadow-sm"
                            : "bg-amber-500/10 dark:bg-amber-500/10 text-stone-800 dark:text-amber-300 border-amber-500/20 hover:bg-amber-500/20"
                        )}
                      >
                        <IconComp size={12} className={isActive ? "" : mod.iconColor} />
                        <span>{mod.shortLabel}</span>
                        {mod.badge !== undefined && (
                          <span className={cn(
                            "text-[9px] px-1 rounded-full font-black",
                            isActive ? "bg-white text-stone-950 dark:bg-slate-950 dark:text-amber-400" : "bg-amber-500 text-slate-950"
                          )}>
                            {mod.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <div className="h-4 w-px bg-stone-300 dark:bg-stone-800 mx-1 shrink-0" />
                </div>
              )}

              {/* Main Scrollable Module Track with Drag Reordering */}
              <div className="relative group">
                <div className="flex bg-stone-100/80 dark:bg-stone-950/70 p-1.5 rounded-2xl w-full overflow-x-auto gap-1 items-center scrollbar-thin scrollbar-thumb-stone-300 dark:scrollbar-thumb-stone-800 border border-stone-200/60 dark:border-stone-850">
                  {filteredList.map((mod, idx) => {
                    const IconComp = mod.icon;
                    const isActive = activeTab === mod.id;
                    const isPinned = pinnedTabs.includes(mod.id);
                    const isDragging = draggedTabId === mod.id;
                    const isDragOver = dragOverTabId === mod.id;

                    return (
                      <div
                        key={mod.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', mod.id);
                          setDraggedTabId(mod.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverTabId !== mod.id) setDragOverTabId(mod.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverTabId === mod.id) setDragOverTabId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverTabId(null);
                          if (draggedTabId) {
                            handleMoveTab(draggedTabId, mod.id);
                            setDraggedTabId(null);
                          }
                        }}
                        className={cn(
                          "relative flex items-center shrink-0 rounded-xl transition-all group/item",
                          isDragging && "opacity-40 scale-95",
                          isDragOver && "ring-2 ring-amber-400 bg-amber-500/20"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab(mod.id);
                            setSelectedSubmissionIds([]);
                          }}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs shrink-0 transition-all cursor-pointer",
                            isActive
                              ? "bg-white dark:bg-stone-850 text-stone-900 dark:text-amber-400 shadow-sm ring-1 ring-black/5 dark:ring-amber-500/30 font-black"
                              : "text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-white/60 dark:hover:bg-stone-800/60"
                          )}
                          title={`${mod.label} - Drag to move position`}
                        >
                          <span className="text-stone-400 opacity-40 group-hover/item:opacity-100 cursor-grab -ml-0.5">
                            <GripVertical size={11} />
                          </span>
                          <IconComp size={13} className={mod.iconColor} />
                          <span>{mod.shortLabel}</span>

                          {mod.badge !== undefined && (
                            <span className={cn(
                              "text-[10px] px-1.5 py-0.2 rounded-full font-black",
                              mod.id === 'pending'
                                ? "bg-orange-500 text-white"
                                : mod.id === 'rejected'
                                  ? "bg-red-500 text-white"
                                  : "bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                            )}>
                              {mod.badge}
                            </span>
                          )}
                        </button>

                        {/* Quick nudge arrows on hover */}
                        <div className="hidden group-hover/item:flex items-center absolute -top-2 right-1 bg-stone-900 dark:bg-stone-800 text-white rounded-md shadow-xs px-0.5 py-0.5 z-20">
                          <button
                            type="button"
                            onClick={(e) => shiftTabPosition(mod.id, 'left', e)}
                            className="p-0.5 hover:text-amber-400 cursor-pointer"
                            title="Shift Left"
                          >
                            <ChevronLeft size={10} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => togglePinTab(mod.id, e)}
                            className="p-0.5 hover:text-amber-400 cursor-pointer"
                            title={isPinned ? "Unpin" : "Pin"}
                          >
                            <Star size={9} className={isPinned ? "fill-amber-400 text-amber-400" : ""} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => shiftTabPosition(mod.id, 'right', e)}
                            className="p-0.5 hover:text-amber-400 cursor-pointer"
                            title="Shift Right"
                          >
                            <ChevronRight size={10} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

      </div>

      {/* Main Grid Content */}
      <AdminModuleErrorBoundary fallbackTitle="Admin Tab Module">
      <Suspense fallback={<AdminTabLoading />}>
        <AnimatePresence mode="popLayout">
          {activeTab === 'operations_hub' ? (
          <motion.div
            key="operations-hub-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminEcommerceOperationsHub availableProducts={availableProducts} />
          </motion.div>
        ) : activeTab === 'aitraining' ? (
          <motion.div
            key="ai-training-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminAiTrainer onNotify={(msg, type) => {
              if (type === 'error') {
                setCouponError(msg);
              } else {
                setCouponSuccess(msg);
              }
            }} />
          </motion.div>
        ) : activeTab === 'blogcomments' ? (
          <motion.div
            key="blogcomments-moderation-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminBlogComments 
              onNavigateToPost={(postId) => {
                if (onNavigate) onNavigate('blog-post', { postId });
              }}
            />
          </motion.div>
        ) : activeTab === 'formsubmissions' ? (
          <motion.div
            key="formsubmissions-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminFormSubmissionsManager />
          </motion.div>
        ) : activeTab === 'reviews' ? (
          <motion.div
            key="reviews-moderation-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminReviewModeration 
              onNavigateToProduct={() => {
                if (onNavigate) onNavigate('store');
              }}
            />
          </motion.div>
        ) : activeTab === 'photomodels' ? (
          <motion.div
            key="photo-models-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminPhotoModels availableProducts={availableProducts} />
          </motion.div>
        ) : activeTab === 'fillermedia' ? (
          <motion.div
            key="filler-media-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminMediaLibrary 
              brandSettings={brandSettings}
              onUpdateBranding={onUpdateBranding}
              onOpenImageOptimizer={() => setActiveTab('imageoptimizer')}
              onSelectMediaForBlog={(url) => {
                if (onNavigate) onNavigate('blog');
              }}
            />
          </motion.div>
        ) : activeTab === 'imageoptimizer' ? (
          <motion.div
            key="image-optimizer-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminImageOptimizer 
              availableProducts={availableProducts}
              brandSettings={brandSettings}
              onUpdateBranding={onUpdateBranding}
              onNavigateToTab={(tab) => setActiveTab(tab as any)}
            />
          </motion.div>
        ) : activeTab === 'sandbox' ? (
          <motion.div
            key="sandbox-manager-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminSandboxManager />
          </motion.div>
        ) : activeTab === 'security' ? (
          <motion.div
            key="security-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminSecurityAuditor />
          </motion.div>
        ) : activeTab === 'roles' ? (
          <motion.div
            key="roles-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminRolesManagement />
          </motion.div>
        ) : activeTab === 'seasonal' ? (
          <motion.div
            key="seasonal-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminSeasonalManager availableProducts={availableProducts} />
          </motion.div>
        ) : activeTab === 'secretlinks' ? (
          <motion.div
            key="secret-links-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminSecretLinksManager 
              availableProducts={availableProducts}
              pageLayouts={pageLayouts}
              onNavigate={onNavigate}
              onRefreshProducts={onRefreshProducts}
            />
          </motion.div>
        ) : activeTab === 'royalties' ? (
          <motion.div
            key="royalties-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminRoyaltyManagement catalogProducts={availableProducts} />
          </motion.div>
        ) : activeTab === 'affiliates' ? (
          <motion.div
            key="affiliates-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminAffiliateManagement 
              availableProducts={availableProducts}
              onNavigate={(view) => {
                if (onNavigate) {
                  onNavigate(view);
                } else {
                  window.history.pushState({}, '', `/?view=${view}`);
                  window.dispatchEvent(new Event('popstate'));
                }
              }} 
            />
          </motion.div>
        ) : activeTab === 'newsletter' ? (
          <motion.div
            key="newsletter-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminNewsletterEngine 
              availableProducts={availableProducts}
              onNavigate={(view) => {
                if (onNavigate) {
                  onNavigate(view);
                } else {
                  window.history.pushState({}, '', `/?view=${view}`);
                  window.dispatchEvent(new Event('popstate'));
                }
              }} 
            />
          </motion.div>
        ) : activeTab === 'automations' ? (
          <motion.div
            key="email-automations-hub-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminEmailAutomationsHub />
          </motion.div>
        ) : activeTab === 'seo' ? (
          <motion.div
            key="seo-audit-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <SeoAuditDashboard availableProducts={availableProducts} onRefreshProducts={onRefreshProducts} />
          </motion.div>
        ) : activeTab === 'analytics' ? (
          <motion.div
            key="analytics-ads-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AnalyticsAdsDashboard availableProducts={availableProducts} onRefreshProducts={onRefreshProducts} />
          </motion.div>
        ) : activeTab === 'receipts' ? (
          <motion.div
            key="receipts-email-customizer-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminEmailManager />
          </motion.div>
        ) : activeTab === 'notifications' ? (
          <motion.div
            key="discord-notifications-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <DiscordNotificationManager />
          </motion.div>
        ) : activeTab === 'orders' ? (
          <motion.div
            key="orders-management-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <AdminOrdersManagement onNavigateToCustomer={(customerEmailOrId) => {
              setActiveTab('clients');
            }} />
          </motion.div>
        ) : activeTab === 'clients' ? (
          <motion.div
            key="client-management-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <ClientManagement 
              onOpenNewsletters={() => setActiveTab('newsletter')} 
              onNavigateToRoles={() => setActiveTab('roles')}
            />
          </motion.div>
        ) : activeTab === 'finance' ? (
          <motion.div
            key="finance-dashboard-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <FinanceDashboard initialSubTab={financeInitialSubTab} />
          </motion.div>
        ) : activeTab === 'builder' ? (
          <motion.div
            key="page-builder-viewport"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="w-full"
          >
            <PageBuilder />
          </motion.div>
        ) : activeTab === 'coupons' ? (
          <motion.div
            key="coupons-management-deck"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-6 mb-24 font-sans"
          >
            {/* Promos Hub Sub-Navigation: Auto Discounts vs Promo Codes */}
            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-stone-100 dark:bg-stone-800/80 rounded-2xl w-fit border border-stone-200 dark:border-stone-700">
              <button
                type="button"
                onClick={() => setPromoSubTab('autodiscounts')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
                  promoSubTab === 'autodiscounts'
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white"
                )}
              >
                <Zap size={14} className={promoSubTab === 'autodiscounts' ? "text-amber-200" : "text-amber-500"} />
                <span>Store-Wide Auto Discounts</span>
              </button>

              <button
                type="button"
                onClick={() => setPromoSubTab('coupons')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
                  promoSubTab === 'coupons'
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white"
                )}
              >
                <Tag size={14} className={promoSubTab === 'coupons' ? "text-amber-200" : "text-amber-500"} />
                <span>Promo Codes & Coupons</span>
              </button>

              <button
                type="button"
                onClick={() => setPromoSubTab('onetime')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
                  promoSubTab === 'onetime'
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white"
                )}
              >
                <Key size={14} className={promoSubTab === 'onetime' ? "text-amber-200" : "text-amber-500"} />
                <span>One-Time Signup Codes</span>
              </button>
            </div>

            {promoSubTab === 'autodiscounts' ? (
              <AdminAutoDiscounts 
                onNotify={(msg, type) => {
                  if (type === 'error') {
                    setCouponError(msg);
                  } else {
                    setCouponSuccess(msg);
                  }
                }}
                availableProducts={availableProducts}
              />
            ) : promoSubTab === 'onetime' ? (
              <AdminOneTimeCodes
                onOpenEmailBuilder={() => setActiveTab('receipts')}
                availableProducts={availableProducts}
              />
            ) : (
              <>
                {/* Coupon Deck Header Card */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 p-8 rounded-[32px] text-white shadow-md relative overflow-hidden">
              <div className="absolute right-0 bottom-0 translate-x-10 translate-y-10 opacity-10">
                <Tag size={300} />
              </div>
              <div className="relative z-10 space-y-2">
                <div className="inline-flex items-center gap-1.5 bg-white/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
                  <Tag size={11} className="text-white" />
                  Promo Coupons Admin Center
                </div>
                <h2 className="text-2xl font-black tracking-tight leading-none mt-1 text-white">Forge Promos & Codes</h2>
                <p className="text-white/80 text-xs md:text-sm font-medium max-w-2xl leading-relaxed pt-1">
                  Design powerful discount strategies to reward loyal adventurers. Create custom percentage off coupons, set flat-rate deductions, and define minimum subtotal tiers. All codes are indexed and computed instantly at checkout.
                </p>
              </div>
            </div>

            {/* Error and Success Notifications */}
            {couponError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-2xl font-bold flex items-center gap-2 animate-fadeIn">
                <span className="text-sm">⚠️</span>
                <span>{couponError}</span>
              </div>
            )}
            {couponSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs px-4 py-3 rounded-2xl font-bold flex items-center gap-2 animate-fadeIn">
                <span className="text-sm">✨</span>
                <span>{couponSuccess}</span>
              </div>
            )}

            {/* Promotion Stacking Policy Banner */}
            <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                  <ShieldCheck size={18} />
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                      Non-Stacking Promotion Policy Active
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      Customer Tag Discounts Always Apply
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 leading-relaxed">
                    Promotions <strong>do not stack</strong> on top of each other unless <strong>Allow Stacking</strong> is explicitly enabled on the promotion. Anyone with a <strong>Customer Tag discount</strong> (e.g., <em>Friends &amp; Family</em>, <em>VIP Blacksmith</em>, <em>Guild Staff</em>) still receives their Customer Tag discount alongside a promotion.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Creator / Editor Form */}
              <div className="lg:col-span-1 bg-white dark:bg-stone-900 p-6 rounded-[24px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-4 h-fit">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    {editingCouponId ? <Edit3 size={18} className="text-amber-500" /> : <PlusCircle size={18} className="text-amber-500" />}
                    <h3 className="font-extrabold text-sm text-gray-900 dark:text-stone-100 uppercase tracking-wide font-sans">
                      {editingCouponId ? `Edit Promo (${couponCode})` : 'Forge Promo Coupon'}
                    </h3>
                  </div>
                  {editingCouponId ? (
                    <button
                      type="button"
                      onClick={handleCancelEditCoupon}
                      className="text-[9px] font-mono font-bold uppercase text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 rounded-full border border-red-200 dark:border-red-800 cursor-pointer hover:bg-red-100"
                    >
                      Cancel Edit
                    </button>
                  ) : (
                    <span className="text-[9px] font-mono font-bold uppercase text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                      Rule Engine
                    </span>
                  )}
                </div>

                {/* Quick Strategy Presets */}
                <div>
                  <label className="block text-[9px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider mb-1.5 font-mono flex items-center gap-1">
                    <Sparkles size={11} className="text-amber-500" />
                    <span>Quick Strategy Presets</span>
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('FORGE15');
                        setCouponDiscountType('percent');
                        setCouponDiscountValue(15);
                        setCouponMinSubtotal(30);
                        setCouponMinItems(1);
                        setCouponRequiredCategory('all');
                        setCouponRequireGuildMember(false);
                        setCouponFreeShipping(false);
                        setCouponFirstTimeOnly(false);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('Grand Opening Celebration: 15% off custom guild armor sets and party equipment ($30 min).');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      🎉 Grand Opening (15% off)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('PARTYPACK20');
                        setCouponDiscountType('percent');
                        setCouponDiscountValue(20);
                        setCouponMinSubtotal(65);
                        setCouponMinItems(3);
                        setCouponRequiredCategory('all');
                        setCouponRequireGuildMember(false);
                        setCouponFreeShipping(false);
                        setCouponFirstTimeOnly(false);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('Full Adventuring Party Pack: 20% off when equipping 3 or more gear pieces ($65 min spend).');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      🛡️ Party (3+ items, 20% off)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('DRAGONHOARD25');
                        setCouponDiscountType('percent');
                        setCouponDiscountValue(25);
                        setCouponMinSubtotal(100);
                        setCouponMinItems(5);
                        setCouponRequiredCategory('all');
                        setCouponRequireGuildMember(false);
                        setCouponFreeShipping(false);
                        setCouponFirstTimeOnly(false);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('Dragon Hoard Mega Raid: 25% off massive guild orders of 5 or more items ($100 min spend).');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      🐉 Dragon Hoard (5+ items, 25%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('FREESHIP50');
                        setCouponDiscountType('flat');
                        setCouponDiscountValue(0);
                        setCouponMinSubtotal(50);
                        setCouponMinItems(1);
                        setCouponRequiredCategory('all');
                        setCouponRequireGuildMember(false);
                        setCouponFreeShipping(true);
                        setCouponFirstTimeOnly(false);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('Dispatch Griffin Courier: 100% Free Shipping on orders of $50 or more across the realm.');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      🦅 Free Shipping ($50 min)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('FIRSTQUEST');
                        setCouponDiscountType('flat');
                        setCouponDiscountValue(10);
                        setCouponMinSubtotal(45);
                        setCouponMinItems(1);
                        setCouponRequiredCategory('all');
                        setCouponRequireGuildMember(true);
                        setCouponFreeShipping(false);
                        setCouponFirstTimeOnly(true);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('First Quest Bounty: $10.00 off your very first guild order when logged in ($45 min spend).');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      🌟 1st Quest ($10 off)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('APPARELHERO');
                        setCouponDiscountType('percent');
                        setCouponDiscountValue(15);
                        setCouponMinSubtotal(25);
                        setCouponMinItems(1);
                        setCouponRequiredCategory('apparel');
                        setCouponRequireGuildMember(false);
                        setCouponFreeShipping(false);
                        setCouponFirstTimeOnly(false);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('Hero Wardrobe Bonus: 15% off any Apparel & Cloaks order ($25 min spend).');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      👕 Apparel Only (15% off)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('GUILDFORGE');
                        setCouponDiscountType('percent');
                        setCouponDiscountValue(15);
                        setCouponMinSubtotal(35);
                        setCouponMinItems(1);
                        setCouponRequiredCategory('all');
                        setCouponRequireGuildMember(true);
                        setCouponFreeShipping(false);
                        setCouponFirstTimeOnly(false);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('VIP Guild Patron Exclusive: 15% off forged equipment for signed-in guild adventurers ($35 min).');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      👑 Members Only (15% off)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('FLAT5OFF');
                        setCouponDiscountType('flat');
                        setCouponDiscountValue(5);
                        setCouponMinSubtotal(25);
                        setCouponMinItems(1);
                        setCouponRequiredCategory('all');
                        setCouponRequireGuildMember(false);
                        setCouponFreeShipping(false);
                        setCouponFirstTimeOnly(false);
                        setCouponMinLoyaltyTier('all');
                        setCouponDescription('Guild Coin Bounty: $5.00 instant deduction on orders of $25 or more.');
                      }}
                      className="p-1.5 text-left rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 transition-all cursor-pointer"
                    >
                      🪙 Flat $5 Off ($25 min)
                    </button>
                  </div>
                </div>

                <form onSubmit={handleCreateCoupon} className="space-y-3.5">
                  <div>
                    <label className="block text-[9px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider mb-1 font-mono">Coupon Code</label>
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="e.g. FORGE15 or PARTYPACK20"
                      className="w-full bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100 font-mono"
                      required
                    />
                    <p className="text-[8px] text-gray-400 dark:text-stone-400 mt-1">Entered by adventurers at checkout. Automatically uppercased.</p>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider mb-1 font-mono">Discount Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCouponDiscountType('percent');
                          if (couponDiscountValue > 100) setCouponDiscountValue(10);
                        }}
                        className={cn(
                          "py-2 text-xs font-bold rounded-xl transition-all border flex items-center justify-center gap-1.5 cursor-pointer",
                          couponDiscountType === 'percent'
                            ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                            : "bg-white dark:bg-stone-800 text-gray-500 dark:text-stone-400 border-gray-200 dark:border-stone-700 hover:bg-gray-50 dark:hover:bg-stone-750"
                        )}
                      >
                        <Percent size={12} />
                        <span>Percentage %</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCouponDiscountType('flat')}
                        className={cn(
                          "py-2 text-xs font-bold rounded-xl transition-all border flex items-center justify-center gap-1.5 cursor-pointer",
                          couponDiscountType === 'flat'
                            ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                            : "bg-white dark:bg-stone-800 text-gray-500 dark:text-stone-400 border-gray-200 dark:border-stone-700 hover:bg-gray-50 dark:hover:bg-stone-750"
                        )}
                      >
                        <DollarSign size={12} />
                        <span>Flat Cash $</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider mb-1 font-mono">
                        {couponDiscountType === 'percent' ? 'Discount Rate %' : 'Flat Off Value $'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={couponDiscountType === 'percent' ? "100" : "10000"}
                        value={couponDiscountValue || ''}
                        onChange={(e) => setCouponDiscountValue(Math.max(1, Number(e.target.value)))}
                        className="w-full bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider mb-1 font-mono">Min Spend ($)</label>
                      <input
                        type="number"
                        min="0"
                        value={couponMinSubtotal || 0}
                        onChange={(e) => setCouponMinSubtotal(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                      />
                    </div>
                  </div>

                  {/* Promotion Target Scope (All Items, Single Item, or Group of Items) */}
                  <div className="p-3 rounded-xl bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/20 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-400 tracking-wider flex items-center gap-1 font-mono">
                        <Target size={12} className="text-amber-600" />
                        <span>Promotion Scope & Item Targeting</span>
                      </label>
                      <span className="text-[9px] font-bold text-stone-500 font-mono">
                        {couponTargetType === 'all' && 'All Products'}
                        {couponTargetType === 'single' && '1 Specific Item'}
                        {couponTargetType === 'group' && `${couponSelectedProductIds.length} Items in Group`}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCouponTargetType('all');
                          setCouponSelectedProductIds([]);
                        }}
                        className={cn(
                          "py-2 px-1 text-[10px] font-black rounded-xl border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer text-center",
                          couponTargetType === 'all'
                            ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                            : "bg-white dark:bg-stone-850 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800"
                        )}
                      >
                        <Globe size={13} />
                        <span>All Items</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCouponTargetType('single');
                          if (couponSelectedProductIds.length > 1) {
                            setCouponSelectedProductIds(couponSelectedProductIds.slice(0, 1));
                          } else if (couponSelectedProductIds.length === 0 && availableProducts.length > 0) {
                            setCouponSelectedProductIds([availableProducts[0].id]);
                          }
                        }}
                        className={cn(
                          "py-2 px-1 text-[10px] font-black rounded-xl border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer text-center",
                          couponTargetType === 'single'
                            ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                            : "bg-white dark:bg-stone-850 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800"
                        )}
                      >
                        <Target size={13} />
                        <span>Single Item</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCouponTargetType('group');
                        }}
                        className={cn(
                          "py-2 px-1 text-[10px] font-black rounded-xl border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer text-center",
                          couponTargetType === 'group'
                            ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                            : "bg-white dark:bg-stone-850 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800"
                        )}
                      >
                        <Package size={13} />
                        <span>Group of Items</span>
                      </button>
                    </div>

                    {/* Single Item Selector */}
                    {couponTargetType === 'single' && (
                      <div className="space-y-2 pt-1 border-t border-amber-500/10">
                        <div className="relative">
                          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                          <input
                            type="text"
                            value={couponProductSearch}
                            onChange={(e) => setCouponProductSearch(e.target.value)}
                            placeholder="Search catalog to pick single item..."
                            className="w-full pl-7 pr-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                          />
                        </div>

                        {/* Selected single item preview card */}
                        {couponSelectedProductIds.length > 0 && (() => {
                          const selectedP = availableProducts.find(p => String(p.id) === String(couponSelectedProductIds[0]));
                          if (!selectedP) return null;
                          return (
                            <div className="flex items-center gap-2 p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-left">
                              <img
                                src={selectedP.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=120'}
                                alt={selectedP.name}
                                className="w-9 h-9 rounded-lg object-cover shrink-0 border border-amber-200 dark:border-amber-700"
                              />
                              <div className="flex-1 min-w-0">
                                <span className="text-[8px] font-mono font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">Targeted Item</span>
                                <h5 className="text-[11px] font-black text-stone-900 dark:text-stone-100 truncate">{selectedP.name}</h5>
                                <span className="text-[9px] text-stone-500 dark:text-stone-400 font-mono">ID: {selectedP.id} • ${Number(selectedP.startingPrice || 24.99).toFixed(2)}</span>
                              </div>
                              <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200">
                                Selected
                              </span>
                            </div>
                          );
                        })()}

                        {/* Searchable Products List */}
                        <div className="max-h-40 overflow-y-auto space-y-1 p-1 bg-white/50 dark:bg-stone-900/50 rounded-xl border border-stone-200/60 dark:border-stone-800">
                          {availableProducts
                            .filter(p => !couponProductSearch || (p.name || '').toLowerCase().includes(couponProductSearch.toLowerCase()) || String(p.id).includes(couponProductSearch))
                            .slice(0, 30)
                            .map(p => {
                              const isSelected = couponSelectedProductIds.map(String).includes(String(p.id));
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => setCouponSelectedProductIds([p.id])}
                                  className={cn(
                                    "w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition-all cursor-pointer border text-xs",
                                    isSelected
                                      ? "bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 font-bold"
                                      : "bg-white dark:bg-stone-850 border-transparent hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300"
                                  )}
                                >
                                  <img
                                    src={p.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=120'}
                                    alt={p.name}
                                    className="w-7 h-7 rounded object-cover shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-[11px] truncate leading-tight">{p.name}</div>
                                    <div className="text-[9px] text-stone-400 font-mono">#{p.id} • {p.category || 'Gear'}</div>
                                  </div>
                                  <div className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded", isSelected ? "bg-amber-500 text-white" : "text-stone-400")}>
                                    {isSelected ? 'Active' : 'Pick'}
                                  </div>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {/* Group of Items Selector */}
                    {couponTargetType === 'group' && (
                      <div className="space-y-2 pt-1 border-t border-amber-500/10">
                        {/* Quick filter/select action chips */}
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const apparelIds = availableProducts.filter(p => (p.category || '').toLowerCase().includes('apparel') || (p.name || '').toLowerCase().includes('tee') || (p.name || '').toLowerCase().includes('shirt') || (p.name || '').toLowerCase().includes('hoodie')).map(p => p.id);
                              setCouponSelectedProductIds(Array.from(new Set([...couponSelectedProductIds, ...apparelIds])));
                            }}
                            className="px-2 py-0.5 text-[8.5px] font-bold rounded-md bg-stone-100 dark:bg-stone-800 hover:bg-amber-50 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition cursor-pointer"
                          >
                            + All Apparel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const drinkwareIds = availableProducts.filter(p => (p.category || '').toLowerCase().includes('drink') || (p.name || '').toLowerCase().includes('mug') || (p.name || '').toLowerCase().includes('stein')).map(p => p.id);
                              setCouponSelectedProductIds(Array.from(new Set([...couponSelectedProductIds, ...drinkwareIds])));
                            }}
                            className="px-2 py-0.5 text-[8.5px] font-bold rounded-md bg-stone-100 dark:bg-stone-800 hover:bg-amber-50 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition cursor-pointer"
                          >
                            + All Drinkware
                          </button>
                          <button
                            type="button"
                            onClick={() => setCouponSelectedProductIds([])}
                            className="px-2 py-0.5 text-[8.5px] font-bold rounded-md bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition cursor-pointer ml-auto"
                          >
                            Clear
                          </button>
                        </div>

                        <div className="relative">
                          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                          <input
                            type="text"
                            value={couponProductSearch}
                            onChange={(e) => setCouponProductSearch(e.target.value)}
                            placeholder="Filter products to add to group..."
                            className="w-full pl-7 pr-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                          />
                        </div>

                        {/* Selected items count banner */}
                        <div className="flex items-center justify-between text-[9px] font-mono px-2 py-1 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 rounded-lg border border-purple-200 dark:border-purple-800">
                          <span className="font-bold flex items-center gap-1">
                            <Package size={10} />
                            <span>{couponSelectedProductIds.length} item(s) in Group Promotion</span>
                          </span>
                          <span>{couponSelectedProductIds.length > 0 ? 'Qualified' : 'Select at least 1'}</span>
                        </div>

                        {/* Scrollable list with multi-select checkboxes */}
                        <div className="max-h-44 overflow-y-auto space-y-1 p-1 bg-white/50 dark:bg-stone-900/50 rounded-xl border border-stone-200/60 dark:border-stone-800">
                          {availableProducts
                            .filter(p => !couponProductSearch || (p.name || '').toLowerCase().includes(couponProductSearch.toLowerCase()) || String(p.id).includes(couponProductSearch))
                            .slice(0, 40)
                            .map(p => {
                              const isChecked = couponSelectedProductIds.map(String).includes(String(p.id));
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    if (isChecked) {
                                      setCouponSelectedProductIds(couponSelectedProductIds.filter(id => String(id) !== String(p.id)));
                                    } else {
                                      setCouponSelectedProductIds([...couponSelectedProductIds, p.id]);
                                    }
                                  }}
                                  className={cn(
                                    "w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition-all cursor-pointer border text-xs",
                                    isChecked
                                      ? "bg-purple-50 dark:bg-purple-950/60 border-purple-300 dark:border-purple-700 font-bold"
                                      : "bg-white dark:bg-stone-850 border-transparent hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300"
                                  )}
                                >
                                  <div className="text-purple-600 dark:text-purple-400">
                                    {isChecked ? <CheckSquare size={13} /> : <Square size={13} className="text-stone-300" />}
                                  </div>
                                  <img
                                    src={p.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=120'}
                                    alt={p.name}
                                    className="w-7 h-7 rounded object-cover shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-[11px] truncate leading-tight">{p.name}</div>
                                    <div className="text-[9px] text-stone-400 font-mono">#{p.id} • {p.category || 'Gear'}</div>
                                  </div>
                                  <span className="text-[9px] font-mono text-stone-500 dark:text-stone-400">
                                    ${Number(p.startingPrice || 24.99).toFixed(0)}
                                  </span>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Qualification Criteria: Item Count, Category, Perks & Audience */}
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700 space-y-2.5">
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1">
                      <Target size={11} />
                      <span>Qualification & Perk Rules:</span>
                    </span>

                    {/* Min Items with Quick Buttons */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[9px] font-bold text-stone-600 dark:text-stone-300 flex items-center gap-1">
                          <Package size={11} className="text-amber-500" />
                          <span>Number of Items at Checkout</span>
                        </label>
                        <span className="text-[9px] font-mono font-bold text-amber-600 dark:text-amber-400">
                          {couponMinItems > 1 ? `Requires ${couponMinItems}+ items` : 'Any quantity (1+)'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={couponMinItems || 1}
                          onChange={(e) => setCouponMinItems(Math.max(1, Number(e.target.value)))}
                          className="w-20 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                        />
                        <div className="flex items-center gap-1 flex-1">
                          {[1, 2, 3, 5].map(cnt => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setCouponMinItems(cnt)}
                              className={cn(
                                "flex-1 py-1 text-[9px] font-bold rounded-md border transition-all cursor-pointer",
                                couponMinItems === cnt
                                  ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                                  : "bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                              )}
                            >
                              {cnt === 1 ? '1' : `${cnt}+`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[9px] font-bold text-stone-600 dark:text-stone-300 mb-1 flex items-center gap-1">
                          <Layers size={11} className="text-amber-500" />
                          <span>Gear Category</span>
                        </label>
                        <select
                          value={couponRequiredCategory}
                          onChange={(e) => setCouponRequiredCategory(e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100 cursor-pointer"
                        >
                          <option value="all">All Storewide</option>
                          <option value="apparel">Apparel & Cloaks</option>
                          <option value="drinkware">Drinkware & Steins</option>
                          <option value="accessories">Quest Accessories</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[9px] font-bold text-stone-600 dark:text-stone-300 mb-1 flex items-center gap-1">
                          <Crown size={11} className="text-amber-500" />
                          <span>Loyalty Tier</span>
                        </label>
                        <select
                          value={couponMinLoyaltyTier}
                          onChange={(e) => setCouponMinLoyaltyTier(e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100 cursor-pointer"
                        >
                          <option value="all">All Adventurers</option>
                          <option value="bronze">Bronze & Above</option>
                          <option value="silver">Silver & Above</option>
                          <option value="gold">Gold & Above</option>
                          <option value="mithril">Mithril VIP Only</option>
                        </select>
                      </div>
                    </div>

                    {/* Toggles: Guild Members, First Quest Only, Free Shipping Perk */}
                    <div className="pt-1.5 border-t border-stone-200/60 dark:border-stone-700/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[9px] font-bold text-stone-600 dark:text-stone-300 flex items-center gap-1 cursor-pointer">
                          <Lock size={11} className={couponRequireGuildMember ? "text-amber-500" : "text-stone-400"} />
                          <span>Guild Members Only</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setCouponRequireGuildMember(!couponRequireGuildMember)}
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase transition-all cursor-pointer border",
                            couponRequireGuildMember
                              ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                              : "bg-white dark:bg-stone-900 text-stone-500 border-stone-300 dark:border-stone-700"
                          )}
                        >
                          {couponRequireGuildMember ? "🛡️ Members Only" : "Open to All"}
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <label className="text-[9px] font-bold text-stone-600 dark:text-stone-300 flex items-center gap-1 cursor-pointer">
                          <Sparkles size={11} className={couponFirstTimeOnly ? "text-indigo-500" : "text-stone-400"} />
                          <span>First Quest Only (1st Order)</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setCouponFirstTimeOnly(!couponFirstTimeOnly)}
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase transition-all cursor-pointer border",
                            couponFirstTimeOnly
                              ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                              : "bg-white dark:bg-stone-900 text-stone-500 border-stone-300 dark:border-stone-700"
                          )}
                        >
                          {couponFirstTimeOnly ? "🌟 New Adventurers" : "Any Customer"}
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <label className="text-[9px] font-bold text-stone-600 dark:text-stone-300 flex items-center gap-1 cursor-pointer">
                          <Truck size={11} className={couponFreeShipping ? "text-emerald-500" : "text-stone-400"} />
                          <span>Griffin Courier Perk (Free Shipping)</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setCouponFreeShipping(!couponFreeShipping)}
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase transition-all cursor-pointer border",
                            couponFreeShipping
                              ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                              : "bg-white dark:bg-stone-900 text-stone-500 border-stone-300 dark:border-stone-700"
                          )}
                        >
                          {couponFreeShipping ? "🦅 Free Shipping" : "Normal Rates"}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider mb-1 font-mono">Promo Campaign Description</label>
                    <textarea
                      value={couponDescription}
                      onChange={(e) => setCouponDescription(e.target.value)}
                      placeholder="e.g. Equipping 3+ party pieces unlocks 20% off total cart."
                      rows={2}
                      className="w-full bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100 resize-none"
                    />
                  </div>

                  {/* Promotion Stacking Policy: Defaults to Non-Stackable */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70">
                    <div className="text-left pr-2">
                      <span className="text-[10px] font-bold text-gray-900 dark:text-stone-200 flex items-center gap-1">
                        <Layers size={11} className="text-amber-600 dark:text-amber-400" />
                        <span>Allow Stacking with Other Promos</span>
                      </span>
                      <span className="text-[8.5px] text-gray-500 dark:text-stone-400 block leading-snug mt-0.5">
                        Default is Non-Stackable. Customer Tag discounts always apply regardless.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCouponAllowStacking(!couponAllowStacking)}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[9px] font-bold uppercase transition-all cursor-pointer border flex items-center gap-1 shrink-0",
                        couponAllowStacking
                          ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                          : "bg-white dark:bg-stone-900 text-stone-500 border-stone-300 dark:border-stone-700"
                      )}
                    >
                      {couponAllowStacking ? (
                        <>
                          <ToggleRight size={13} />
                          <span>Stackable</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft size={13} />
                          <span>No Stack</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Initial Active Status: Defaults to Inactive / Paused */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700">
                    <div className="text-left">
                      <span className="text-[10px] font-bold text-gray-900 dark:text-stone-200 block">Initial Coupon Status</span>
                      <span className="text-[9px] text-gray-400 dark:text-stone-400 block">Default is Paused (inactive) until you say so</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCouponStartActive(!couponStartActive)}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[9px] font-bold uppercase transition-all cursor-pointer border flex items-center gap-1",
                        couponStartActive
                          ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                          : "bg-white dark:bg-stone-900 text-stone-500 border-stone-300 dark:border-stone-700"
                      )}
                    >
                      {couponStartActive ? (
                        <>
                          <ToggleRight size={13} />
                          <span>Start Active</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft size={13} />
                          <span>Start Inactive</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {editingCouponId && (
                      <button
                        type="button"
                        onClick={handleCancelEditCoupon}
                        className="px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 text-xs font-bold transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm shadow-amber-500/10 cursor-pointer"
                    >
                      {editingCouponId ? <Check size={14} /> : <PlusCircle size={14} />}
                      <span>{editingCouponId ? 'Save Promo Changes' : 'Forge Promo Coupon'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Coupons List */}
              <div className="lg:col-span-2 bg-white dark:bg-stone-900 p-6 rounded-[24px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-stone-800">
                  <div className="flex items-center gap-2">
                    <Tag size={18} className="text-orange-500" />
                    <div>
                      <h3 className="font-extrabold text-sm text-gray-900 dark:text-stone-100 uppercase tracking-wide font-sans flex items-center gap-2">
                        <span>Live Promo Registry</span>
                        <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                          {coupons.filter(c => c.isActive).length} Active / {coupons.length} Total
                        </span>
                      </h3>
                      <p className="text-[10px] text-stone-400">All registered coupons validated in real time during checkout.</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Active & Inactive Filter Tabs */}
                    <div className="flex items-center gap-1 bg-gray-100 dark:bg-stone-800 p-1 rounded-xl">
                      {(['all', 'active', 'inactive'] as const).map((filter) => (
                        <button
                          key={filter}
                          type="button"
                          onClick={() => setCouponFilter(filter)}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer",
                            couponFilter === filter
                              ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-xs"
                              : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
                          )}
                        >
                          {filter === 'all' && `All (${coupons.length})`}
                          {filter === 'active' && `Active (${coupons.filter(c => c.isActive).length})`}
                          {filter === 'inactive' && `Inactive (${coupons.filter(c => !c.isActive).length})`}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDeactivateAllCoupons}
                        disabled={isSyncingCoupons}
                        className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/40 border border-red-200 dark:border-red-800 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs shrink-0 disabled:opacity-50"
                        title="Deactivate and pause all coupons across the store"
                      >
                        <Pause size={12} className="text-red-500" />
                        <span>Pause All Promos</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSyncExistingCoupons}
                        disabled={isSyncingCoupons}
                        className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:text-stone-900 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm shrink-0 disabled:opacity-50"
                        title="Synchronize all default Forge promo codes (FORGE15, FORGE10, COZYWELCOME, GUILDEMBER15, GUILDFORGE, PARTYPACK20, APPARELHERO) into Firestore as Inactive"
                      >
                        <Zap size={13} className={isSyncingCoupons ? "animate-spin text-amber-400" : "text-amber-400"} />
                        <span>{isSyncingCoupons ? "Syncing..." : "⚡ Sync Forge Promos"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {loadingCoupons ? (
                  <div className="py-20 text-center text-xs font-semibold text-gray-400 dark:text-stone-400">
                    Connecting to the Forge registry...
                  </div>
                ) : coupons.length === 0 ? (
                  <div className="py-24 text-center space-y-3">
                    <div className="text-3xl">🎟️</div>
                    <p className="text-xs font-bold text-gray-500 dark:text-stone-400">No promo coupons in registry.</p>
                    <p className="text-[10px] text-gray-400 dark:text-stone-500">Click "⚡ Sync Forge Promos" or forge a custom promo on the left.</p>
                  </div>
                ) : coupons.filter(c => couponFilter === 'all' || (couponFilter === 'active' ? c.isActive : !c.isActive)).length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <p className="text-xs font-bold text-gray-500 dark:text-stone-400">
                      No {couponFilter} promo coupons found.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCouponFilter('all')}
                      className="text-amber-600 text-[11px] font-bold hover:underline cursor-pointer"
                    >
                      View all promo coupons
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {coupons
                      .filter(c => couponFilter === 'all' || (couponFilter === 'active' ? c.isActive : !c.isActive))
                      .map((coupon) => (
                      <div 
                        key={coupon.id} 
                        className={cn(
                          "p-4 rounded-2xl border transition-all relative flex flex-col justify-between min-h-[175px]",
                          coupon.isActive 
                            ? "bg-white dark:bg-stone-850 border-orange-100/80 dark:border-stone-700/80 shadow-sm hover:border-amber-300" 
                            : "bg-gray-50/50 dark:bg-stone-850/50 border-gray-200 dark:border-stone-800 opacity-75"
                        )}
                      >
                        <div>
                          <div className="flex justify-between items-start gap-2 mb-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono font-black text-[11px] px-2.5 py-1 rounded-lg border border-amber-200/60 dark:border-amber-800/80 uppercase tracking-wider shadow-xs">
                                {coupon.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(coupon.code);
                                  setCouponSuccess(`Copied "${coupon.code}" to clipboard!`);
                                }}
                                className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded transition-colors cursor-pointer"
                                title="Copy coupon code"
                              >
                                <Copy size={11} />
                              </button>
                            </div>

                            <div className="flex gap-1 items-center">
                              {/* Quick Stackable / Non-Stackable Toggle */}
                              <button
                                type="button"
                                onClick={() => handleToggleCouponStacking(coupon.id, Boolean(coupon.allowStacking))}
                                className={cn(
                                  "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider cursor-pointer transition-all border",
                                  coupon.allowStacking
                                    ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                    : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-400 border-stone-200 dark:border-stone-700"
                                )}
                                title={coupon.allowStacking ? "Stackable with other promotions (click to make Non-Stackable)" : "Non-Stackable with other promotions (click to allow stacking)"}
                              >
                                <Layers size={11} />
                                <span>{coupon.allowStacking ? 'Stackable' : 'No Stack'}</span>
                              </button>

                              {/* Active / Inactive Toggle Switch */}
                              <button
                                type="button"
                                onClick={() => handleToggleCouponActive(coupon.id, Boolean(coupon.isActive))}
                                className={cn(
                                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all border",
                                  coupon.isActive 
                                    ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800" 
                                    : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-400 border-stone-200 dark:border-stone-700"
                                )}
                                title={coupon.isActive ? "Click to deactivate coupon" : "Click to activate coupon"}
                              >
                                {coupon.isActive ? (
                                  <>
                                    <ToggleRight size={14} className="text-emerald-600 dark:text-emerald-400" />
                                    <span>Active</span>
                                  </>
                                ) : (
                                  <>
                                    <ToggleLeft size={14} className="text-stone-400" />
                                    <span>Inactive</span>
                                  </>
                                )}
                              </button>

                              {/* Edit Button */}
                              <button
                                type="button"
                                onClick={() => handleEditCoupon(coupon)}
                                className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg transition-all cursor-pointer"
                                title="Edit Promotion & Stacking Options"
                              >
                                <Edit3 size={13} />
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => handleDeleteCoupon(coupon.id)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-all cursor-pointer"
                                title="Delete Coupon"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          <p className="text-gray-900 dark:text-stone-100 text-xs font-black mb-1">
                            {coupon.discountType === 'percent' ? `${coupon.discountValue}% Off Total` : `$${coupon.discountValue} Flat Discount`}
                          </p>
                          <p className="text-gray-500 dark:text-stone-400 text-[10px] font-semibold line-clamp-2 leading-relaxed mb-2">
                            {coupon.description || 'No campaign details defined.'}
                          </p>
                        </div>

                        {/* Qualification Badges */}
                        <div className="border-t border-gray-100/80 dark:border-stone-750 pt-2 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {/* Scope Badge (Single Item, Group of Items, or All Storewide) */}
                            {coupon.targetType === 'single' ? (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-1" title={coupon.targetProductNames?.join(', ') || `Product #${coupon.targetProductIds?.[0]}`}>
                                <Target size={10} className="text-amber-600" />
                                <span>Single: {coupon.targetProductNames?.[0] ? (coupon.targetProductNames[0].length > 18 ? coupon.targetProductNames[0].substring(0, 16) + '...' : coupon.targetProductNames[0]) : (coupon.targetProductIds?.[0] ? `#${coupon.targetProductIds[0]}` : 'Single Item')}</span>
                              </span>
                            ) : coupon.targetType === 'group' ? (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800 flex items-center gap-1" title={coupon.targetProductNames?.join(', ') || `${coupon.targetProductIds?.length} items`}>
                                <Package size={10} className="text-purple-600" />
                                <span>Group ({coupon.targetProductIds?.length || 0} items)</span>
                              </span>
                            ) : (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 flex items-center gap-1">
                                <Globe size={10} className="text-stone-500" />
                                <span>All Products</span>
                              </span>
                            )}

                            {/* Min Spend */}
                            <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 flex items-center gap-1">
                              <DollarSign size={10} className="text-amber-500" />
                              <span>Min: ${(coupon.minOrderSubtotal || 0).toFixed(0)}</span>
                            </span>

                            {/* Min Items */}
                            <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 flex items-center gap-1">
                              <Package size={10} className="text-amber-500" />
                              <span>{(coupon.minItemCount || 1) > 1 ? `${coupon.minItemCount}+ items` : '1+ item'}</span>
                            </span>

                            {/* Free Shipping Perk */}
                            {coupon.freeShipping && (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase flex items-center gap-1">
                                <Truck size={10} />
                                <span>Free Shipping</span>
                              </span>
                            )}

                            {/* First Time Only */}
                            {coupon.firstTimeOnly && (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 uppercase flex items-center gap-1">
                                <Sparkles size={10} />
                                <span>1st Quest Only</span>
                              </span>
                            )}

                            {/* Loyalty Tier */}
                            {coupon.minLoyaltyTier && coupon.minLoyaltyTier !== 'all' && (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 uppercase flex items-center gap-1">
                                <Crown size={10} />
                                <span>{coupon.minLoyaltyTier}+ Tier</span>
                              </span>
                            )}

                            {/* Category requirement */}
                            {coupon.requiredCategory && coupon.requiredCategory !== 'all' && (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 uppercase flex items-center gap-1">
                                <Layers size={10} />
                                <span>{coupon.requiredCategory}</span>
                              </span>
                            )}

                            {/* Guild Members requirement */}
                            {coupon.requireGuildMember && (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 uppercase flex items-center gap-1">
                                <Lock size={10} />
                                <span>Members Only</span>
                              </span>
                            )}

                            {/* Stacking Badge */}
                            {coupon.allowStacking ? (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 uppercase flex items-center gap-1">
                                <Layers size={10} />
                                <span>🔗 Stackable</span>
                              </span>
                            ) : (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-700 uppercase flex items-center gap-1">
                                <ShieldCheck size={10} />
                                <span>🔒 Non-Stackable</span>
                              </span>
                            )}
                          </div>

                          <div className="flex justify-between items-center text-[8px] font-mono text-gray-400 dark:text-stone-500">
                            <span>Rule ID: {coupon.id}</span>
                            <span>{coupon.createdAt ? new Date(coupon.createdAt).toLocaleDateString() : 'Active'}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            </>
            )}
          </motion.div>
        ) : activeTab === 'products' ? (
          <motion.div
            key="products-sync-deck"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-6 mb-24 font-sans"
          >
            {/* Sub-tabs Selector */}
            <div className="flex flex-wrap border-b border-gray-150 dark:border-stone-800 mb-6 gap-1">
              <button
                type="button"
                onClick={() => setProductsSubTab('sync')}
                className={cn(
                  "px-5 py-3 font-bold text-xs uppercase tracking-wider border-b-2 transition-all cursor-pointer",
                  productsSubTab === 'sync'
                    ? "border-purple-600 text-purple-600 font-black"
                    : "border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-stone-300"
                )}
              >
                Items Synced ({availableProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setProductsSubTab('pricing')}
                className={cn(
                  "px-5 py-3 font-bold text-xs uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5",
                  productsSubTab === 'pricing'
                    ? "border-purple-600 text-purple-600 font-black"
                    : "border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-stone-300"
                )}
              >
                <DollarSign size={13} />
                <span>Default Pricing & Markups</span>
              </button>
              <button
                type="button"
                onClick={() => setProductsSubTab('sync_health')}
                className={cn(
                  "px-5 py-3 font-bold text-xs uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5",
                  productsSubTab === 'sync_health'
                    ? "border-purple-600 text-purple-600 font-black"
                    : "border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-stone-300"
                )}
              >
                <ShieldCheck size={13} />
                <span>Price Sync Health & Verification</span>
              </button>
              <button
                type="button"
                onClick={() => setProductsSubTab('combinations')}
                className={cn(
                  "px-5 py-3 font-bold text-xs uppercase tracking-wider border-b-2 transition-all cursor-pointer",
                  productsSubTab === 'combinations'
                    ? "border-purple-600 text-purple-600 font-black"
                    : "border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-stone-300"
                )}
              >
                Custom Combinations
              </button>
            </div>

            {productsSubTab === 'sync' ? (
              <>
                {/* Sync Deck Header card */}
                <div className="bg-white dark:bg-stone-900 p-6 md:p-8 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-1.5 flex-1">
                    <div className="inline-flex items-center gap-1.5 bg-purple-50 dark:bg-purple-950/40 text-purple-705 dark:text-purple-300 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                      <Sparkles size={11} className="text-purple-600 dark:text-purple-400" />
                      Multi-Provider API Synchronization Engine
                    </div>
                    <h2 className="text-xl font-extrabold text-gray-900 dark:text-stone-100 tracking-tight leading-none mt-1">Catalog Live Updates</h2>
                    <p className="text-xs text-gray-500 dark:text-stone-400 leading-relaxed font-semibold max-w-2xl">
                      Inspect the synchronizing cache state from your active providers. Trigger instant, manual forced catalog sync updates to pull fresh titles, colors, sizing options, and retail pricing directly from Workshop Studio, Gelato, and Printify.
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="text-[10px] uppercase font-bold text-gray-400 dark:text-stone-400 tracking-wider">Connected Catalog Count</div>
                    <div className="text-3xl font-black text-purple-600 dark:text-purple-400 font-mono leading-none">{availableProducts.length} Products</div>
                  </div>
                </div>

                {/* --- Zero-Cost AI Catalog & Inventory Watchdog Card --- */}
                <div className="bg-gradient-to-br from-indigo-950/80 via-stone-900 to-purple-950/70 p-6 md:p-7 rounded-[32px] border border-indigo-500/30 shadow-xl text-white space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 flex items-center justify-center text-xl shadow-inner">
                        🛡️
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-1.5">
                            AI Catalog & Print Provider Watchdog
                          </h3>
                          <span className="text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            $0 Free-Tier Quota
                          </span>
                          {aiAuditCached && (
                            <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-500/30">
                              Instant Cache
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-indigo-200/80 leading-relaxed mt-0.5">
                          Autonomous diagnostics auditing Printify & Gelato variant health, margin markups, and catalog stock status without manual audits.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setMarketingProduct(availableProducts[0] || null);
                          setShowMarketingModal(true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/30 text-purple-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Share2 size={13} />
                        <span>AI Marketing Copilot</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRunAiCatalogAudit(Boolean(aiAuditReport))}
                        disabled={aiAuditLoading}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black transition-all shadow-md flex items-center gap-2 cursor-pointer"
                      >
                        <RefreshCw size={13} className={aiAuditLoading ? "animate-spin" : ""} />
                        <span>{aiAuditLoading ? "Auditing Catalog..." : aiAuditReport ? "Re-Run AI Audit" : "Run AI Catalog Audit"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Audit Results View */}
                  {aiAuditReport ? (
                    <div className="space-y-4 animate-fadeIn">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="bg-black/30 border border-white/10 p-4 rounded-2xl flex items-center justify-between">
                          <div>
                            <span className="text-[10px] font-mono uppercase text-stone-400 block">Catalog Health Score</span>
                            <span className="text-2xl font-black text-emerald-400 font-mono">
                              {aiAuditReport.healthScore || 94} / 100
                            </span>
                          </div>
                          <CheckCircle2 size={24} className="text-emerald-400" />
                        </div>

                        <div className="bg-black/30 border border-white/10 p-4 rounded-2xl flex items-center justify-between">
                          <div>
                            <span className="text-[10px] font-mono uppercase text-stone-400 block">Active Print Providers</span>
                            <span className="text-xs font-bold text-indigo-200 block mt-1">
                              Printify & Gelato DTG Connected
                            </span>
                          </div>
                          <Zap size={22} className="text-amber-400" />
                        </div>

                        <div className="bg-black/30 border border-white/10 p-4 rounded-2xl">
                          <span className="text-[10px] font-mono uppercase text-stone-400 block">Margin Health</span>
                          <span className="text-xs text-stone-300 block mt-1 leading-snug">
                            {aiAuditReport.marginHealth || "Healthy retail markups aligned with DTG apparel standards."}
                          </span>
                        </div>
                      </div>

                      {/* Summary text */}
                      {aiAuditReport.summary && (
                        <p className="text-xs text-indigo-100 bg-white/5 border border-white/10 p-3 rounded-2xl leading-relaxed">
                          <strong>Watchdog Assessment:</strong> {aiAuditReport.summary}
                        </p>
                      )}

                      {/* Alerts & Recommendations */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {aiAuditReport.alerts && aiAuditReport.alerts.length > 0 && (
                          <div className="bg-black/30 border border-white/10 p-3.5 rounded-2xl space-y-2">
                            <span className="text-[10px] font-mono font-black uppercase text-amber-300 tracking-wider flex items-center gap-1">
                              <AlertTriangle size={12} /> Sync & Inventory Alerts ({aiAuditReport.alerts.length})
                            </span>
                            <ul className="space-y-1.5">
                              {aiAuditReport.alerts.map((alert: any, aIdx: number) => (
                                <li key={aIdx} className="bg-white/5 p-2 rounded-xl border border-white/5">
                                  <div className="font-bold text-white flex items-center gap-1.5">
                                    <span className={alert.severity === 'high' ? 'text-rose-400' : alert.severity === 'medium' ? 'text-amber-400' : 'text-blue-400'}>
                                      •
                                    </span>
                                    {alert.title}
                                  </div>
                                  {alert.detail && (
                                    <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">{alert.detail}</p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {aiAuditReport.recommendations && aiAuditReport.recommendations.length > 0 && (
                          <div className="bg-black/30 border border-white/10 p-3.5 rounded-2xl space-y-2">
                            <span className="text-[10px] font-mono font-black uppercase text-indigo-300 tracking-wider flex items-center gap-1">
                              <Sparkles size={12} /> Optimization Recommendations
                            </span>
                            <ul className="space-y-1.5">
                              {aiAuditReport.recommendations.map((rec: string, rIdx: number) => (
                                <li key={rIdx} className="bg-white/5 p-2 rounded-xl border border-white/5 text-stone-200 text-[11px] flex items-start gap-2">
                                  <span className="text-indigo-400 font-bold shrink-0">✓</span>
                                  <span>{rec}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-4 text-xs text-indigo-200/60 font-mono">
                      Click "Run AI Catalog Audit" to evaluate Printify/Gelato inventory health, margins, and missing variant assets at zero extra cost.
                    </div>
                  )}
                </div>

                {gelatoError && !dismissedGelatoNotice && (
                  <div className="bg-amber-50/95 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 p-5 rounded-[24px] text-xs font-bold leading-relaxed flex items-start gap-3 shadow-sm relative">
                    <span className="text-lg flex-shrink-0">⚠️</span>
                    <div className="space-y-2 flex-grow pr-8">
                      <div className="flex items-center justify-between">
                        <p className="font-extrabold uppercase tracking-wider text-[10px] text-amber-700 dark:text-amber-300">Gelato API Integration Notice</p>
                      </div>
                      <p className="font-medium text-gray-700 dark:text-stone-300">The system encountered an error connecting to Gelato. Live Gelato items will be unavailable until this is resolved:</p>
                      <p className="font-mono text-amber-900 dark:text-amber-200 bg-amber-100/60 dark:bg-amber-900/40 p-2.5 rounded-xl border border-amber-200/40 dark:border-amber-800/40 mt-1">{gelatoError}</p>
                      
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={handleRecheckCatalog}
                          disabled={isRecheckingCatalog}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shadow-sm transition disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={cn("w-3 h-3", isRecheckingCatalog && "animate-spin")} />
                          {isRecheckingCatalog ? "Checking..." : "Re-check Connection"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDismissedGelatoNotice(true)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-amber-200 dark:border-stone-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100/50 dark:hover:bg-stone-750 font-semibold text-[11px] transition cursor-pointer"
                        >
                          Dismiss Notice
                        </button>
                      </div>

                      {gelatoError.includes("403") || gelatoError.toLowerCase().includes("token") || gelatoError.toLowerCase().includes("unauthorized") ? (
                        <div className="mt-3 pt-3 border-t border-amber-200/60 dark:border-stone-700 text-stone-700 dark:text-stone-300 space-y-1.5">
                          <p className="font-extrabold text-[9px] uppercase tracking-wider text-amber-800 dark:text-amber-300">🛠️ Actionable Troubleshooting Steps:</p>
                          <ul className="list-disc pl-4 space-y-1 text-[11px] font-medium">
                            <li>
                              <strong className="text-stone-900 dark:text-stone-100">Verify API Key:</strong> Make sure the Gelato API Key in your <strong className="text-amber-800 dark:text-amber-300">Settings</strong> menu is active and copy-pasted correctly from your Gelato Dashboard (Developer &gt; API Keys).
                            </li>
                            <li>
                              <strong className="text-stone-900 dark:text-stone-100">Format Guide:</strong> If you are targeting a specific Gelato store, configure the key in the format: <code className="bg-amber-100 dark:bg-stone-800 px-1 rounded font-mono text-[10px]">API_KEY:STORE_ID</code>.
                            </li>
                            <li>
                              <strong className="text-stone-900 dark:text-stone-100">Permissions:</strong> Ensure your Gelato API key has write/read permissions enabled and that the associated billing or account is in good standing.
                            </li>
                          </ul>
                        </div>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDismissedGelatoNotice(true)}
                      className="absolute top-4 right-4 p-1.5 rounded-xl hover:bg-amber-100 dark:hover:bg-stone-800 text-amber-800 dark:text-amber-300 transition cursor-pointer"
                      title="Dismiss notice"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {printifyError && !dismissedPrintifyNotice && (
                  <div className="bg-emerald-50/95 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 p-5 rounded-[24px] text-xs font-bold leading-relaxed flex items-start gap-3 shadow-sm relative">
                    <span className="text-lg flex-shrink-0">⚠️</span>
                    <div className="space-y-2 flex-grow pr-8">
                      <p className="font-extrabold uppercase tracking-wider text-[10px] text-emerald-700 dark:text-emerald-300">Printify API Notice</p>
                      <p className="font-medium text-emerald-800 dark:text-emerald-200">The system encountered an error connecting to live Printify store. Displaying fallback catalog items:</p>
                      <p className="font-mono text-emerald-900 dark:text-emerald-200 bg-emerald-100/60 dark:bg-emerald-900/40 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/40 mt-1">{printifyError}</p>

                      <div className="flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={handleRecheckCatalog}
                          disabled={isRecheckingCatalog}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-sm transition disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={cn("w-3 h-3", isRecheckingCatalog && "animate-spin")} />
                          {isRecheckingCatalog ? "Checking..." : "Re-check Connection"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDismissedPrintifyNotice(true)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-emerald-200 dark:border-stone-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/50 dark:hover:bg-stone-750 font-semibold text-[11px] transition cursor-pointer"
                        >
                          Dismiss Notice
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDismissedPrintifyNotice(true)}
                      className="absolute top-4 right-4 p-1.5 rounded-xl hover:bg-emerald-100 dark:hover:bg-stone-800 text-emerald-800 dark:text-emerald-300 transition cursor-pointer"
                      title="Dismiss notice"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Provider Selector Options & Item Visibility Filter */}
                <div className="flex flex-col gap-4 bg-white dark:bg-stone-900 p-5 rounded-[28px] border border-gray-100 dark:border-stone-800 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400">Integrated Providers:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(['all', 'printful', 'gelato', 'printify'] as const).map((filter) => (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => setSelectedProviderFilter(filter)}
                            className={cn(
                              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border",
                              selectedProviderFilter === filter
                                ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                                : "bg-gray-50 dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:text-purple-600 dark:hover:text-purple-300 hover:bg-purple-50 dark:hover:bg-stone-750 border-gray-200 dark:border-stone-700"
                            )}
                          >
                            {filter === 'all' ? 'All Providers' : filter === 'printful' ? 'Workshop Studio' : filter === 'gelato' ? 'Gelato' : 'Printify'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Store Visibility Filter */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400">Store Status:</span>
                      <div className="flex items-center gap-1 bg-gray-100 dark:bg-stone-800 p-1 rounded-xl">
                        {(['all', 'on', 'hidden', 'off'] as const).map((vFilter) => (
                          <button
                            key={vFilter}
                            type="button"
                            onClick={() => setItemSyncFilter(vFilter)}
                            className={cn(
                              "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                              itemSyncFilter === vFilter
                                ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-xs font-black"
                                : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
                            )}
                          >
                            {vFilter === 'all' && `All (${availableProducts.length})`}
                            {vFilter === 'on' && `On (${availableProducts.filter(p => !disabledProductIds.includes(String(p.id)) && !hiddenProductIds.includes(String(p.id))).length})`}
                            {vFilter === 'hidden' && `Hidden (${availableProducts.filter(p => hiddenProductIds.includes(String(p.id))).length})`}
                            {vFilter === 'off' && `Off (${availableProducts.filter(p => disabledProductIds.includes(String(p.id))).length})`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-[11px] font-bold text-gray-500 dark:text-stone-400 flex items-center justify-between border-t border-gray-100 dark:border-stone-800 pt-3">
                    <span>
                      Showing <strong className="text-purple-650 dark:text-purple-400 font-black">{
                        availableProducts
                          .filter(p => selectedProviderFilter === 'all' || p.provider === selectedProviderFilter)
                          .filter(p => {
                            const pIdStr = String(p.id);
                            const isOff = disabledProductIds.includes(pIdStr);
                            const isHidden = hiddenProductIds.includes(pIdStr);
                            const isOn = !isOff && !isHidden;
                            if (itemSyncFilter === 'on') return isOn;
                            if (itemSyncFilter === 'hidden') return isHidden;
                            if (itemSyncFilter === 'off') return isOff;
                            return true;
                          }).length
                      }</strong> matching items
                    </span>
                    <span className="text-[10px] font-medium text-stone-400">
                      💡 Select On, Hidden, or Off for any item to control storefront & bundler visibility.
                    </span>
                  </div>
                </div>

                {/* Products Lists Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {availableProducts
                    .filter(prod => selectedProviderFilter === 'all' || prod.provider === selectedProviderFilter)
                    .filter(prod => {
                      const pIdStr = String(prod.id);
                      const isOff = disabledProductIds.includes(pIdStr);
                      const isHidden = hiddenProductIds.includes(pIdStr);
                      const isOn = !isOff && !isHidden;
                      if (itemSyncFilter === 'on') return isOn;
                      if (itemSyncFilter === 'hidden') return isHidden;
                      if (itemSyncFilter === 'off') return isOff;
                      return true;
                    })
                    .map((prod) => {
                      const pIdStr = String(prod.id);
                      const isSyncing = syncingProducts[prod.id] || false;
                      const syncSuccess = syncStatuses[prod.id] || false;
                      const providerName = (prod.provider || (pIdStr.startsWith("gelato_") ? "gelato" : pIdStr.startsWith("printify_") ? "printify" : "printful")).toLowerCase();
                      const isOff = disabledProductIds.includes(pIdStr);
                      const isHidden = hiddenProductIds.includes(pIdStr);
                      const isOn = !isOff && !isHidden;
                      const isToggling = togglingProductId === prod.id;
                    
                    return (
                      <motion.div
                        key={prod.id}
                        layout
                        className={cn(
                          "bg-white dark:bg-stone-900 rounded-[28px] overflow-hidden border shadow-sm transition-all flex flex-col justify-between group relative p-5 gap-4",
                          isOn 
                            ? "border-gray-100 dark:border-stone-800 hover:shadow-md hover:border-gray-200 dark:hover:border-stone-700" 
                            : isHidden
                              ? "border-amber-200/80 dark:border-amber-900/60 bg-amber-50/20 dark:bg-amber-950/10"
                              : "border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/40 opacity-80"
                        )}
                      >
                        {/* Top Row: Thumbnail + Info */}
                        <div className="flex gap-4 items-start">
                          <div className="w-20 h-20 bg-gray-50 dark:bg-stone-800 rounded-2xl overflow-hidden shrink-0 border border-gray-200/50 dark:border-stone-700 relative">
                            {(() => {
                              const effectiveThumb = getEffectiveProductThumbnail(prod.id, prod.thumbnail_url);
                              const customData = getCustomProductImages(prod.id);
                              const hasCustomPhotos = customData && customData.customImages && customData.customImages.length > 0;
                              return (
                                <>
                                  <img 
                                    src={effectiveThumb || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=300"} 
                                    alt={prod.name} 
                                    className={cn("w-full h-full object-cover transition-transform duration-500", isOn && "group-hover:scale-105")}
                                    referrerPolicy="no-referrer"
                                  />
                                  {hasCustomPhotos && (
                                    <span className="absolute top-1 left-1 bg-amber-500 text-stone-950 text-[7px] font-black uppercase px-1 py-0.2 rounded shadow-sm">
                                      Custom
                                    </span>
                                  )}
                                </>
                              );
                            })()}
                            <span className={cn(
                              "absolute bottom-1 right-1 text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded shadow-sm",
                              providerName === "printify" ? "bg-emerald-600 text-white" :
                              providerName === "gelato" ? "bg-teal-600 text-white" : "bg-blue-600 text-white"
                            )}>
                              {providerName === "printify" ? "PRY" : providerName === "gelato" ? "GEL" : "WS"}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <span className="text-[9px] font-mono text-gray-400 dark:text-stone-400 font-bold uppercase tracking-wider">ID: {prod.id}</span>
                              <span className={cn(
                                "text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0",
                                providerName === "printify" ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" :
                                providerName === "gelato" ? "bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800" : "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800"
                              )}>
                                {providerName === "printify" ? "Printify" : providerName === "gelato" ? "Gelato" : "Workshop"}
                              </span>
                            </div>

                            {/* Item Visibility 3-State Toggle Options */}
                            <div className="flex items-center gap-0.5 bg-gray-100 dark:bg-stone-800 p-0.5 rounded-xl border border-gray-200/60 dark:border-stone-700">
                              {(['on', 'hidden', 'off'] as const).map((statusChoice) => {
                                const currentStatus = isOff ? 'off' : isHidden ? 'hidden' : 'on';
                                const isSelected = currentStatus === statusChoice;

                                return (
                                  <button
                                    key={statusChoice}
                                    type="button"
                                    onClick={() => handleSetProductVisibilityStatus(prod.id, statusChoice)}
                                    disabled={isToggling}
                                    className={cn(
                                      "flex-1 px-1.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1 border",
                                      isSelected
                                        ? statusChoice === 'on'
                                          ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                          : statusChoice === 'hidden'
                                            ? "bg-amber-500 text-stone-950 border-amber-500 shadow-xs font-black"
                                            : "bg-stone-700 dark:bg-stone-600 text-white border-stone-700 shadow-xs"
                                        : "bg-transparent text-gray-500 dark:text-stone-400 border-transparent hover:text-gray-900 dark:hover:text-stone-200"
                                    )}
                                    title={`Set product status to ${statusChoice.toUpperCase()}`}
                                  >
                                    {isToggling && isSelected ? (
                                      <RefreshCw size={10} className="animate-spin" />
                                    ) : (
                                      <>
                                        {statusChoice === 'on' && <CheckCircle2 size={10} />}
                                        {statusChoice === 'hidden' && <EyeOff size={10} />}
                                        {statusChoice === 'off' && <X size={10} />}
                                      </>
                                    )}
                                    <span>{statusChoice.toUpperCase()}</span>
                                  </button>
                                );
                              })}
                            </div>

                            <h3 className="font-extrabold text-gray-900 dark:text-stone-100 text-sm leading-tight group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors truncate" title={prod.name}>
                              {prod.name}
                            </h3>

                            {isOn ? (
                              <div className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-800/60">
                                <CheckCircle2 size={10} />
                                <span>On Catalog</span>
                              </div>
                            ) : isHidden ? (
                              <div 
                                className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-md border border-amber-200/60 dark:border-amber-800/60"
                                title="Secluded from general catalog, bundlers, and search. Visible ONLY when specifically curated on a page (like a Secret Page) or unlocked via Secret Link."
                              >
                                <EyeOff size={10} />
                                <span>Hidden (Secret / Curated Page Only)</span>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1 text-[9px] font-bold text-stone-500 dark:text-stone-400 bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-md border border-stone-200 dark:border-stone-700">
                                <X size={10} />
                                <span>Turned Off</span>
                              </div>
                            )}
                            
                            <div className="mt-2.5 space-y-1">
                              {/* Sync timestamp indicator */}
                              <div className="text-[10px] font-semibold text-gray-500 dark:text-stone-400 uppercase tracking-wide flex items-center gap-1.5">
                                <span className={cn(
                                  "w-2 h-2 rounded-full",
                                  isSyncing 
                                    ? "bg-purple-500 animate-pulse" 
                                    : isRecentSync(prod.lastSynced) 
                                      ? "bg-emerald-500 shadow-sm shadow-emerald-500/20" 
                                      : "bg-amber-400"
                                )} />
                                <span>Last Synced:</span>
                              </div>
                              
                              <div className="text-xs font-bold text-gray-800 dark:text-stone-200 flex items-center gap-1.5 font-mono">
                                {isSyncing ? (
                                  <span className="text-purple-600 dark:text-purple-400 animate-pulse">Synchronizing now...</span>
                                ) : (
                                  formatLastSynced(prod.lastSynced)
                                )}
                              </div>
                            </div>

                            {/* Current Selling Price & Override Indicator */}
                            {(() => {
                              const effPrice = getEffectiveProductPrice(prod, pricingConfig);
                              return (
                                <div className="flex items-center gap-1.5 mt-2">
                                  <span className="text-[10px] font-bold text-gray-400 dark:text-stone-400">Price:</span>
                                  <span className="font-mono font-black text-xs text-purple-700 dark:text-purple-300">
                                    {effPrice.formattedPrice}
                                  </span>
                                  {effPrice.isOverride && (
                                    <span className="text-[8px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300 px-1.5 py-0.2 rounded-full">
                                      Custom
                                    </span>
                                  )}
                                  {!effPrice.isOverride && effPrice.source === 'markup_rule' && (
                                    <span className="text-[8px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300 px-1.5 py-0.2 rounded-full">
                                      +Markup
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Bottom Row: Specs & Actions */}
                        <div className="pt-3 border-t border-gray-100 dark:border-stone-800 flex items-center justify-between gap-2 mt-auto">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPricingProduct(prod);
                                setShowPricingModal(true);
                              }}
                              className="px-2.5 py-2 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 font-bold text-[11px] rounded-xl transition-all flex items-center gap-1 cursor-pointer border border-purple-200/50 dark:border-purple-800/40"
                              title="Adjust default retail price or profit margin for this item"
                            >
                              <DollarSign size={12} className="text-purple-600 dark:text-purple-400" />
                              <span>Price</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCustomProduct(prod);
                                setShowAdminImageManager(true);
                              }}
                              className="px-2.5 py-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-bold text-[11px] rounded-xl transition-all flex items-center gap-1 cursor-pointer border border-amber-200/50 dark:border-amber-800/40"
                              title="Upload custom photos and hide stock mockups"
                            >
                              <Camera size={12} className="text-amber-600 dark:text-amber-400" />
                              <span>Photos</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveTab('seo')}
                              className="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                              title="Open SEO Assistant & Meta Editor"
                            >
                              <Sparkles size={12} className="text-emerald-600 dark:text-emerald-400" />
                              <span>SEO</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleForceManualSync(prod.id)}
                            disabled={isSyncing}
                            className={cn(
                              "px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60",
                              syncSuccess 
                                ? "bg-emerald-100 text-emerald-800 shadow-sm" 
                                : isSyncing 
                                  ? "bg-purple-50 text-purple-700 cursor-not-allowed" 
                                  : "bg-gray-900 hover:bg-purple-600 text-white shadow-sm hover:shadow active:scale-95 duration-200"
                            )}
                          >
                            {isSyncing ? (
                              <svg className="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-purple-600" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                              </svg>
                            ) : syncSuccess ? (
                              <Check size={13} className="text-emerald-700 animate-bounce" strokeWidth={3} />
                            ) : (
                              <svg className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                              </svg>
                            )}
                            <span>{syncSuccess ? "Synced!" : isSyncing ? "Syncing..." : "Sync Now"}</span>
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </>
            ) : productsSubTab === 'pricing' ? (
              <AdminPricingRulesManager
                pricingConfig={pricingConfig}
                products={availableProducts}
                onOpenItemPricing={(prod) => {
                  setSelectedPricingProduct(prod);
                  setShowPricingModal(true);
                }}
                onRefresh={handleRecheckCatalog}
              />
            ) : productsSubTab === 'sync_health' ? (
              <AdminProviderSyncVerifier
                onRefreshCatalog={handleRecheckCatalog}
              />
            ) : (
              /* Combinations Sub-tab */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left Side: Create / Forge Combination */}
                <div className="lg:col-span-5 bg-white dark:bg-stone-900 p-6 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
                  <div>
                    <h3 className="text-lg font-extrabold text-gray-900 dark:text-stone-100">
                      {editingCombId ? "Edit Custom Combination" : "Forge Custom Combination"}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-stone-400 font-semibold mt-0.5">Combine individual shirt listings into a single catalog choice.</p>
                  </div>

                  <form onSubmit={handleCreateCombination} className="space-y-5">
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase font-black tracking-widest text-gray-400 dark:text-stone-400">Combination Name</label>
                      <input 
                        type="text"
                        placeholder="e.g. The Clockwork Cartographer"
                        value={combName}
                        onChange={(e) => setCombName(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-200 dark:border-stone-700 rounded-2xl text-sm font-bold bg-gray-50 dark:bg-stone-850 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-stone-500"
                      />
                    </div>

                    {/* Seamless Light & Dark Palette Toggle */}
                    <div className="bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/50 rounded-2xl p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Palette size={16} className="text-purple-600 dark:text-purple-400" />
                          <label className="text-xs font-bold text-gray-900 dark:text-stone-100 cursor-pointer" htmlFor="toggle-merge-palette">
                            Merge as Light & Dark Palette
                          </label>
                        </div>
                        <input
                          id="toggle-merge-palette"
                          type="checkbox"
                          checked={combMergeColorPalette}
                          onChange={(e) => setCombMergeColorPalette(e.target.checked)}
                          className="w-4 h-4 text-purple-600 rounded border-gray-300 dark:border-stone-600 focus:ring-purple-500 cursor-pointer"
                        />
                      </div>
                      <p className="text-[11px] text-gray-600 dark:text-stone-300 leading-relaxed">
                        Hides the extra &quot;Select Garment&quot; choice box for shoppers and merges all colors into a single row. Selecting any color automatically switches between the light and dark shirt design mockups behind the scenes.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] uppercase font-black tracking-widest text-gray-400 dark:text-stone-400">Select Listings to Combine</label>
                        <span className="text-[10px] font-bold text-purple-600 bg-purple-50 dark:bg-purple-950/50 dark:text-purple-300 px-2 py-0.5 rounded-full">
                          {selectedProdIds.length} Selected
                        </span>
                      </div>

                      {/* Product search */}
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" size={14} />
                        <input 
                           type="text"
                           placeholder="Search products by title or ID..."
                           value={combSearchQuery}
                           onChange={(e) => setCombSearchQuery(e.target.value)}
                           className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-stone-700 rounded-xl text-xs font-bold bg-white dark:bg-stone-850 dark:text-stone-100 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-stone-500"
                        />
                      </div>

                      {/* Product list with checkboxes */}
                      <div className="max-h-[280px] overflow-y-auto border border-gray-100 dark:border-stone-800 rounded-2xl p-3 space-y-1 bg-gray-50/50 dark:bg-stone-850/60">
                        {availableProducts.filter(p => 
                          (p.name || '').toLowerCase().includes((combSearchQuery || '').toLowerCase()) || 
                          String(p.id).includes(combSearchQuery)
                        ).length === 0 ? (
                          <p className="text-center text-xs text-gray-400 dark:text-stone-500 py-6 font-semibold">No products found</p>
                        ) : (
                          availableProducts.filter(p => 
                            (p.name || '').toLowerCase().includes((combSearchQuery || '').toLowerCase()) || 
                            String(p.id).includes(combSearchQuery)
                          ).map((p) => {
                            const isChecked = selectedProdIds.some(id => String(id) === String(p.id));
                            return (
                              <div 
                                key={p.id}
                                onClick={() => {
                                  if (isChecked) {
                                    setSelectedProdIds(prev => prev.filter(id => String(id) !== String(p.id)));
                                  } else {
                                    setSelectedProdIds(prev => [...prev, p.id]);
                                  }
                                }}
                                className={cn(
                                  "flex items-center gap-3 p-2 rounded-xl cursor-pointer hover:bg-white dark:hover:bg-stone-800 border transition-all",
                                  isChecked 
                                    ? "bg-purple-50/45 border-purple-200/60 dark:bg-purple-950/40 dark:border-purple-800/50" 
                                    : "bg-transparent border-transparent"
                                )}
                              >
                                <input 
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {}} // handled by parent div click
                                  className="rounded border-gray-300 dark:border-stone-600 text-purple-600 focus:ring-purple-500 h-4 w-4 shrink-0"
                                />
                                <img 
                                  src={p.thumbnail_url} 
                                  alt={p.name} 
                                  className="w-10 h-10 object-cover rounded-lg border dark:border-stone-700 bg-white dark:bg-stone-800 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-black text-gray-950 dark:text-stone-100 truncate leading-tight">{p.name}</p>
                                  <p className="text-[9px] font-mono font-bold text-gray-400 dark:text-stone-400">ID: {p.id}</p>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {editingCombId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCombId(null);
                            setCombName('');
                            setSelectedProdIds([]);
                            setCombMergeColorPalette(false);
                          }}
                          className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-750 text-gray-700 dark:text-stone-200 font-extrabold text-xs uppercase tracking-wider py-3 px-4 rounded-2xl transition-all active:scale-98 cursor-pointer text-center"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="submit"
                        className={cn(
                          "bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs uppercase tracking-wider py-3 px-4 rounded-2xl shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer",
                          editingCombId ? "flex-1" : "w-full"
                        )}
                      >
                        {editingCombId ? <Save size={15} /> : <PlusCircle size={15} />}
                        <span>{editingCombId ? "Update Outfit" : "Forge Combination"}</span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Right Side: Active Combinations */}
                <div className="lg:col-span-7 bg-white dark:bg-stone-900 p-6 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
                  <div>
                    <h3 className="text-lg font-extrabold text-gray-900 dark:text-stone-100">Active Custom Combinations</h3>
                    <p className="text-xs text-gray-500 dark:text-stone-400 font-semibold mt-0.5">Currently combined selections shown in the store catalog.</p>
                  </div>

                  {loadingCombinations ? (
                    <div className="flex flex-col items-center justify-center py-12 gap-3">
                      <svg className="animate-spin h-6 w-6 text-purple-600" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <p className="text-xs text-gray-400 dark:text-stone-400 font-semibold">Loading combinations...</p>
                    </div>
                  ) : combinations.length === 0 ? (
                    <div className="text-center py-16 border border-dashed border-gray-200 dark:border-stone-700 rounded-[24px]">
                      <Sparkles className="text-gray-300 dark:text-stone-600 mx-auto mb-3" size={28} />
                      <h4 className="text-sm font-bold text-gray-800 dark:text-stone-200">No Combined Listings Found</h4>
                      <p className="text-[11px] text-gray-400 dark:text-stone-400 font-semibold max-w-xs mx-auto mt-1 leading-relaxed">
                        Use the tool on the left to combine multiple separate product listings into a single customer selection.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                      {combinations.map((comb) => (
                        <div 
                          key={comb.id}
                          className={cn(
                            "flex items-start justify-between p-4 border rounded-2xl gap-4 hover:border-purple-200/50 dark:hover:border-purple-800/60 transition-all bg-gray-50/45 dark:bg-stone-850/60",
                            editingCombId === comb.id 
                              ? "border-purple-400 ring-2 ring-purple-100 dark:ring-purple-950" 
                              : "border-gray-100 dark:border-stone-800"
                          )}
                        >
                          <div className="flex gap-4 min-w-0">
                            {comb.thumbnailUrl ? (
                              <img 
                                src={comb.thumbnailUrl} 
                                alt={comb.name} 
                                className="w-14 h-14 object-cover rounded-xl border dark:border-stone-700 bg-white dark:bg-stone-800 shrink-0 shadow-sm"
                              />
                            ) : (
                              <div className="w-14 h-14 bg-purple-50 dark:bg-purple-950/40 rounded-xl flex items-center justify-center shrink-0 border border-purple-100 dark:border-purple-900/60">
                                <Sparkles className="text-purple-400" size={20} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <h4 className="font-extrabold text-sm text-gray-900 dark:text-stone-100 leading-tight">{comb.name}</h4>
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <p className="text-[10px] font-bold text-purple-600 dark:text-purple-400 tracking-wider uppercase">
                                  {comb.productIds?.length} Associated Products:
                                </p>
                                {comb.mergeColorPalette && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full">
                                    <Palette size={10} /> Light & Dark Unified
                                  </span>
                                )}
                              </div>

                              {/* Included Products List */}
                              <div className="mt-2 space-y-1.5 pl-1">
                                {comb.productIds?.map((pid: number | string) => {
                                  const pidStr = String(pid);
                                  const linkedProd = availableProducts.find(p => String(p.id) === pidStr);
                                  const isHiddenItem = hiddenProductIds.includes(pidStr);
                                  const isOffItem = disabledProductIds.includes(pidStr);
                                  return (
                                    <div key={pidStr} className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-stone-400">
                                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 shrink-0" />
                                      <span className="truncate" title={linkedProd ? linkedProd.name : `Product ID: ${pidStr}`}>
                                        {linkedProd ? linkedProd.name : `Product ID: ${pidStr}`}
                                      </span>
                                      {isHiddenItem && (
                                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[9px] font-black uppercase">
                                          Hidden
                                        </span>
                                      )}
                                      {isOffItem && (
                                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300 text-[9px] font-black uppercase">
                                          Off
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                              {(() => {
                                const pids = (comb.productIds || []).map((pid: any) => String(pid));
                                const blockedPids = pids.filter((pidStr: string) => hiddenProductIds.includes(pidStr) || disabledProductIds.includes(pidStr));
                                if (pids.length > 0 && blockedPids.length === pids.length) {
                                  return (
                                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl px-2.5 py-2">
                                      <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 leading-snug">
                                        Hidden from Catalog: all associated items are currently marked HIDDEN or OFF in Items Sync.
                                      </span>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          for (const pidStr of blockedPids) {
                                            await handleSetProductVisibilityStatus(pidStr, 'on');
                                          }
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-[10px] uppercase tracking-wider cursor-pointer transition-colors shrink-0"
                                      >
                                        Set Items ON
                                      </button>
                                    </div>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCombId(comb.id);
                                setCombName(comb.name);
                                setSelectedProdIds(comb.productIds || []);
                                setCombMergeColorPalette(Boolean(comb.mergeColorPalette));
                              }}
                              className={cn(
                                "p-2 rounded-xl transition-all cursor-pointer",
                                editingCombId === comb.id 
                                  ? "bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300" 
                                  : "text-gray-400 dark:text-stone-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40"
                              )}
                              title="Edit Combination"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingCombId === comb.id) {
                                  setEditingCombId(null);
                                  setCombName('');
                                  setSelectedProdIds([]);
                                }
                                handleDeleteCombination(comb.id);
                              }}
                              className="p-2 text-gray-400 dark:text-stone-400 hover:text-red-500 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/40 rounded-xl transition-all cursor-pointer"
                              title="Delete Combination"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* Item Pricing Modal */}
            {showPricingModal && selectedPricingProduct && (
              <AdminProductPricingModal
                isOpen={showPricingModal}
                onClose={() => {
                  setShowPricingModal(false);
                  setSelectedPricingProduct(null);
                }}
                product={selectedPricingProduct}
                pricingConfig={pricingConfig}
                onSaved={() => {
                  handleRecheckCatalog();
                }}
              />
            )}
          </motion.div>
        ) : filteredSubmissions.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white dark:bg-stone-900 border border-gray-100 dark:border-stone-800 rounded-[32px] p-20 text-center shadow-sm"
          >
            <div className="w-16 h-16 bg-gray-50 dark:bg-stone-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <ImageIcon className="text-gray-400 dark:text-stone-500" size={24} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-stone-100 mb-1">No community photos matching filters</h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
              Verify your search term, filters, or review another tab queue above.
            </p>
          </motion.div>
        ) : (
          <div className="space-y-6 mb-24">
            {activeTab === 'active' && (
              <div className="p-4.5 bg-gradient-to-r from-teal-500/10 via-emerald-500/10 to-teal-500/5 dark:from-teal-950/40 dark:via-emerald-950/30 dark:to-teal-950/20 border border-teal-500/30 dark:border-teal-700/50 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-md">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-black text-gray-900 dark:text-stone-100">Live Gallery & Product Community Feed</h4>
                      <span className="bg-teal-600 text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full">
                        {approvedCount} Live
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-stone-400 font-medium mt-0.5">
                      Photos here are live on the customer storefront. Use direct upload to add new brand photos instantly without pending review.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDirectUploadOpen(true)}
                  className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 shadow-md shadow-teal-600/20 hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  <Zap size={14} />
                  <span>+ Direct Upload Photo</span>
                </button>
              </div>
            )}

            <motion.div 
              layout
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {filteredSubmissions.map((sub) => {
              const pointsVal = customPoints[sub.id] ?? 50;
              const isSelected = selectedSubmissionIds.includes(sub.id);
              return (
                <motion.div
                  layout
                  key={sub.id}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className={cn(
                    "bg-white dark:bg-stone-900 rounded-[28px] overflow-hidden border transition-all flex flex-col group relative",
                    isSelected 
                      ? "border-brand-soft ring-2 ring-brand-soft/20 shadow-md"
                      : "border-gray-100 dark:border-stone-800 shadow-sm hover:shadow-md hover:border-gray-200 dark:hover:border-stone-700"
                  )}
                >
                  {/* Select Checkbox Float Overlay */}
                  <div className="absolute top-3 left-3 z-10">
                    <button
                      onClick={(e) => toggleSelectCard(sub.id, e)}
                      className="p-1 px-1.5 rounded-lg bg-black/45 backdrop-blur-sm shadow-md hover:bg-black/60 transition-all text-white cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare size={15} className="text-yellow-400" />
                      ) : (
                        <Square size={15} className="text-white/80" />
                      )}
                    </button>
                  </div>

                  {/* Featured Gold Toggle Overlay */}
                  {sub.status === 'approved' && (
                    <div className="absolute top-3 right-3 z-10">
                      <button
                        onClick={() => handleToggleFeatured(sub)}
                        disabled={actioningId === sub.id}
                        className={cn(
                          "p-2.5 rounded-full backdrop-blur-sm cursor-pointer transition-all duration-300 shadow-md",
                          sub.featured 
                            ? "bg-yellow-400 text-gray-950 scale-105" 
                            : "bg-black/45 text-white/90 hover:bg-black/60"
                        )}
                        title={sub.featured ? "De-feature Design" : "Pin to Gallery Top"}
                      >
                        <Star size={14} fill={sub.featured ? "currentColor" : "none"} />
                      </button>
                    </div>
                  )}

                  {/* Image Frame */}
                  <div className="relative aspect-[4/3] bg-gray-900 overflow-hidden duration-300">
                    <img 
                      src={sub.imageUrl} 
                      className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-700" 
                      alt={sub.caption} 
                      referrerPolicy="no-referrer"
                    />
                    
                    {/* Zoom Trigger */}
                    <button 
                      onClick={() => setSelectedImage(sub.imageUrl)}
                      className="absolute bottom-3 right-3 bg-black/50 hover:bg-black/75 text-white p-2 rounded-xl backdrop-blur-sm transition-all opacity-0 group-hover:opacity-100 duration-200 cursor-pointer"
                      title="Zoom Large Screen"
                    >
                      <Maximize2 size={13} />
                    </button>

                    {/* Left Badges */}
                    <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
                      {sub.status === 'pending' && (
                        <span className="bg-orange-500 text-white text-[8px] font-black uppercase tracking-wider px-2 py-1 rounded-md shadow">
                          Pending
                        </span>
                      )}
                      {sub.status === 'approved' && (
                        <span className="bg-teal-500 text-white text-[8px] font-black uppercase tracking-wider px-2 py-1 rounded-md shadow">
                          Approved
                        </span>
                      )}
                      {sub.status === 'rejected' && (
                        <span className="bg-red-500 text-white text-[8px] font-black uppercase tracking-wider px-2 py-1 rounded-md shadow">
                          Rejected
                        </span>
                      )}
                      
                      {sub.featured && (
                        <span className="bg-gradient-to-r from-amber-500 to-yellow-400 text-white text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-md shadow flex items-center gap-1">
                          <Sparkles size={10} />
                          Featured
                        </span>
                      )}

                      {sub.earnedCredits > 0 && (
                        <span className="bg-white dark:bg-stone-800 text-gray-900 dark:text-stone-100 text-[8px] font-black uppercase tracking-wider px-2 py-1 rounded-md shadow flex items-center gap-1">
                          <Coins className="text-yellow-500" size={10} />
                          +{sub.earnedCredits} Pts
                        </span>
                      )}

                      {(sub.isFlagged || (sub.safetyScore && sub.safetyScore !== 'clean')) && (
                        <span className="bg-amber-600 text-white text-[8px] font-black uppercase tracking-wider px-2 py-1 rounded-md shadow flex items-center gap-1">
                          <AlertTriangle size={9} />
                          Flagged for Review
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Content Space */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      {/* Product tagged reference & Captions */}
                      {editingId === sub.id ? (
                        <div className="space-y-3 mb-4 bg-gray-50/50 dark:bg-stone-850/60 p-3.5 rounded-2xl border border-gray-100 dark:border-stone-800">
                          <div>
                            <label className="text-[10px] uppercase font-bold text-gray-500 dark:text-stone-400 tracking-wider mb-1 block">
                              Edit Caption:
                            </label>
                            <textarea
                              value={editCaption}
                              onChange={(e) => setEditCaption(e.target.value)}
                              rows={2}
                              className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft focus:ring-1 focus:ring-brand-soft resize-none"
                              placeholder="Type caption..."
                            />
                          </div>

                          <div>
                            <label className="text-[10px] uppercase font-bold text-gray-500 dark:text-stone-400 tracking-wider mb-1 block">
                              Tagged Shirt:
                            </label>
                            <select
                              value={productNames.includes(editProductName) ? editProductName : "custom"}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === "custom") {
                                  setEditProductName("");
                                } else {
                                  setEditProductName(val);
                                }
                              }}
                              className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft focus:ring-1 focus:ring-brand-soft appearance-none cursor-pointer mb-2"
                            >
                              <option value="" disabled>Choose a shirt/product...</option>
                              {productNames.map((name, idx) => (
                                <option key={`opt-prod-${name}-${idx}`} value={name}>{name}</option>
                              ))}
                              <option value="custom">✍️ Custom Product Tag...</option>
                            </select>

                            {(!productNames.includes(editProductName) || editProductName === "") && (
                              <input
                                type="text"
                                value={editProductName}
                                onChange={(e) => setEditProductName(e.target.value)}
                                className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft focus:ring-1 focus:ring-brand-soft"
                                placeholder="Type custom shirt name..."
                              />
                            )}
                          </div>

                          <div>
                            <label className="text-[10px] uppercase font-bold text-gray-500 dark:text-stone-400 tracking-wider mb-1 block">
                              Image Alt Text (Accessibility & Screen Readers):
                            </label>
                            <input
                              type="text"
                              value={editAltText}
                              onChange={(e) => setEditAltText(e.target.value)}
                              className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft focus:ring-1 focus:ring-brand-soft"
                              placeholder="Accurate visual description of what is in this image..."
                            />
                            <p className="text-[9px] text-gray-400 mt-0.5">Helps visually impaired visitors & improves site search indexing</p>
                          </div>

                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(sub.id)}
                              disabled={actioningId === sub.id}
                              className="flex-1 bg-teal-500 hover:bg-teal-600 text-white font-bold text-[11px] py-1.5 rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 shadow-sm"
                            >
                              <Save size={12} />
                              <span>Save Changes</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              disabled={actioningId === sub.id}
                              className="flex-1 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-750 text-gray-600 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100 font-bold text-[11px] py-1.5 rounded-xl transition-all cursor-pointer text-center"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* Product tagged reference */}
                          <div className="text-[10px] uppercase font-black text-brand-soft/80 tracking-widest mb-2.5 flex items-center gap-1 font-mono">
                            <ExternalLink size={9} />
                            Tagged: {sub.productName}
                          </div>

                          {/* Captions */}
                          <p className="text-gray-950 dark:text-stone-100 font-medium text-sm leading-relaxed line-clamp-3 mb-2">
                            "{sub.caption}"
                          </p>

                          {/* Image Alt Text Badge */}
                          {sub.altText && (
                            <div className="bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-850 rounded-xl p-2 mb-3 text-[10px] text-teal-900 dark:text-teal-300">
                              <span className="font-black uppercase tracking-wider block text-[8px] text-teal-600 dark:text-teal-400 mb-0.5">
                                Image Alt Text:
                              </span>
                              <span className="italic font-medium">"{sub.altText}"</span>
                            </div>
                          )}

                          {/* Automated Moderation Safety Tag */}
                          {(sub.isFlagged || (sub.safetyScore && sub.safetyScore !== 'clean')) && (
                            <div className="bg-amber-500/10 dark:bg-amber-950/25 border border-amber-500/30 rounded-xl p-2.5 mb-3 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-1.5 font-sans">
                              <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" />
                              <div className="space-y-0.5">
                                <span className="font-bold">Text Moderation Filter Triggered: </span>
                                {sub.safetyFlags && sub.safetyFlags.length > 0 && (
                                  <span className="font-mono text-[10px] bg-amber-500/20 px-1 py-0.5 rounded border border-amber-500/30">
                                    {sub.safetyFlags.join(', ')}
                                  </span>
                                )}
                                {sub.safetyDetails && (
                                  <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5">
                                    {sub.safetyDetails}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      {/* Show rejection reason if available */}
                      {sub.status === 'rejected' && sub.rejectReason && (
                        <div className="bg-red-50/75 dark:bg-rose-950/40 border border-red-100 dark:border-rose-900/60 rounded-2xl p-3 mb-4">
                          <p className="text-[10px] font-bold text-red-800 dark:text-rose-300 uppercase tracking-wide">Rejection Reason:</p>
                          <p className="text-xs text-red-600 dark:text-rose-400 font-semibold">{sub.rejectReason}</p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-stone-800">
                      
                      {/* Submissions interactive points adjuster for pending cards */}
                      {sub.status === 'pending' && (
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase tracking-wider flex items-center gap-1">
                            <Coins size={10} className="text-yellow-500" />
                            Loyalty Points to Award:
                          </label>
                          <div className="flex gap-1.5 items-center">
                            {POINTS_PRESETS.map(pts => (
                              <button
                                key={pts}
                                type="button"
                                onClick={() => setCustomPoints(prev => ({ ...prev, [sub.id]: pts }))}
                                className={cn(
                                  "text-[10px] px-2.5 py-1.5 rounded-lg border font-bold transition-all cursor-pointer",
                                  pointsVal === pts 
                                    ? "bg-yellow-400/10 border-yellow-500 text-yellow-600 dark:text-yellow-400 shadow-sm"
                                    : "bg-gray-50 dark:bg-stone-800 border-gray-200 dark:border-stone-700 text-gray-600 dark:text-stone-300 hover:bg-gray-100 dark:hover:bg-stone-750"
                                )}
                              >
                                +{pts}
                              </button>
                            ))}
                            {/* Custom numerical input */}
                            <input
                              type="number"
                              value={pointsVal}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0;
                                setCustomPoints(prev => ({ ...prev, [sub.id]: val }));
                              }}
                              className="w-16 text-center text-[10px] font-black py-1.5 border border-gray-200 dark:border-stone-700 rounded-lg focus:outline-none focus:border-brand-soft bg-gray-50/50 dark:bg-stone-800 dark:text-stone-100"
                              placeholder="Other"
                              min="0"
                            />
                          </div>
                        </div>
                      )}

                      {/* Submitter Bio Profile spotlight preview */}
                      <div className="flex items-center justify-between gap-4">
                        
                        {/* Profile clickable spot */}
                        <button
                          type="button"
                          onClick={() => openSpotlight(sub)}
                          className="flex items-center gap-2 text-left group/bio cursor-pointer"
                          title="Click to view full submitter spotlight history"
                        >
                          <img 
                            src={sub.userPhotoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${sub.userId}`} 
                            className="w-8 h-8 rounded-full border border-gray-100 dark:border-stone-700 group-hover/bio:scale-105 group-hover/bio:border-brand-soft transition-all" 
                            alt="Submitter"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-900 dark:text-stone-100 truncate group-hover/bio:text-brand-soft transition-colors">{sub.userDisplayName}</p>
                            <p className="text-[10px] text-gray-400 dark:text-stone-400 font-medium">Spotlight history &gt;</p>
                          </div>
                        </button>

                        {/* Standard Action Deck */}
                        <div className="flex gap-1.5 shrink-0">
                          {sub.status !== 'approved' && (
                            <button
                              onClick={() => handleApprove(sub.id)}
                              disabled={actioningId === sub.id}
                              className="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all hover:scale-103 active:scale-95 cursor-pointer disabled:opacity-50"
                            >
                              <Check size={13} strokeWidth={3} />
                              <span>{sub.status === 'rejected' ? 'Re-Approve' : 'Approve'}</span>
                            </button>
                          )}
                          
                          {sub.status === 'pending' && (
                            <button
                              onClick={() => setRejectingSub(sub)}
                              disabled={actioningId === sub.id}
                              className="bg-red-50 dark:bg-rose-950/40 text-red-650 hover:bg-red-100/80 dark:hover:bg-rose-900/60 px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all text-red-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                              title="Reject & specify reason"
                            >
                              <X size={13} strokeWidth={3} />
                              <span>Reject</span>
                            </button>
                          )}

                          {editingId !== sub.id && (
                            <button
                              onClick={() => startEditing(sub)}
                              disabled={actioningId === sub.id}
                              className="bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-600 dark:text-stone-300 hover:bg-gray-100 dark:hover:bg-stone-750 p-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center shrink-0"
                              title="Edit Caption, Tagged Gear & Alt Text"
                            >
                              <Pencil size={13} />
                            </button>
                          )}

                          {sub.status !== 'pending' && (
                            <button
                              onClick={() => handleDeletePermanent(sub.id)}
                              disabled={actioningId === sub.id}
                              className="bg-gray-50 dark:bg-stone-800 text-gray-500 dark:text-stone-400 hover:bg-red-50 dark:hover:bg-rose-950/40 hover:text-red-600 dark:hover:text-rose-400 p-2 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                              title="Delete Submission Permanently"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>

                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </Suspense>
      </AdminModuleErrorBoundary>

      {/* Bulk Floating Actions Drawer at the Bottom (appears when checkboxes are ticked) */}
      <AnimatePresence>
        {selectedSubmissionIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="fixed bottom-6 inset-x-4 max-w-4xl mx-auto bg-gray-950 text-white p-4.5 rounded-[24px] shadow-2xl z-50 flex flex-col md:flex-row items-center justify-between gap-4 border border-white/10 backdrop-blur-md"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-brand-soft rounded-2xl text-white">
                <CheckSquare size={18} />
              </div>
              <div>
                <h4 className="font-heading font-black text-sm">Bulk Command Deck Activated</h4>
                <p className="text-[10px] text-gray-400">Performing actions on <span className="font-black text-brand-soft">{selectedSubmissionIds.length}</span> selected photo designs</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 items-center">
              
              <button
                onClick={handleBulkApprove}
                disabled={actioningId === "bulk"}
                className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-emerald-500/10 cursor-pointer disabled:opacity-50"
              >
                <Check size={14} strokeWidth={3} />
                <span>Bulk Approve</span>
              </button>

              <button
                onClick={() => setBulkRejecting(true)}
                disabled={actioningId === "bulk"}
                className="bg-orange-500/20 border border-orange-500/30 text-orange-400 hover:bg-orange-500/30 font-bold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <X size={14} strokeWidth={3} />
                <span>Bulk Reject</span>
              </button>

              <button
                onClick={handleBulkDelete}
                disabled={actioningId === "bulk"}
                className="bg-white/5 hover:bg-red-500/20 hover:text-red-400 text-gray-400 border border-white/5 font-bold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>Bulk Delete</span>
              </button>

              <div className="h-5 w-[1px] bg-white/15 mx-1 hidden md:block" />

              <button
                onClick={() => setSelectedSubmissionIds([])}
                className="text-gray-400 hover:text-white font-black text-[10px] uppercase tracking-wider px-3 py-2 rounded-lg cursor-pointer"
              >
                Clear Count
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Submitter Spotlight slide-over panel */}
      <AnimatePresence>
        {spotlightUserSubmissions && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            {/* Dark glass cover background */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSpotlightUserSubmissions(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            
            <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
              <motion.div 
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 220 }}
                className="w-screen max-w-md bg-white dark:bg-stone-900 shadow-2xl flex flex-col pt-4 overflow-y-auto"
              >
                {/* Panel head */}
                <div className="px-6 py-4 border-b border-gray-100 dark:border-stone-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users size={18} className="text-brand-soft font-black" />
                    <h3 className="font-heading font-black text-gray-900 dark:text-stone-100 text-base">Submitter Spotlight</h3>
                  </div>
                  <button 
                    onClick={() => setSpotlightUserSubmissions(null)}
                    className="text-gray-400 dark:text-stone-400 hover:text-gray-650 dark:hover:text-stone-200 p-2 hover:bg-gray-100 dark:hover:bg-stone-800 rounded-full transition-all cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Profile Card Summary */}
                <div className="p-6 bg-gradient-to-b from-gray-50 to-white dark:from-stone-850 dark:to-stone-900 text-center pb-8 border-b border-gray-100 dark:border-stone-800">
                  <img 
                    src={spotlightUserSubmissions.photoURL} 
                    className="w-20 h-20 rounded-full border-4 border-white dark:border-stone-800 shadow-md mx-auto mb-3" 
                    alt="User"
                  />
                  <h4 className="font-heading font-black text-gray-900 dark:text-stone-100 text-lg">{spotlightUserSubmissions.displayName}</h4>
                  <p className="text-[10px] text-gray-400 dark:text-stone-400 font-mono select-all">User ID: {spotlightUserSubmissions.userId}</p>
                  
                  {/* Spotlight Stats Grid */}
                  <div className="grid grid-cols-2 gap-3 mt-5">
                    
                    <div className="bg-white dark:bg-stone-800 border border-gray-100 dark:border-stone-700 p-3 rounded-2xl">
                      <span className="block text-[9px] text-gray-400 dark:text-stone-400 font-bold uppercase tracking-wider mb-1">Total Uploads</span>
                      <strong className="text-xl font-black text-gray-950 dark:text-stone-100">{spotlightUserSubmissions.items.length}</strong>
                    </div>

                    <div className="bg-white dark:bg-stone-800 border border-gray-100 dark:border-stone-700 p-3 rounded-2xl">
                      <span className="block text-[9px] text-gray-400 dark:text-stone-400 font-bold uppercase tracking-wider mb-1">Points Earned</span>
                      <strong className="text-xl font-black text-yellow-600 dark:text-yellow-400 flex items-center justify-center gap-1.5">
                        <Coins size={14} className="text-yellow-500 shrink-0" />
                        {spotlightUserSubmissions.items
                          .filter(s => s.status === 'approved')
                          .reduce((sum, s) => sum + (s.earnedCredits || 0), 0)}
                      </strong>
                    </div>

                  </div>

                  {/* Filter Search Shortcut */}
                  <button
                    onClick={() => {
                      setSearchQuery(spotlightUserSubmissions.displayName);
                      setSpotlightUserSubmissions(null);
                    }}
                    className="mt-4 w-full bg-gray-900 hover:bg-gray-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white font-bold text-xs py-2.5 rounded-xl transition-all cursor-pointer shadow-sm hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-1.5"
                  >
                    <Search size={14} />
                    <span>Filter Moderation Queue for This User</span>
                  </button>
                </div>

                {/* Timeline list of their uploads */}
                <div className="p-6 flex-1 bg-white dark:bg-stone-900">
                  <h5 className="font-heading font-black text-xs text-gray-900 dark:text-stone-100 uppercase tracking-wider mb-4">Submission History</h5>
                  <div className="space-y-4">
                    {spotlightUserSubmissions.items.map(subItem => (
                      <div key={subItem.id} className="bg-gray-50 dark:bg-stone-850 rounded-2xl p-3 border border-gray-100 dark:border-stone-800 flex gap-3.5 items-center">
                        <img 
                          src={subItem.imageUrl} 
                          className="w-14 h-14 rounded-xl object-cover border border-gray-250 dark:border-stone-700 cursor-zoom-in shrink-0" 
                          onClick={() => setSelectedImage(subItem.imageUrl)}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-gray-900 dark:text-stone-100 truncate leading-snug">"{subItem.caption}"</p>
                          <p className="text-[10px] text-gray-400 dark:text-stone-400 mt-1 truncate">Product: {subItem.productName}</p>
                          
                          <div className="flex gap-1.5 mt-2">
                            {subItem.status === 'pending' && <span className="bg-orange-500/10 text-orange-600 font-black tracking-wide text-[8px] uppercase px-1.5 py-0.5 rounded leading-none">Pending</span>}
                            {subItem.status === 'approved' && <span className="bg-emerald-500/10 text-emerald-600 font-black tracking-wide text-[8px] uppercase px-1.5 py-0.5 rounded leading-none">Approved</span>}
                            {subItem.status === 'rejected' && <span className="bg-red-500/10 text-red-600 font-black tracking-wide text-[8px] uppercase px-1.5 py-0.5 rounded leading-none">Rejected</span>}
                            
                            {subItem.featured && <span className="bg-yellow-400/20 text-yellow-600 font-black tracking-wide text-[8px] uppercase px-1.5 py-0.5 rounded leading-none">Featured</span>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Single Reject Reason Dialog */}
      <AnimatePresence>
        {rejectingSub && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRejectingSub(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white dark:bg-stone-900 rounded-[32px] overflow-hidden p-6 max-w-md w-full shadow-2xl relative z-10 border border-gray-150 dark:border-stone-800"
            >
              <button 
                onClick={() => setRejectingSub(null)}
                className="absolute top-4 right-4 text-gray-400 dark:text-stone-400 hover:text-gray-650 dark:hover:text-stone-200 p-1.5 hover:bg-gray-100 dark:hover:bg-stone-800 rounded-full transition-all"
              >
                <X size={16} />
              </button>

              <div className="flex items-center gap-2.5 mb-4">
                <div className="p-2.5 bg-red-100 dark:bg-rose-950/60 rounded-2xl text-red-500 dark:text-rose-400">
                  <ShieldAlert size={18} />
                </div>
                <div>
                  <h3 className="font-heading font-black text-gray-900 dark:text-stone-100 text-base">Select Reject Reason</h3>
                  <p className="text-[10px] text-gray-400 dark:text-stone-400">Storing reasons allows polite audit tracking</p>
                </div>
              </div>

              {/* Submitter details review item */}
              <div className="bg-gray-50 dark:bg-stone-850 p-3.5 rounded-2xl border border-gray-100 dark:border-stone-800 flex gap-3.5 items-center mb-5">
                <img src={rejectingSub.imageUrl} className="w-12 h-12 rounded-xl object-cover bg-gray-250 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-900 dark:text-stone-100 truncate">"{rejectingSub.caption}"</p>
                  <p className="text-[10px] text-gray-400 dark:text-stone-400">By {rejectingSub.userDisplayName}</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase tracking-wider block">Standard Moderation Reasons:</label>
                  <select
                    value={chosenRejectReason}
                    onChange={(e) => setChosenRejectReason(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-stone-800 px-4 py-3 border border-gray-200 dark:border-stone-700 rounded-xl text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft placeholder-gray-400 font-bold appearance-none cursor-pointer"
                  >
                    {REJECT_REASONS.map((r, idx) => (
                      <option key={idx} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                {chosenRejectReason === "Other / Admin Discretion" && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase tracking-wider block">Custom Rejection Explanation:</label>
                    <textarea
                      value={customRejectText}
                      onChange={(e) => setCustomRejectText(e.target.value)}
                      placeholder="Enter a descriptive moderation reason for security auditing..."
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft min-h-[70px] font-semibold"
                    />
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRejectingSub(null)}
                    className="flex-1 bg-gray-50 hover:bg-gray-100 dark:bg-stone-800 dark:hover:bg-stone-750 text-gray-600 dark:text-stone-300 font-bold text-xs py-3 rounded-xl transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={executeReject}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-3 rounded-xl transition-all shadow-md shadow-red-605/15 cursor-pointer"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bulk Reject Dialog */}
      <AnimatePresence>
        {bulkRejecting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setBulkRejecting(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-white dark:bg-stone-900 rounded-[32px] overflow-hidden p-6 max-w-sm w-full shadow-2xl relative z-10 border border-gray-150 dark:border-stone-800"
            >
              <button 
                onClick={() => setBulkRejecting(false)}
                className="absolute top-4 right-4 text-gray-400 dark:text-stone-400 hover:text-gray-650 dark:hover:text-stone-200 p-1.5 hover:bg-gray-100 dark:hover:bg-stone-800 rounded-full transition-all"
              >
                <X size={16} />
              </button>

              <div className="flex items-center gap-2.5 mb-5">
                <div className="p-2.5 bg-red-100 dark:bg-rose-950/60 rounded-2xl text-red-500 dark:text-rose-400">
                  <ShieldAlert size={18} />
                </div>
                <div>
                  <h3 className="font-heading font-black text-gray-900 dark:text-stone-100 text-base">Bulk Rejection Reasons</h3>
                  <p className="text-[10px] text-gray-400 dark:text-stone-400">Rejected target total: {selectedSubmissionIds.length} items</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase tracking-wider block font-mono">Select Reason for Group:</label>
                  <select
                    value={bulkRejectReason}
                    onChange={(e) => setBulkRejectReason(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-stone-800 px-4 py-3 border border-gray-200 dark:border-stone-700 rounded-xl text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft placeholder-gray-400 font-bold appearance-none cursor-pointer"
                  >
                    {REJECT_REASONS.map((r, idx) => (
                      <option key={idx} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setBulkRejecting(false)}
                    className="flex-1 bg-gray-50 hover:bg-gray-100 dark:bg-stone-800 dark:hover:bg-stone-750 text-gray-600 dark:text-stone-300 font-bold text-xs py-3 rounded-xl transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkReject}
                    className="flex-1 bg-red-650 bg-red-600 hover:bg-red-700 text-white font-bold text-xs py-3 rounded-xl transition-all shadow-md shadow-red-600/15 cursor-pointer"
                  >
                    Execute Bulk Reject
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Hero Lightbox */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedImage(null)}
            className="fixed inset-0 bg-black/90 backdrop-blur-md z-[100] flex items-center justify-center p-4 cursor-zoom-out"
          >
            <button 
              onClick={() => setSelectedImage(null)}
              className="absolute top-6 right-6 text-white hover:text-gray-300 p-2.5 bg-white/10 rounded-full transition-all cursor-pointer"
            >
              <X size={20} />
            </button>
            <motion.img
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              src={selectedImage}
              className="max-h-[85vh] max-w-[90vw] object-contain rounded-2xl shadow-2xl border-4 border-white/10"
              alt="High Res Zoom"
              referrerPolicy="no-referrer"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Direct Gallery Upload Modal (Bypasses Submittal Queue) */}
      <AdminGalleryUploadModal
        isOpen={isDirectUploadOpen}
        onClose={() => setIsDirectUploadOpen(false)}
        onSuccess={() => {
          onRefresh();
          setActiveTab('active');
        }}
        availableProducts={availableProducts}
      />

      {/* Admin Custom Product Image Manager Modal */}
      {selectedCustomProduct && (
        <ProductImageManagerModal
          productId={selectedCustomProduct.id}
          productName={selectedCustomProduct.name}
          stockThumbnailUrl={selectedCustomProduct.thumbnail_url}
          stockImages={selectedCustomProduct.variants?.map((v: any) => v.image_url).filter(Boolean) || []}
          isOpen={showAdminImageManager}
          onClose={() => {
            setShowAdminImageManager(false);
            setSelectedCustomProduct(null);
          }}
          onImagesUpdated={() => {
            setCustomImagesVer(v => v + 1);
          }}
        />
      )}

      {/* Zero-Cost AI Marketing & Social Media Copilot Modal */}
      {showMarketingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div 
            className="relative w-full max-w-xl bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-6 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-xl">
                  ✨
                </div>
                <div>
                  <h3 className="text-lg font-black tracking-tight">AI Marketing Copilot</h3>
                  <p className="text-xs text-purple-200">Zero-cost social captions & email newsletter generator</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMarketingModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-stone-800 dark:text-stone-200 text-xs">
              {/* Product Selector */}
              <div>
                <label className="block text-[10px] font-black uppercase text-stone-400 font-mono mb-1">
                  Featured Product
                </label>
                <select
                  value={marketingProduct?.id || availableProducts[0]?.id || ''}
                  onChange={(e) => {
                    const found = availableProducts.find(p => String(p.id) === e.target.value);
                    if (found) setMarketingProduct(found);
                  }}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
                >
                  {availableProducts.slice(0, 30).map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name || p.title} (${Number(p.price || 0).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Format & Promo Code */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-stone-400 font-mono mb-1">
                    Campaign Format
                  </label>
                  <div className="flex rounded-xl bg-stone-100 dark:bg-stone-800 p-1 border border-stone-200 dark:border-stone-700">
                    <button
                      type="button"
                      onClick={() => setMarketingType('social')}
                      className={cn(
                        "flex-1 py-1.5 rounded-lg text-center font-bold text-[11px] transition-all cursor-pointer",
                        marketingType === 'social' ? "bg-white dark:bg-stone-900 text-purple-600 shadow-xs" : "text-stone-500"
                      )}
                    >
                      Social (IG/TikTok)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMarketingType('newsletter')}
                      className={cn(
                        "flex-1 py-1.5 rounded-lg text-center font-bold text-[11px] transition-all cursor-pointer",
                        marketingType === 'newsletter' ? "bg-white dark:bg-stone-900 text-purple-600 shadow-xs" : "text-stone-500"
                      )}
                    >
                      Email Newsletter
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-stone-400 font-mono mb-1">
                    Discount Code to Include
                  </label>
                  <input
                    type="text"
                    value={marketingPromoCode}
                    onChange={(e) => setMarketingPromoCode(e.target.value.toUpperCase())}
                    placeholder="FORGE10"
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => handleGenerateMarketing()}
                disabled={isGeneratingMarketing}
                className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isGeneratingMarketing ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Forging Marketing Copy...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>Generate Marketing Campaign</span>
                  </>
                )}
              </button>

              {/* Generated Result */}
              {marketingResult && (
                <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-black uppercase text-purple-600 dark:text-purple-400">
                      Generated Copy Output:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(marketingResult);
                        setCopiedMarketing(true);
                        setTimeout(() => setCopiedMarketing(false), 2000);
                      }}
                      className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 rounded-lg text-[10px] font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {copiedMarketing ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                      <span>{copiedMarketing ? "Copied!" : "Copy to Clipboard"}</span>
                    </button>
                  </div>

                  <div className="bg-stone-50 dark:bg-stone-950 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 font-mono text-[11px] leading-relaxed whitespace-pre-wrap max-h-56 overflow-y-auto">
                    {marketingResult}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
