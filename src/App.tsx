/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Catalog from './components/Catalog';
import WishlistDrawer from './components/WishlistDrawer';
import ProductModal from './components/ProductModal';
import PlayfulLogo from './components/PlayfulLogo';
import LogoImage from './components/LogoImage';
import { Product, CartItem, ProductVariant } from './types';
import { ShoppingBag, X, Plus, Minus, ArrowRight, Shield, Sparkles, AlertCircle, Trash2, Check, CheckSquare, Star, Facebook, Instagram, Linkedin, ClipboardCheck, Clipboard, Twitter, Youtube, Music, Share2, ChevronRight, ChevronLeft, Shuffle, BookOpen, Mail, Send, MessageSquare, Home, Pencil, Clock, Copy, Link as LinkIcon, Heart, Flag, EyeOff, Eye, ShieldAlert, Flame, ZoomIn, Rocket, ShieldCheck, LayoutGrid, Layers, Zap, Bookmark, BookmarkCheck, CornerDownRight, MessageCircle, Loader2, Camera, Key, Cloud, HardDrive, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { 
  getLocalCart, 
  saveLocalCart, 
  mergeCarts, 
  fetchCloudCart, 
  debounceSyncCartWithCloud,
  getLocalCartOwner,
  setLocalCartOwner
} from './lib/cartSync';
import { db, sanitizeFirestorePayload, isQuotaExceededError } from './lib/firebase';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, getDoc, addDoc, onSnapshot, query, orderBy, limit, serverTimestamp, increment } from 'firebase/firestore';
import { getArticleTimingStatus, isArticlePublishedAndLive, syncDueScheduledPosts } from './lib/articleUtils';
import ShareSmileModal from './components/ShareSmileModal';
import { getEffectiveProductThumbnail } from './lib/productCustomImages';
import GalleryLightbox from './components/GalleryLightbox';
import InstagramCaptionModal from './components/InstagramCaptionModal';
import { useFirebase } from './components/FirebaseProvider';
import NewsletterSignupWidget from './components/NewsletterSignupWidget';
import EmailCaptureSystem from './components/EmailCaptureSystem';
import Breadcrumb from './components/Breadcrumb';
import ThemedShowcase from './components/ThemedShowcase';
import { DEFAULT_PAGES } from './data/defaultPages';
import HeroCarousel from './components/HeroCarousel';
import CarouselSection, { type CarouselSlide } from './components/CarouselSection';
import { GUILD_FAQS } from './data/guildFaqs';
import { useTheme } from './context/ThemeContext';
import { captureAffiliateRefFromUrl } from './lib/affiliate';
import { loadGoogleAdsConfig, injectGoogleAdsScript, trackPageView, getVisitorSession } from './lib/googleAdsAnalytics';
import { getCustomerTagDiscount, loadCustomerTagRules, CustomerTagRule } from './lib/customerTags';
import { sanitizeHtml } from './lib/sanitize';
import { SEED_POSTS } from './data/seedPosts';
import { loadAllUnifiedPosts, deletePostPermanently } from './utils/blogStorage';
import { sanitizeBlogTags } from './utils/blogTagSanitizer';
import { scanReviewContent } from './utils/reviewSafetyScanner';
import DownloadAssetWidget from './components/DownloadAssetWidget';
import ChangeCoverImageModal from './components/ChangeCoverImageModal';
import { useFavicon } from './lib/useFavicon';
import { SecretLink } from './types';
import { 
  subscribeSecretLinks, 
  validateSecretToken, 
  cleanSecretCandidate,
  getLocalSecretLinks,
  saveUnlockedSessionToken, 
  removeUnlockedSessionToken, 
  removeUnlockedSessionTokensForLink,
  getUnlockedSessionTokens, 
  recordSecretLinkUsage, 
  isPageExclusiveLocked
} from './lib/secretLinks';
import SecretAccessBanner from './components/SecretAccessBanner';
import SecretRuneGateModal from './components/SecretRuneGateModal';
import SecretLinkShowcase from './components/SecretLinkShowcase';
import AffiliateCodeModal from './components/AffiliateCodeModal';
import GoogleReviewsSection from './components/GoogleReviewsSection';
import GoogleReviewsModal from './components/GoogleReviewsModal';
import PageSEO from './components/PageSEO';
import NotFoundPage from './components/NotFoundPage';
import FormWidgetRenderer from './components/FormWidgetRenderer';
import LaunchEarlyAccessGate from './components/LaunchEarlyAccessGate';
import { isPageEarlyAccessUnlocked, isLaunchPageExpired, formatLaunchExpirationLabel } from './lib/launchEarlyAccess';
import { getLocalDisabledProductIds, getLocalHiddenProductIds } from './lib/catalogVisibility';
import { getPageSeo, buildProductJsonLd, buildContactPageJsonLd } from './utils/seoUtils';
import { 
  GoogleReview, 
  GoogleReviewsSettings, 
  getGoogleReviews, 
  getGoogleReviewsSettings, 
  DEFAULT_GOOGLE_REVIEWS_SETTINGS, 
  INITIAL_SEED_GOOGLE_REVIEWS 
} from './lib/googleReviews';
import { useCurrency } from './context/CurrencyContext';

// Helper to dynamically import lazy React components with automatic retry & fallback recovery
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
            sessionStorage.removeItem('chunk_retry_refreshed_at');
            sessionStorage.removeItem('chunk_retry_refreshed');
            resolve(res);
          })
          .catch((error) => {
            if (remainingRetries <= 0) {
              console.warn('[lazyWithRetry] Retries exhausted, attempting reload or boundary recovery:', error);
              const lastRefresh = Number(sessionStorage.getItem('chunk_retry_refreshed_at') || '0');
              const now = Date.now();
              // Prevent infinite reload loop: only auto-reload once within a 30s window
              if (!lastRefresh || now - lastRefresh > 30000) {
                sessionStorage.setItem('chunk_retry_refreshed_at', String(now));
                sessionStorage.setItem('chunk_retry_refreshed', 'true');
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

// Resilient Error Boundary that catches dynamic chunk loading errors and allows clean single-click reload
interface ModuleErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  error?: Error | null;
}

class ModuleErrorBoundary extends React.Component<ModuleErrorBoundaryProps, ModuleErrorBoundaryState> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn('[ModuleErrorBoundary] Caught chunk/module error:', error, errorInfo);
  }

  reset = () => {
    sessionStorage.removeItem('chunk_retry_refreshed');
    sessionStorage.removeItem('chunk_retry_refreshed_at');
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
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 text-center bg-stone-900/60 rounded-3xl border border-stone-800 m-6 backdrop-blur-md shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 mb-4 shadow-inner">
            <RefreshCw className="w-7 h-7 animate-pulse" />
          </div>
          <h3 className="text-xl font-heading font-bold text-stone-100 mb-2">
            {this.props.fallbackTitle || 'Guild Module Reconnecting'}
          </h3>
          <p className="text-sm text-stone-400 max-w-md mb-6 leading-relaxed">
            The requested module was momentarily unavailable while updating or compiling. Tap Reconnect to sync and mount immediately.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={this.reset}
              className="px-6 py-2.5 bg-brand-primary hover:bg-brand-primary/90 text-stone-950 font-bold text-sm rounded-xl transition shadow-lg flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-4 h-4" />
              Reconnect Now
            </button>
            <button
              onClick={() => {
                sessionStorage.removeItem('chunk_retry_refreshed');
                sessionStorage.removeItem('chunk_retry_refreshed_at');
                sessionStorage.removeItem('admin_chunk_retry_refreshed');
                sessionStorage.removeItem('admin_chunk_retry_refreshed_at');
                window.location.reload();
              }}
              className="px-5 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 font-medium text-sm rounded-xl transition cursor-pointer"
            >
              Full Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}


// Code-split dynamic views for peak Core Web Vitals & PageSpeed performance
const AccountPortal = lazyWithRetry(() => import('./components/AccountPortal'));
const AdminConsole = lazyWithRetry(() => import('./components/AdminConsole'));
const BlogPage = lazyWithRetry(() => import('./components/BlogPage'));
const Checkout = lazyWithRetry(() => import('./components/Checkout'));
const GalleryPage = lazyWithRetry(() => import('./components/GalleryPage'));
const AffiliateDashboard = lazyWithRetry(() => import('./components/AffiliateDashboard'));
const AffiliateLandingPage = lazyWithRetry(() => import('./components/AffiliateLandingPage'));
const PageBuilder = lazyWithRetry(() => import('./components/PageBuilder'));
const ArtisanPitchPage = lazyWithRetry(() => import('./components/ArtisanPitchPage'));
const SignupPage = lazyWithRetry(() => import('./components/SignupPage'));
const GuildFaqCodex = lazyWithRetry(() => import('./components/GuildFaqCodex'));
const PartyAdventureKitBuilder = lazyWithRetry(() => import('./components/PartyAdventureKitBuilder'));
const AiChatWidget = lazyWithRetry(() => import('./components/AiChatWidget'));
const ShippingDashboard = lazyWithRetry(() => import('./components/ShippingDashboard'));
const YoungArtistsPage = lazyWithRetry(() => import('./pages/YoungArtistsPage').then(m => ({ default: m.YoungArtistsPage })));

const ViewLoadingFallback = () => (
  <div className="min-h-[50vh] flex flex-col items-center justify-center py-20 px-4 text-center">
    <div className="w-10 h-10 rounded-full border-3 border-brand-primary/20 border-t-brand-primary animate-spin mb-3" />
    <p className="text-xs uppercase tracking-widest font-bold text-stone-500 font-heading">
      Loading Guild Relics...
    </p>
  </div>
);

// Helper for matching catalog items to high-fidelity, organic lifestyle photography of families, kids and seniors actually styling the gear
function getRealisticLifestyleImage(productName?: string, defaultFallback: string = ""): string {
  const name = (productName || '').toLowerCase();
  if (!name) return defaultFallback;
  
  if (name.includes('dino') || name.includes('tee') || name.includes('t-shirt') || name.includes('shirt')) {
    // Adorable siblings/friends wearing happy colorful adventure T-shirts outdoors
    return "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=1000&auto=format&fit=crop"; 
  }
  if (name.includes('hoodie') || name.includes('sweatshirt')) {
    // Beautiful comfortable hoodies styled outdoors
    return "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1000&auto=format&fit=crop"; 
  }
  if (name.includes('onesie') || name.includes('baby') || name.includes('body')) {
    // Cute small infant wearing organic custom bodysuits
    return "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1000&auto=format&fit=crop";
  }
  if (name.includes('tote') || name.includes('bag')) {
    // Elegant personal cream organic printed canvas shoulder tote
    return "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=1000&auto=format&fit=crop";
  }
  if (name.includes('cap') || name.includes('hat')) {
    // Little kid with active cap in dynamic sunshine smile
    return "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=1000&auto=format&fit=crop";
  }
  if (name.includes('mug') || name.includes('cup')) {
    // Cozy warm campfire beverage feeling with printed kitchenware
    return "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=1000&auto=format&fit=crop";
  }
  return defaultFallback;
}

// Helper for matching gallery names to product IDs for interactive mockups
function findProductIdByName(name?: string): number | null {
  const normalized = (name || '').toLowerCase();
  if (!normalized) return null;
  if (normalized.includes('dino') || normalized.includes('dragon')) return 1;
  if (normalized.includes('hoodie') || normalized.includes('armor') || normalized.includes('hooded') || normalized.includes('fleece') || normalized.includes('spellcaster')) return 2;
  if (normalized.includes('tote') || normalized.includes('bag') || normalized.includes('holding') || normalized.includes('expedition')) return 3;
  if (normalized.includes('cap') || normalized.includes('hat') || normalized.includes('helm')) return 4;
  if (normalized.includes('onesie') || normalized.includes('baby') || normalized.includes('bodysuit')) return 5;
  if (normalized.includes('mug') || normalized.includes('stein') || normalized.includes('goblet') || normalized.includes('chalice')) return 6;
  if (normalized.includes('tee') || normalized.includes('shirt') || normalized.includes('griffin') || normalized.includes('flight')) return 1;
  return null;
}

// Rich product grounding, schema descriptions, and alt-text generator for gallery items
export function getGalleryItemMetadata(item: any) {
  const name = item?.name || 'Fantasy Forge Artifact';
  const nameLower = name.toLowerCase();

  let baseProduct = item?.baseProduct;
  if (!baseProduct) {
    if (nameLower.includes('hoodie') || nameLower.includes('armor') || nameLower.includes('fleece')) {
      baseProduct = '350GSM Arcane Heavy Fleece';
    } else if (nameLower.includes('tee') || nameLower.includes('shirt') || nameLower.includes('flight')) {
      baseProduct = '100% Ringspun Cotton Armor Tee';
    } else if (nameLower.includes('tote') || nameLower.includes('bag') || nameLower.includes('holding')) {
      baseProduct = 'Heavy Expedition Canvas Tote';
    } else if (nameLower.includes('cap') || nameLower.includes('hat') || nameLower.includes('helm')) {
      baseProduct = 'Embroidered Guild Helm Cap';
    } else if (nameLower.includes('mug') || nameLower.includes('stein')) {
      baseProduct = 'Handcrafted Ceramic Tavern Stein';
    } else if (nameLower.includes('bodysuit') || nameLower.includes('onesie')) {
      baseProduct = 'Hero-in-Training Organic Bodysuit';
    } else {
      baseProduct = 'Handcrafted Guild Armor';
    }
  }

  let printFinish = item?.printFinish;
  if (printFinish && (printFinish.toLowerCase().includes('dtf') || printFinish.toLowerCase().includes('direct-to-film'))) {
    printFinish = 'Artisan Guild Armor Print';
  }
  if (!printFinish) {
    if (nameLower.includes('gold') || nameLower.includes('dragon') || nameLower.includes('ember') || nameLower.includes('foil')) {
      printFinish = 'Metallic Gold Foil Screenprint';
    } else if (nameLower.includes('spell') || nameLower.includes('arcane') || nameLower.includes('rune')) {
      printFinish = 'Luminescent Arcane Foil';
    } else if (nameLower.includes('griffin') || nameLower.includes('flight') || nameLower.includes('crest')) {
      printFinish = 'Ultra-HD High-Density Ink';
    } else if (nameLower.includes('tote') || nameLower.includes('bag')) {
      printFinish = 'Heavy-Pigment Canvas Print';
    } else {
      printFinish = 'Artisan Guild Armor Print';
    }
  }

  const verified = item?.verified !== false;
  const richAlt = `${item?.userDisplayName || 'Guild Hero'}'s custom ${name} - "${item?.caption || 'Handcrafted print showcase'}" | Hand-pressed on ${baseProduct} with ${printFinish}`;

  return { baseProduct, printFinish, verified, richAlt };
}

// Tier 2: Print Finish Craftsmanship Visual Badges & Technique groundings
export function getPrintFinishBadge(printFinish: string) {
  const finishLower = (printFinish || '').toLowerCase();
  if (finishLower.includes('gold') || finishLower.includes('metallic') || finishLower.includes('foil screenprint')) {
    return {
      label: 'Metallic Gold Foil Screenprint',
      shortLabel: 'Gold Foil',
      type: 'gold-foil',
      badgeClass: 'bg-amber-500 text-stone-950 border border-amber-300 shadow-md shadow-amber-500/25',
      pillClass: 'from-amber-400 to-yellow-500 text-stone-950',
      icon: 'sparkles' as const,
      description: 'Hand-pressed with reflective metallic gold foil for radiant arcane shimmer'
    };
  }
  if (finishLower.includes('arcane') || finishLower.includes('luminescent')) {
    return {
      label: 'Luminescent Arcane Foil',
      shortLabel: 'Arcane Foil',
      type: 'arcane-foil',
      badgeClass: 'bg-purple-600 text-purple-100 border border-purple-400/70 shadow-md shadow-purple-600/30',
      pillClass: 'from-purple-500 to-indigo-600 text-white',
      icon: 'zap' as const,
      description: 'Luminescent iridescent foil that glints electric violet and cyan under guild lighting'
    };
  }
  if (finishLower.includes('ultra-hd') || finishLower.includes('density') || finishLower.includes('ink')) {
    return {
      label: 'Ultra-HD High-Density Ink',
      shortLabel: 'Ultra-HD Inks',
      type: 'ultra-hd',
      badgeClass: 'bg-sky-600 text-sky-100 border border-sky-400/70 shadow-md shadow-sky-600/30',
      pillClass: 'from-sky-500 to-blue-600 text-white',
      icon: 'sparkles' as const,
      description: 'Micro-pigment inks cured at ultra-high density for surgical line sharpness and deep contrast'
    };
  }
  if (finishLower.includes('canvas') || finishLower.includes('heavy-pigment')) {
    return {
      label: 'Heavy-Pigment Canvas Print',
      shortLabel: 'Heavy Canvas',
      type: 'canvas',
      badgeClass: 'bg-emerald-600 text-emerald-100 border border-emerald-400/70 shadow-md shadow-emerald-600/30',
      pillClass: 'from-emerald-500 to-teal-700 text-white',
      icon: 'shield' as const,
      description: 'Thick pigment suspension dyed into rugged expedition weave for heavy journey durability'
    };
  }
  return {
    label: 'Artisan Guild Armor Print',
    shortLabel: 'Guild Armor',
    type: 'standard',
    badgeClass: 'bg-rose-600 text-rose-100 border border-rose-400/70 shadow-md shadow-rose-600/30',
    pillClass: 'from-rose-500 to-amber-600 text-white',
    icon: 'flame' as const,
    description: 'High-stretch artisan thermal bonding engineered to resist cracking over dozens of dungeon crawls'
  };
}

interface BlogPostViewWrapperProps {
  postId: string;
  onBack: () => void;
  onNavigateToPath?: (category: string, tag?: string | null) => void;
  onNavigateHome?: () => void;
  onEditPost?: (postId: string) => void;
  onSelectPost?: (postId: string) => void;
  renderWidgets: (sections: any[]) => React.ReactNode;
}

function formatArticleMarkdown(text: string): string {
  if (!text) return '';

  let html = text;
  html = html.replace(/^### (.*$)/gim, '<h3 class="text-xl font-black text-stone-900 dark:text-stone-100 mt-6 mb-2 font-heading">$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2 class="text-2xl font-black text-stone-900 dark:text-stone-100 mt-8 mb-3 font-heading">$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1 class="text-3xl font-black text-stone-900 dark:text-stone-100 mt-10 mb-4 font-heading">$1</h1>');
  html = html.replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-amber-500 pl-4 py-2 my-4 italic text-stone-700 dark:text-stone-300 bg-amber-50/60 dark:bg-stone-850/80 rounded-r-xl font-serif">$1</blockquote>');
  // Permit valid http/https, root-relative (/uploads/), data:image, and blob URLs for image sources
  html = html.replace(/!\[(.*?)\]\((.*?)\)/g, (_match, alt, url) => {
    let cleanUrl = url ? url.trim() : '';
    if (!cleanUrl) return '';
    if (cleanUrl.startsWith('uploads/')) cleanUrl = `/${cleanUrl}`;
    if (cleanUrl.startsWith('www.')) cleanUrl = `https://${cleanUrl}`;
    const altHtml = alt ? `<p class="text-center text-xs text-stone-400 dark:text-stone-500 mt-1.5 italic font-mono">${alt}</p>` : '';
    const cleanAlt = (alt || '').trim();
    const isMap = cleanAlt.toLowerCase().includes('map') || cleanUrl.toLowerCase().includes('map') || cleanAlt.toLowerCase().includes('sanctum') || cleanAlt.toLowerCase().includes('tactical');
    const safeName = (cleanAlt || 'chronicle-asset').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign-asset';
    const filename = safeName.endsWith('.png') || safeName.endsWith('.jpg') ? safeName : `${safeName}.png`;
    const downloadHref = `/api/download-asset?url=${encodeURIComponent(cleanUrl)}&filename=${encodeURIComponent(filename)}`;
    const downloadActionHtml = `
      <div class="mt-2.5 flex items-center justify-center gap-2">
        <a href="${downloadHref}" download="${filename}" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold font-mono bg-amber-600 hover:bg-amber-500 text-white transition-all shadow-sm hover:scale-102 active:scale-95 cursor-pointer no-underline">
          <span>📥 Download ${isMap ? 'Map (PNG)' : 'Image (PNG)'}</span>
        </a>
      </div>
    `;
    return `<div class="my-8 space-y-2"><img src="${cleanUrl}" alt="${alt || 'Story visual'}" class="w-full max-h-[550px] object-cover rounded-3xl border border-stone-200 dark:border-stone-800 shadow-md animate-fadeIn" referrerPolicy="no-referrer"/>${altHtml}${downloadActionHtml}</div>`;
  });
  // Only permit valid http/https URLs or root-relative paths for links
  html = html.replace(/\[(.*?)\]\(((?:https?:\/\/|\/|\?|#)[^\s'")]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-amber-600 dark:text-amber-400 underline font-medium hover:text-amber-700 dark:hover:text-amber-300">$1</a>');
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-stone-900 dark:text-stone-100">$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em class="italic">$1</em>');
  html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="ml-4 list-disc text-stone-700 dark:text-stone-300 my-1">$1</li>');

  const parts = html.split(/\n\s*\n/);
  const formatted = parts.map(p => {
    const trimmed = p.trim();
    if (!trimmed) return '';
    if (
      trimmed.startsWith('<h') || 
      trimmed.startsWith('<blockquote') || 
      trimmed.startsWith('<div') || 
      trimmed.startsWith('<li') || 
      trimmed.startsWith('<ul') || 
      trimmed.startsWith('<ol') ||
      trimmed.startsWith('<img') ||
      trimmed.startsWith('<figure') ||
      trimmed.startsWith('<table') ||
      trimmed.startsWith('<pre')
    ) {
      return trimmed;
    }
    return `<p class="my-3 text-stone-700 dark:text-stone-300 leading-relaxed">${trimmed}</p>`;
  }).join('\n');

  return sanitizeHtml(formatted);
}

function BlogPostViewWrapper({ postId, onBack, onNavigateToPath, onNavigateHome, onEditPost, onSelectPost, renderWidgets }: BlogPostViewWrapperProps) {
  const [post, setPost] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Comments, Sharing, and Toast Notification states
  const { user, profile, toggleReadingList, isBookmarked } = useFirebase();
  const { isDark } = useTheme();
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentAuthorName, setCommentAuthorName] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [flaggingCommentId, setFlaggingCommentId] = useState<string | null>(null);
  const [adminCommentTab, setAdminCommentTab] = useState<'all' | 'flagged'>('all');
  const [copied, setCopied] = useState(false);
  const [toastNotification, setToastNotification] = useState<string | null>(null);
  const [showChangeCoverModal, setShowChangeCoverModal] = useState<boolean>(false);

  // Real-time synchronization for post updates (including cover image updates)
  useEffect(() => {
    const handlePostUpdated = (e: any) => {
      const updated = e.detail;
      if (updated && (updated.id === postId || (post && updated.id === post.id))) {
        setPost((prev: any) => ({ ...prev, ...updated }));
      }
    };
    window.addEventListener('fantasy-forge-post-updated', handlePostUpdated);
    return () => window.removeEventListener('fantasy-forge-post-updated', handlePostUpdated);
  }, [postId, post?.id]);

  // Threaded reply & comment reaction states
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyAuthorName, setReplyAuthorName] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [likedCommentKeys, setLikedCommentKeys] = useState<Record<string, boolean>>({});

  const resolvedPostId = post?.id || postId;
  const isSavedInReadingList = isBookmarked(resolvedPostId);
  const handleToggleReadingList = async () => {
    if (!post) return;
    const targetId = resolvedPostId;
    await toggleReadingList({
      postId: targetId,
      title: post.title || 'Untitled Chronicle',
      excerpt: post.excerpt || '',
      category: post.category || 'Chronicle',
      coverImage: post.coverImage || '',
      author: post.author || 'Guild Chronicler',
      readTime: post.readTime || '5 min read'
    });
    setToastNotification(isSavedInReadingList ? 'Removed from your Guild Reading List' : 'Saved to your Guild Reading List in Account Portal!');
  };

  // Recommended Reading posts (3 related articles)
  const [recommendedPosts, setRecommendedPosts] = useState<any[]>([]);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);

  const isAdminUser = Boolean(
    user && (
      user.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.role === 'owner' ||
      profile?.role === 'blogger' ||
      profile?.role === 'scribe' ||
      profile?.role === 'author' ||
      profile?.isBlogger === true ||
      profile?.isAdmin === true ||
      profile?.isSuperAdmin === true
    )
  );

  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);

  const handleDeleteCurrentPost = async () => {
    if (!post || !isAdminUser) return;
    setIsDeletingPost(true);
    try {
      await deletePostPermanently(resolvedPostId);
      setShowDeleteConfirmModal(false);
      onBack();
    } catch (err: any) {
      setToastNotification("Notice deleting chronicle: " + (err.message || String(err)));
      setTimeout(() => onBack(), 1200);
    } finally {
      setIsDeletingPost(false);
    }
  };

  // Likes Counter & Firestore persistence states
  const [likes, setLikes] = useState<number>(0);
  const [hasLiked, setHasLiked] = useState<boolean>(false);
  const [isLiking, setIsLiking] = useState<boolean>(false);

  // Check if post already liked in localStorage
  useEffect(() => {
    if (!resolvedPostId) return;
    try {
      const stored = localStorage.getItem(`forge_liked_post_${resolvedPostId}`) || localStorage.getItem(`forge_liked_post_${postId}`);
      setHasLiked(stored === 'true');
    } catch {
      setHasLiked(false);
    }
  }, [resolvedPostId, postId]);

  // Real-time Firestore listener for live likes updates
  useEffect(() => {
    if (!resolvedPostId) return;
    const docRef = doc(db, 'posts', resolvedPostId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (typeof data.likes === 'number') {
          setLikes(data.likes);
        }
      }
    }, (err) => {
      console.warn("Real-time listener on post likes interrupted:", err);
    });
    return () => unsubscribe();
  }, [resolvedPostId]);

  // Auto-dismiss toast notification
  useEffect(() => {
    if (toastNotification) {
      const timer = setTimeout(() => {
        setToastNotification(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toastNotification]);

  // Fetch Post Detail
  useEffect(() => {
    let active = true;
    async function fetchPostDetail() {
      setLoading(true);
      setError(null);
      try {
        const docRef = doc(db, 'posts', postId);
        let postData: any = null;
        let docExistsInFirestore = false;
        try {
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            docExistsInFirestore = true;
            postData = { id: docSnap.id, ...docSnap.data() };
          }
        } catch (fetchErr) {
          console.warn("Could not read post from Firestore, checking seed fallback:", fetchErr);
        }

        // Merge with local guild vault and server storage to ensure custom cover image and uploaded images are always reflected
        try {
          const { allPosts } = await loadAllUnifiedPosts(postData ? [postData] : []);
          const normalizeSlug = (val: string) => String(val || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          const lowerPostId = String(postId).toLowerCase().trim();
          const normalizedRequestedSlug = normalizeSlug(postId);
          const found = allPosts.find((p: any) => {
            const pId = String(p.id || '').toLowerCase().trim();
            const pSlug = String(p.slug || '').toLowerCase().trim();
            const pNormSlug = normalizeSlug(p.slug || p.title || p.id || '');
            const legacyMatches = Array.isArray(p.legacySlugs)
              ? p.legacySlugs.some((ls: any) => String(ls).toLowerCase().trim() === lowerPostId || normalizeSlug(ls) === normalizedRequestedSlug)
              : false;
            return (
              pId === lowerPostId ||
              pSlug === lowerPostId ||
              pNormSlug === normalizedRequestedSlug ||
              normalizeSlug(pId) === normalizedRequestedSlug ||
              legacyMatches
            );
          });
          if (found) {
            const timeFound = new Date(found.updatedAt || found.date || found.createdAt || 0).getTime();
            const timeRemote = new Date(postData?.updatedAt || postData?.date || postData?.createdAt || 0).getTime();
            const preferredCover = (timeFound >= timeRemote && found.coverImage)
              ? found.coverImage
              : (found.coverImage || postData?.coverImage || found.imageUrl || postData?.imageUrl || '');

            postData = postData ? {
              ...found,
              ...postData,
              slug: found.slug || postData.slug,
              legacySlugs: found.legacySlugs || postData.legacySlugs,
              status: postData.status || found.status,
              coverImage: preferredCover,
              imageUrl: preferredCover,
              image: preferredCover,
              thumbnail: preferredCover,
              sections: (Array.isArray(postData.sections) && postData.sections.length > 0) ? postData.sections : found.sections
            } : { ...found, coverImage: preferredCover, imageUrl: preferredCover };
          }
        } catch (e) {}

        if (!postData) {
          const lowerPostId = String(postId).toLowerCase().trim();
          const fallback = SEED_POSTS.find(p => String(p.id).toLowerCase() === lowerPostId || String(p.slug || '').toLowerCase() === lowerPostId);
          if (fallback) {
            postData = { ...fallback };
          }
        }

        if (postData) {
          const isUnpublished = !isArticlePublishedAndLive(postData);

          if (!isAdminUser && isUnpublished) {
            if (active) setError("This chronicle has not been published yet and is not publicly available.");
            return;
          }

          if (active) {
            setPost(postData);
            if (typeof postData.likes === 'number') {
              setLikes(postData.likes);
            }
          }
          // Increment view counter only once per browser session and only if document exists in Firestore
          const sessionKey = `viewed_post_${postId}`;
          if (!isUnpublished && docExistsInFirestore && typeof window !== 'undefined' && !sessionStorage.getItem(sessionKey)) {
            sessionStorage.setItem(sessionKey, '1');
            updateDoc(docRef, { views: increment(1) }).catch(() => {});
          }
        } else {
          if (active) setError("Could not find this article. It may have been archived by the blacksmith guild.");
        }
      } catch (err: any) {
        console.error("Error loading blog post details:", err);
        const lowerPostId = String(postId).toLowerCase().trim();
        const fallback = SEED_POSTS.find(p => String(p.id).toLowerCase() === lowerPostId || String(p.slug || '').toLowerCase() === lowerPostId);
        if (fallback && active) {
          const isFallbackUnpublished = !isArticlePublishedAndLive(fallback);
          if (!isAdminUser && isFallbackUnpublished) {
            setError("This chronicle has not been published yet and is not publicly available.");
            return;
          }
          setPost(fallback);
          if (typeof fallback.likes === 'number') {
            setLikes(fallback.likes);
          }
        } else {
          if (active) setError(err.message || "Failed to unroll the chronicled scrolls.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchPostDetail();
    return () => {
      active = false;
    };
  }, [postId]);

  // Handle Like increment in Firestore
  const handleLike = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isLiking) return;

    const storageKey = `forge_liked_post_${resolvedPostId}`;
    if (hasLiked) {
      setToastNotification("You have already honored this chronicle with your guild like!");
      return;
    }

    setIsLiking(true);
    // Optimistic increment
    setLikes(prev => prev + 1);
    setHasLiked(true);
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {}

    try {
      const docRef = doc(db, 'posts', post?.id || postId);
      await updateDoc(docRef, { likes: increment(1) });
      setToastNotification("Chronicle honored! Your like has been inscribed in the guild archives.");
    } catch (err: any) {
      console.warn("Notice incrementing likes in Firestore (seed or local chronicle):", err?.message || err);
      // Keep optimistic increment in localStorage so user isn't punished if document is local/seed
      setToastNotification("Chronicle honored! Your appreciation has been recorded in your guild codex.");
    } finally {
      setIsLiking(false);
    }
  };

  // Fetch 3 Recommended Reading posts based on common tags and category
  useEffect(() => {
    if (!post) return;
    let active = true;

    async function fetchRelatedArticles() {
      setLoadingRecommendations(true);
      try {
        const postsRef = collection(db, 'posts');
        let all: any[] = [];
        try {
          const snap = await getDocs(postsRef);
          snap.forEach((d) => {
            all.push({ id: d.id, ...d.data() });
          });
        } catch (fetchErr) {
          console.warn("Could not load posts for related articles from Firestore:", fetchErr);
        }

        const { allPosts: unifiedAll } = await loadAllUnifiedPosts(all);

        const currentTags: string[] = sanitizeBlogTags(post.tags).map((t: string) => t.toLowerCase());
        const currentCategory = (post.category || '').trim().toLowerCase();

        // Strictly exclude current post and any unpublished posts
        const candidates = unifiedAll.filter((p) => {
          if (!p || p.id === resolvedPostId || p.id === postId || p.slug === postId) return false;
          return isArticlePublishedAndLive(p);
        });

        // Compute relevance score: matching tags (+3 pts each) + matching category (+4 pts)
        const scoredCandidates = candidates.map((p) => {
          let score = 0;
          const pTags: string[] = sanitizeBlogTags(p.tags).map((t: string) => t.toLowerCase());
          const matchedTags = pTags.filter((t) => currentTags.includes(t));
          score += matchedTags.length * 3;

          const pCategory = (p.category || '').trim().toLowerCase();
          const isCategoryMatch = Boolean(currentCategory && pCategory === currentCategory);
          if (isCategoryMatch) {
            score += 4;
          }

          let matchReason = 'Guild Chronicle';
          if (matchedTags.length > 0) {
            matchReason = `Shared tags: #${matchedTags.slice(0, 2).join(', #')}`;
          } else if (isCategoryMatch) {
            matchReason = `Related in ${p.category || 'Category'}`;
          } else {
            matchReason = 'Popular in Library';
          }

          return {
            ...p,
            relevanceScore: score,
            matchReason
          };
        });

        // Sort by highest relevance score, then fallback to newest publish/creation date
        scoredCandidates.sort((a, b) => {
          if (b.relevanceScore !== a.relevanceScore) {
            return b.relevanceScore - a.relevanceScore;
          }
          const dateA = new Date(a.date || a.createdAt || 0).getTime();
          const dateB = new Date(b.date || b.createdAt || 0).getTime();
          return dateB - dateA;
        });

        if (active) {
          setRecommendedPosts(scoredCandidates.slice(0, 3));
        }
      } catch (err) {
        console.warn("Failed to fetch recommended reading chronicles:", err);
      } finally {
        if (active) setLoadingRecommendations(false);
      }
    }

    fetchRelatedArticles();
    return () => {
      active = false;
    };
  }, [postId, post, isAdminUser]);

  // Initial seed comments for rich display if no comments exist yet
  const INITIAL_DEMO_COMMENTS = [
    {
      id: 'demo-comment-1',
      authorName: 'Eldrin Stoneforge',
      authorUid: 'eldrin-1',
      authorPhotoURL: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Eldrin',
      content: 'The metallurgical insights in this chronicle are truly legendary. Our dungeon guild tried the cold-wash preservation method and our embroidered sigils look fresh out of the forge!',
      createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
      likes: 6,
      replies: [
        {
          id: 'reply-101',
          authorName: 'Scribe Morvath',
          authorUid: 'morvath-2',
          authorPhotoURL: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Morvath',
          content: 'Agreed, Master Eldrin! The fleece density also protects against damp dungeon chills.',
          createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
          likes: 3
        }
      ]
    },
    {
      id: 'demo-comment-2',
      authorName: 'Lyra Nightshade',
      authorUid: 'lyra-3',
      authorPhotoURL: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Lyra',
      content: 'Would love to see a follow-up dispatch covering enchanted dyes for heavyweight rogue cloaks. Impeccable writing!',
      createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
      likes: 4,
      replies: []
    }
  ];

  // Real-time listener for comments nested under posts/{resolvedPostId}/comments with local persistence
  useEffect(() => {
    if (!resolvedPostId) return;
    const localKey = `forge_post_comments_${resolvedPostId}`;
    try {
      const stored = localStorage.getItem(localKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setComments(parsed);
        } else {
          setComments(INITIAL_DEMO_COMMENTS);
        }
      } else {
        setComments(INITIAL_DEMO_COMMENTS);
      }
    } catch {
      setComments(INITIAL_DEMO_COMMENTS);
    }

    const commentsRef = collection(db, 'posts', resolvedPostId, 'comments');
    const q = query(commentsRef, orderBy('createdAt', 'desc'), limit(25));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedComments: any[] = [];
      snapshot.forEach((doc) => {
        fetchedComments.push({ id: doc.id, ...doc.data() });
      });
      if (fetchedComments.length > 0) {
        setComments(fetchedComments);
        try {
          localStorage.setItem(localKey, JSON.stringify(fetchedComments));
        } catch {}
      }
    }, (err) => {
      console.warn("Notice: Comments Firestore subscription:", err?.message || err);
    });

    return () => unsubscribe();
  }, [resolvedPostId]);

  // Prefill default name for authenticated users
  useEffect(() => {
    if (user) {
      setCommentAuthorName(profile?.displayName || user.displayName || user.email?.split('@')[0] || '');
      setReplyAuthorName(profile?.displayName || user.displayName || user.email?.split('@')[0] || '');
    }
  }, [user, profile]);

  // Handle comment submit
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    // Resolve author name
    let authorName = 'Anonymous Scribe';
    if (user) {
      authorName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Authenticated Scribe';
    } else if (commentAuthorName.trim()) {
      authorName = commentAuthorName.trim();
    }

    setSubmittingComment(true);
    try {
      // Run automated text moderation scanning against prohibited terms & spam
      const scan = scanReviewContent(commentText.trim(), post.title || '', authorName);
      const shouldFlag = scan.safetyScore !== 'clean' || scan.isAutoRejected;

      const newComment: any = {
        id: `comment-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        postId: resolvedPostId,
        content: commentText.trim(),
        authorName,
        authorEmail: user?.email || null,
        authorUid: user?.uid || null,
        authorPhotoURL: user?.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(authorName)}`,
        isFlagged: shouldFlag,
        safetyScore: scan.safetyScore,
        safetyFlags: scan.safetyFlags,
        safetyDetails: scan.details,
        autoModerated: shouldFlag,
        createdAt: new Date().toISOString(),
        likes: 0,
        replies: []
      };
      if (shouldFlag && (scan.rejectionReason || scan.details)) {
        newComment.moderationReason = scan.rejectionReason || scan.details;
      }

      setComments(prev => {
        const updated = [newComment, ...prev];
        try {
          localStorage.setItem(`forge_post_comments_${resolvedPostId}`, JSON.stringify(updated));
        } catch {}
        return updated;
      });

      try {
        const commentDocRef = doc(db, 'posts', resolvedPostId, 'comments', newComment.id);
        await setDoc(commentDocRef, sanitizeFirestorePayload(newComment));
      } catch (err: any) {
        console.warn("Notice: Firestore add comment:", err?.message || err);
      }

      setCommentText('');
      if (shouldFlag) {
        setToastNotification("Your inscription was received and flagged for community guild moderation review.");
      } else {
        setToastNotification("Inscription engraved into the guild parchment!");
      }
    } catch (err) {
      console.error("Error adding comment:", err);
    } finally {
      setSubmittingComment(false);
    }
  };

  // Handle reply submit
  const handleSubmitReply = async (commentId: string) => {
    if (!replyText.trim()) return;
    setSubmittingReply(true);
    try {
      let authorName = 'Anonymous Scribe';
      if (user) {
        authorName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Authenticated Scribe';
      } else if (replyAuthorName.trim()) {
        authorName = replyAuthorName.trim();
      }

      const newReply = {
        id: `reply-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        content: replyText.trim(),
        authorName,
        authorEmail: user?.email || null,
        authorUid: user?.uid || null,
        authorPhotoURL: user?.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(authorName)}`,
        createdAt: new Date().toISOString(),
        likes: 0
      };

      setComments(prev => {
        const updated = prev.map(c => {
          if (c.id === commentId) {
            const replies = Array.isArray(c.replies) ? [...c.replies, newReply] : [newReply];
            return { ...c, replies };
          }
          return c;
        });
        try {
          localStorage.setItem(`forge_post_comments_${resolvedPostId}`, JSON.stringify(updated));
        } catch {}
        return updated;
      });

      // Try syncing to Firestore
      try {
        const commentDocRef = doc(db, 'posts', resolvedPostId, 'comments', commentId);
        const targetComment = comments.find(c => c.id === commentId);
        const currentReplies = targetComment && Array.isArray(targetComment.replies) ? targetComment.replies : [];
        await updateDoc(commentDocRef, {
          replies: sanitizeFirestorePayload([...currentReplies, newReply])
        });
      } catch (err: any) {
        console.warn("Notice syncing reply to Firestore:", err?.message || err);
      }

      setReplyText('');
      setReplyingToCommentId(null);
      setToastNotification("Reply successfully inscribed!");
    } catch (err) {
      console.error("Error submitting reply:", err);
    } finally {
      setSubmittingReply(false);
    }
  };

  // Handle like toggle on comment or reply
  const handleToggleLikeComment = async (commentId: string, replyId?: string) => {
    const key = replyId ? `${commentId}_${replyId}` : commentId;
    const isLiked = Boolean(likedCommentKeys[key]);
    const nextState = !isLiked;

    setLikedCommentKeys(prev => ({ ...prev, [key]: nextState }));

    setComments(prev => {
      const updated = prev.map(c => {
        if (c.id === commentId) {
          if (replyId) {
            const updatedReplies = (c.replies || []).map((r: any) => {
              if (r.id === replyId) {
                const currentLikes = typeof r.likes === 'number' ? r.likes : 0;
                return { ...r, likes: Math.max(0, currentLikes + (nextState ? 1 : -1)) };
              }
              return r;
            });
            return { ...c, replies: updatedReplies };
          } else {
            const currentLikes = typeof c.likes === 'number' ? c.likes : 0;
            return { ...c, likes: Math.max(0, currentLikes + (nextState ? 1 : -1)) };
          }
        }
        return c;
      });
      try {
        localStorage.setItem(`forge_post_comments_${resolvedPostId}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      const commentDocRef = doc(db, 'posts', resolvedPostId, 'comments', commentId);
      if (replyId) {
        const targetComment = comments.find(c => c.id === commentId);
        if (targetComment) {
          const updatedReplies = (targetComment.replies || []).map((r: any) => {
            if (r.id === replyId) {
              const currentLikes = typeof r.likes === 'number' ? r.likes : 0;
              return { ...r, likes: Math.max(0, currentLikes + (nextState ? 1 : -1)) };
            }
            return r;
          });
          await updateDoc(commentDocRef, { replies: sanitizeFirestorePayload(updatedReplies) });
        }
      } else {
        await updateDoc(commentDocRef, {
          likes: increment(nextState ? 1 : -1)
        });
      }
    } catch {}
  };

  // Handle delete reply
  const handleDeleteReply = async (commentId: string, replyId: string) => {
    if (!window.confirm("Remove this reply from the chronicle?")) return;
    setComments(prev => {
      const updated = prev.map(c => {
        if (c.id === commentId) {
          return { ...c, replies: (c.replies || []).filter((r: any) => r.id !== replyId) };
        }
        return c;
      });
      try {
        localStorage.setItem(`forge_post_comments_${resolvedPostId}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      const commentDocRef = doc(db, 'posts', resolvedPostId, 'comments', commentId);
      const targetComment = comments.find(c => c.id === commentId);
      if (targetComment) {
        const updatedReplies = (targetComment.replies || []).filter((r: any) => r.id !== replyId);
        await updateDoc(commentDocRef, { replies: sanitizeFirestorePayload(updatedReplies) });
      }
      setToastNotification("Reply deleted.");
    } catch (err) {
      console.error("Error deleting reply:", err);
    }
  };

  // Handle flag / unflag comment as inappropriate (admin only)
  const handleToggleFlagComment = async (commentId: string, currentFlagState: boolean) => {
    if (!isAdminUser) {
      setToastNotification("Only guild administrators can moderate inscriptions.");
      return;
    }
    setFlaggingCommentId(commentId);
    try {
      const commentDocRef = doc(db, 'posts', resolvedPostId, 'comments', commentId);
      if (!currentFlagState) {
        await updateDoc(commentDocRef, {
          isFlagged: true,
          flaggedAt: new Date().toISOString(),
          flaggedBy: user?.email || 'sithknight2@gmail.com'
        });
        setToastNotification("Inscription flagged as inappropriate and hidden from public view.");
      } else {
        await updateDoc(commentDocRef, {
          isFlagged: false,
          unflaggedAt: new Date().toISOString(),
          unflaggedBy: user?.email || 'sithknight2@gmail.com'
        });
        setToastNotification("Inscription restored to public view.");
      }
    } catch (err: any) {
      console.error("Error updating comment flag state:", err);
      setToastNotification("Failed to update inscription flag status.");
    } finally {
      setFlaggingCommentId(null);
    }
  };

  // Handle delete comment
  const handleDeleteComment = async (commentId: string) => {
    if (!window.confirm("Are you sure you want to delete this comment from the archive?")) return;
    setComments(prev => {
      const updated = prev.filter(c => c.id !== commentId);
      try {
        localStorage.setItem(`forge_post_comments_${resolvedPostId}`, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    try {
      const commentDocRef = doc(db, 'posts', resolvedPostId, 'comments', commentId);
      await deleteDoc(commentDocRef);
      setToastNotification("Inscription removed from the archive.");
    } catch (err) {
      console.error("Error deleting comment:", err);
    }
  };

  const fallbackPostSlug = String(postId || 'article').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const loadingSeo = getPageSeo('blog-post', { path: `/blogs/anvil-and-scroll/${fallbackPostSlug}` });

  if (loading) {
    return (
      <div className="min-h-screen py-32 text-center space-y-4 bg-stone-50/30">
        <PageSEO
          title={loadingSeo.title}
          description={loadingSeo.description}
          ogTitle={loadingSeo.ogTitle}
          ogDescription={loadingSeo.ogDescription}
          ogImage={loadingSeo.ogImage}
          canonical={loadingSeo.canonical}
        />
        <div className="inline-block animate-spin w-10 h-10 rounded-full border-4 border-amber-653 border-t-transparent border-amber-600" />
        <p className="text-stone-500 text-sm font-semibold font-mono">Unrolling scribe archives...</p>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen py-32 text-center max-w-md mx-auto px-4 bg-stone-50/30">
        <PageSEO
          title="Article Not Found | Fantasy Forge Creations"
          description="Explore our Anvil & Scroll tabletop RPG chronicles and guild guides."
          canonical="https://fantasyforge.pro/blogs/anvil-and-scroll"
          noindex={true}
        />
        <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">⚠️</div>
          <h3 className="text-lg font-bold text-gray-900 font-heading">Archival Error</h3>
          <p className="text-stone-500 text-xs leading-relaxed">{error || "Scroll is missing or corrupt."}</p>
          <button
            onClick={onBack}
            className="w-full bg-stone-900 text-white font-bold text-xs py-2.5 rounded-xl hover:bg-stone-800 transition-all cursor-pointer"
          >
            Return to Guild Archives
          </button>
        </div>
      </div>
    );
  }

  // Setup social sharing parameters using canonical clean URL
  const canonicalPostSlug = String(post.slug || post.id || postId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/blogs/anvil-and-scroll/${canonicalPostSlug}` : `https://fantasyforge.pro/blogs/anvil-and-scroll/${canonicalPostSlug}`;
  const postTitleEscaped = encodeURIComponent(post.title || '');
  const shareUrlEscaped = encodeURIComponent(shareUrl);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setToastNotification(`Direct link for "${post.title}" copied to clipboard!`);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  // Comments moderation filtering:
  // Non-administrators can only ever view unflagged public comments.
  // Flagged comments remain securely stored in the database but hidden from public view.
  const publicComments = comments.filter(c => !c.isFlagged && !c.flagged);
  const flaggedComments = comments.filter(c => Boolean(c.isFlagged || c.flagged));
  const displayedComments = isAdminUser
    ? (adminCommentTab === 'flagged' ? flaggedComments : comments)
    : publicComments;

  const displayCoverImage = (
    post?.coverImage || 
    post?.imageUrl || 
    post?.image || 
    post?.thumbnail || 
    (Array.isArray(post?.sections) && post.sections.find((s: any) => s?.imageUrl)?.imageUrl) || 
    'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&auto=format&fit=crop&q=80'
  );

  const postSeo = useMemo(() => {
    if (!post) return null;
    return getPageSeo('blog-post', { post: { ...post, coverImage: displayCoverImage } });
  }, [post, displayCoverImage]);

  return (
    <div className="min-h-screen bg-stone-50/40 dark:bg-stone-950 text-stone-900 dark:text-stone-100 pb-24 relative transition-colors duration-300">
      {postSeo && (
        <PageSEO 
          title={postSeo.title}
          description={postSeo.description}
          ogTitle={postSeo.ogTitle}
          ogDescription={postSeo.ogDescription}
          ogImage={postSeo.ogImage}
          canonical={postSeo.canonical}
        />
      )}
      {/* Floating Copied Link Toast Notification */}
      <AnimatePresence>
        {toastNotification && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="fixed bottom-6 right-6 z-50 bg-stone-950/95 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-amber-500/40 flex items-center gap-3 backdrop-blur-md max-w-md"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <Check size={16} />
            </div>
            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="text-xs font-black font-heading text-amber-200 flex items-center gap-1.5">
                <span>Link Copied to Clipboard</span>
              </div>
              <p className="text-[11px] text-stone-300 font-sans truncate">
                {toastNotification}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToastNotification(null)}
              className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 transition-colors cursor-pointer"
              title="Dismiss notice"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Article Confirmation Modal */}
      {showDeleteConfirmModal && post && isAdminUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-950/60 flex items-center justify-center">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="font-heading font-black text-lg text-stone-900 dark:text-stone-100">Delete Chronicle?</h3>
                <p className="text-xs text-stone-500 font-mono">Irreversible Action</p>
              </div>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              Are you sure you want to permanently delete <strong className="text-stone-900 dark:text-stone-100">"{post.title}"</strong>?
              {post.status === 'draft' ? ' This draft will be permanently purged from your vault, disk storage, and database.' : ' This live post will be permanently removed from your catalog and database.'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirmModal(false)}
                disabled={isDeletingPost}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCurrentPost}
                disabled={isDeletingPost}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                {isDeletingPost ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={13} />
                    <span>Yes, Delete Article</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Quick Editor Bar */}
      {isAdminUser && (
        <div className="bg-stone-950 text-stone-100 px-4 md:px-8 py-2.5 flex items-center justify-between sticky top-0 z-40 border-b border-stone-800 shadow-md">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-amber-400 flex items-center gap-1">
              <span>🛡️ Guild Scribe Panel:</span>
            </span>
            <span className="bg-stone-800 text-stone-300 font-mono px-2 py-0.5 rounded text-[10px] uppercase font-bold border border-stone-700">
              {post.status || 'published'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowChangeCoverModal(true)}
              className="bg-stone-900 hover:bg-stone-850 text-amber-300 hover:text-amber-200 border border-amber-500/40 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95"
              title="Change or upload cover image for this chronicle"
            >
              <Camera size={13} className="text-amber-400" />
              <span>Change Cover Image</span>
            </button>
            <button
              onClick={() => onEditPost ? onEditPost(postId) : onBack()}
              className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95"
              title="Open in PageBuilder to edit sections, SEO, category, and widgets"
            >
              <Pencil size={12} />
              <span>Edit in PageBuilder</span>
            </button>
          </div>
        </div>
      )}

      {/* Article Cover Hero Header */}
      <div className="relative h-[420px] bg-stone-900 flex items-end overflow-hidden">
        {displayCoverImage && (
          <img
            src={displayCoverImage}
            alt={post.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover filter brightness-[0.45]"
          />
        )}
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-stone-50/90 dark:from-stone-950 to-transparent pointer-events-none" />

        {/* Top Floating Row: Breadcrumbs + Direct Copy Link & Like buttons */}
        <div className="absolute top-24 inset-x-4 md:inset-x-8 z-20 flex flex-wrap items-center justify-between gap-3 max-w-[95vw]">
          <Breadcrumb
            variant="glass"
            items={[
              { label: 'Home', icon: <Home size={12} />, onClick: () => onNavigateHome ? onNavigateHome() : onBack() },
              { label: 'Anvil & Scroll', onClick: () => onNavigateToPath ? onNavigateToPath('All', null) : onBack() },
              ...(post.category ? [{ label: post.category, onClick: () => onNavigateToPath ? onNavigateToPath(post.category, null) : onBack() }] : []),
              { label: post.title, active: true }
            ]}
          />

          <div className="flex items-center gap-2 flex-wrap">
            {/* Save to Reading List Button */}
            <button
              type="button"
              onClick={handleToggleReadingList}
              className={cn(
                "min-h-[44px] inline-flex items-center gap-1.5 backdrop-blur-md px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-sm active:scale-95",
                isSavedInReadingList
                  ? "bg-amber-600 text-white border-amber-500 shadow-amber-900/30"
                  : "bg-black/60 hover:bg-black/80 text-amber-200 hover:text-white border-amber-500/30 hover:border-amber-500/50"
              )}
              title={isSavedInReadingList ? "Saved in your Guild Reading List" : "Save to Guild Reading List"}
            >
              <Bookmark size={14} className={isSavedInReadingList ? "fill-white text-white" : "text-amber-400"} />
              <span>{isSavedInReadingList ? "Bookmarked" : "Save to Reading List"}</span>
            </button>

            {/* Direct Like Button with live counter */}
            <button
              type="button"
              onClick={handleLike}
              disabled={isLiking}
              className={cn(
                "min-h-[44px] inline-flex items-center gap-1.5 backdrop-blur-md px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-sm active:scale-95",
                hasLiked
                  ? "bg-amber-500 text-stone-950 font-bold border-amber-400 shadow-amber-900/30"
                  : "bg-black/60 hover:bg-black/80 text-amber-200 hover:text-white border-amber-500/30 hover:border-amber-500/50"
              )}
              title={hasLiked ? "You liked this chronicle!" : "Like this chronicle"}
            >
              <Heart size={14} className={hasLiked ? "fill-stone-950 text-stone-950" : "text-amber-400"} />
              <span>{hasLiked ? "Liked" : "Like"}</span>
              <span className={cn(
                "px-2 py-0.5 rounded font-mono text-[11px] font-bold leading-none",
                hasLiked ? "bg-amber-600/90 text-stone-950" : "bg-black/50 text-amber-200"
              )}>
                {likes}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[44px] inline-flex items-center gap-1.5 bg-black/60 hover:bg-black/80 backdrop-blur-md text-amber-200 hover:text-white px-3.5 py-2 rounded-xl text-xs font-bold border border-amber-500/30 transition-all cursor-pointer shadow-sm active:scale-95"
              title="Copy direct sharable link"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? "Link Copied!" : "Copy Sharable Link"}</span>
            </button>

            {/* Quick Admin Change Cover Action on Hero */}
            {isAdminUser && (
              <button
                type="button"
                onClick={() => setShowChangeCoverModal(true)}
                className="min-h-[44px] inline-flex items-center gap-1.5 bg-black/75 hover:bg-black/90 backdrop-blur-md text-amber-200 hover:text-white px-3.5 py-2 rounded-xl text-xs font-bold border border-amber-500/40 transition-all cursor-pointer shadow-lg active:scale-95 group"
                title="Change or upload cover image for this post"
              >
                <Camera size={14} className="text-amber-400 group-hover:scale-110 transition-transform" />
                <span>Change Cover</span>
              </button>
            )}
          </div>
        </div>

        {/* Meta detail overlay */}
        <div className="max-w-4xl mx-auto px-6 w-full pb-10 z-10 relative space-y-3">
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateToPath ? onNavigateToPath(post.category, null) : onBack()}
              title={`Filter by ${post.category} path on Anvil & Scroll`}
              className="min-h-[44px] px-3.5 py-2 rounded-full bg-amber-500/20 hover:bg-amber-500/30 transition-colors border border-amber-500/40 text-amber-300 text-xs font-bold uppercase tracking-wider cursor-pointer inline-flex items-center"
            >
              <span>{post.category}</span>
            </button>
          </div>
          <h1 className="text-3xl md:text-5xl font-heading font-black tracking-tight text-white leading-tight">
            {post.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-amber-200/90 font-mono">
            <span>By {post.author}</span>
            <span>&bull;</span>
            <span>{post.date}</span>
            <span>&bull;</span>
            <span>{post.readTime}</span>
            <span>&bull;</span>
            <button
              type="button"
              onClick={handleLike}
              disabled={isLiking}
              title={hasLiked ? "You've honored this chronicle with a like!" : "Like this chronicle"}
              className={cn(
                "min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer backdrop-blur-sm border",
                hasLiked
                  ? "bg-amber-500/25 border-amber-500/60 text-amber-300 font-bold"
                  : "bg-black/40 hover:bg-amber-500/20 border-white/20 hover:border-amber-500/40 text-stone-200 hover:text-amber-200"
              )}
            >
              <Heart size={14} className={hasLiked ? "fill-amber-400 text-amber-400" : "text-stone-300"} />
              <span className="font-mono">{likes}</span>
              <span className="text-[10px] uppercase font-sans tracking-wide ml-0.5">{likes === 1 ? 'Like' : 'Likes'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main post layout blocks rendered via custom widgets */}
      <div className="mt-8 max-w-5xl mx-auto px-4 md:px-8">
        <div className="mb-6 bg-white/90 dark:bg-stone-900/90 backdrop-blur-sm border border-stone-200/80 dark:border-stone-800 rounded-2xl p-3 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <Breadcrumb
            variant="light"
            items={[
              { label: 'Home', icon: <Home size={12} />, onClick: () => onNavigateHome ? onNavigateHome() : onBack() },
              { label: 'Anvil & Scroll', onClick: () => onNavigateToPath ? onNavigateToPath('All', null) : onBack() },
              ...(post.category ? [{ label: post.category, onClick: () => onNavigateToPath ? onNavigateToPath(post.category, null) : onBack() }] : []),
              { label: post.title, active: true }
            ]}
          />

          <div className="flex items-center gap-2">
            {/* Quick Like Action */}
            <button
              type="button"
              onClick={handleLike}
              disabled={isLiking}
              className={cn(
                "min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl transition-all cursor-pointer border",
                hasLiked
                  ? "bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700 shadow-2xs"
                  : "bg-stone-100 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-stone-700 dark:text-stone-300 hover:text-amber-700 dark:hover:text-amber-300 border-stone-200 dark:border-stone-700"
              )}
              title={hasLiked ? "You liked this chronicle!" : "Like this chronicle"}
            >
              <Heart size={14} className={hasLiked ? "fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400" : "text-stone-500 dark:text-stone-400"} />
              <span>{hasLiked ? "Liked" : "Like"}</span>
              <span className="font-mono text-xs bg-white/80 dark:bg-stone-900/80 px-2 py-0.5 rounded border border-stone-200/60 dark:border-stone-700 text-stone-800 dark:text-stone-200">
                {likes}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300 hover:text-amber-900 dark:hover:text-amber-300 bg-stone-100 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-stone-200 dark:border-stone-700 px-3.5 py-2 rounded-xl transition-all cursor-pointer"
              title="Copy direct link to this post"
            >
              {copied ? <Check size={14} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={14} className="text-stone-500 dark:text-stone-400" />}
              <span>{copied ? "Copied!" : "Copy Link"}</span>
            </button>

            {isAdminUser && onEditPost && (
              <button
                type="button"
                onClick={() => onEditPost(postId)}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 px-3.5 py-2 rounded-xl transition-all cursor-pointer"
                title="Edit this post in PageBuilder"
              >
                <Pencil size={13} />
                <span>Edit</span>
              </button>
            )}

            {isAdminUser && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirmModal(true)}
                disabled={isDeletingPost}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:text-white bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 border border-rose-200 dark:border-rose-900/60 px-3.5 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                title="Delete this article permanently"
              >
                <Trash2 size={13} />
                <span>{isDeletingPost ? "Deleting..." : "Delete"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tags on article */}
        {(() => {
          const cleanArticleTags = sanitizeBlogTags(post.tags);
          if (cleanArticleTags.length === 0) return null;
          return (
            <div className="flex flex-wrap items-center gap-1 mb-5 max-w-3xl mx-auto">
              <span className="text-[10px] font-mono font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider mr-1">Tags:</span>
              {cleanArticleTags.map((tag: string) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onNavigateToPath ? onNavigateToPath(post.category || 'All', tag) : onBack()}
                  title={`Filter by #${tag} on Anvil & Scroll`}
                  className="inline-flex items-center text-[10px] font-mono font-medium px-2 py-0.5 bg-white dark:bg-stone-900 hover:bg-amber-100 dark:hover:bg-amber-950/60 hover:text-amber-900 dark:hover:text-amber-300 border border-stone-200/80 dark:border-stone-800 rounded text-stone-500 dark:text-stone-400 transition-colors cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          );
        })()}

        {/* Attached Predetermined Downloadable Asset(s) */}
        {post.downloadAsset && !post.sections?.some((s: any) => s.type === 'download' && (s.imageUrl === post.downloadAsset.url || s.downloadUrl === post.downloadAsset.url)) && (
          <div className="max-w-4xl mx-auto mb-10">
            <DownloadAssetWidget
              asset={post.downloadAsset}
              isDark={isDark}
              standaloneCard={true}
            />
          </div>
        )}

        {Array.isArray(post.downloadAssets) && post.downloadAssets.length > 0 && (
          <div className="max-w-4xl mx-auto mb-10 space-y-6">
            {post.downloadAssets.map((assetItem: any, aIdx: number) => (
              <DownloadAssetWidget
                key={assetItem.id || aIdx}
                asset={assetItem}
                isDark={isDark}
                standaloneCard={true}
              />
            ))}
          </div>
        )}

        {post.sections && post.sections.length > 0 ? (
          <div className="grid grid-cols-1 gap-12">
            {renderWidgets(post.sections)}
          </div>
        ) : (
          /* Rich formatted text display */
          <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200/80 dark:border-stone-800 max-w-3xl mx-auto p-8 md:p-12 shadow-sm transition-colors">
            {post.content ? (
              <div 
                className="prose prose-stone dark:prose-invert max-w-none text-stone-800 dark:text-stone-200 text-sm leading-relaxed"
                dangerouslySetInnerHTML={{ __html: formatArticleMarkdown(post.content) }}
              />
            ) : (
              <div className="text-center py-6">
                <p className="text-stone-400 dark:text-stone-500 italic font-medium font-sans mb-3">This scroll has no custom sections designed yet.</p>
                <p className="text-stone-600 dark:text-stone-300 font-medium leading-relaxed max-w-lg mx-auto">{post.excerpt}</p>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* COMBINED INTERACTION HUB:                                 */}
        {/* Appreciation & Honor + Social Sharing + Scribe Comments   */}
        {/* ========================================================= */}
        <div className="mt-14 bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-[32px] p-6 sm:p-8 md:p-10 shadow-sm dark:shadow-stone-950/40 max-w-3xl mx-auto space-y-8 transition-colors">
          
          {/* Top Combined Bar: Reader Appreciation & Social Sharing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-8 border-b border-stone-100 dark:border-stone-800">
            {/* Box 1: Reader Honor & Appreciation */}
            <div className="bg-gradient-to-br from-amber-500/10 via-stone-50 to-amber-600/10 dark:from-stone-800/80 dark:via-stone-800/60 dark:to-amber-950/30 border border-amber-500/20 dark:border-stone-700/60 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold font-mono uppercase tracking-wider text-amber-800 dark:text-amber-400 bg-amber-500/15 dark:bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/20 w-fit">
                  <Sparkles size={11} className="text-amber-600 dark:text-amber-400" />
                  <span>Reader Appreciation</span>
                </div>
                <h4 className="text-base font-bold font-heading text-stone-900 dark:text-stone-100">
                  Enlightened by this chronicle?
                </h4>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  Bestow your mark of honor or save this scroll to your personal guild reading codex.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {/* Like Button */}
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleLike}
                  disabled={isLiking}
                  className={cn(
                    "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-sm",
                    hasLiked
                      ? "bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-black shadow-amber-500/25 ring-2 ring-amber-300 dark:ring-amber-500/50"
                      : "bg-stone-900 dark:bg-stone-800 hover:bg-stone-800 dark:hover:bg-stone-700 text-amber-200 hover:text-white border border-stone-800 dark:border-stone-700"
                  )}
                  title={hasLiked ? "You've honored this chronicle!" : "Like this chronicle"}
                >
                  <Heart
                    size={14}
                    className={cn(
                      "transition-transform",
                      hasLiked ? "fill-stone-950 text-stone-950 scale-110" : "text-amber-400"
                    )}
                  />
                  <span>{hasLiked ? "Honored" : "Like"}</span>
                  <span className={cn(
                    "font-mono px-1.5 py-0.2 rounded-md text-[10px] font-black leading-tight",
                    hasLiked ? "bg-amber-700/40 text-stone-950 font-black" : "bg-stone-800 dark:bg-stone-900 text-amber-300"
                  )}>
                    {likes}
                  </span>
                </motion.button>

                {/* Save to Reading List Button */}
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleToggleReadingList}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-sm border",
                    isSavedInReadingList
                      ? "bg-amber-600 text-white border-amber-500 shadow-amber-600/25"
                      : "bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700"
                  )}
                  title={isSavedInReadingList ? "Saved in your Guild Reading List" : "Save to Guild Reading List"}
                >
                  <Bookmark
                    size={13}
                    className={cn(
                      "transition-transform",
                      isSavedInReadingList ? "fill-white text-white" : "text-amber-600 dark:text-amber-400"
                    )}
                  />
                  <span>{isSavedInReadingList ? "In Reading List" : "Bookmark"}</span>
                </motion.button>
              </div>
            </div>

            {/* Box 2: Social Sharing & Quick Copy Link */}
            <div className="bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700/60 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-bold font-mono uppercase tracking-wider text-stone-600 dark:text-stone-300 bg-stone-200/60 dark:bg-stone-700 px-2 py-0.5 rounded-full w-fit">
                    <Share2 size={11} className="text-amber-600 dark:text-amber-400" />
                    <span>Share Lore</span>
                  </div>

                  {/* Social share icons */}
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`https://twitter.com/intent/tweet?text=Reading%20%22${postTitleEscaped}%22%20on%20The%20Forge%20Chronicles%3A&url=${shareUrlEscaped}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-900 hover:text-white dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors"
                      title="Share on X"
                      aria-label="Share on X"
                    >
                      <Twitter size={15} />
                    </a>
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrlEscaped}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-amber-900 hover:text-white dark:hover:bg-amber-900 text-stone-700 dark:text-stone-300 transition-colors"
                      title="Share on Facebook"
                      aria-label="Share on Facebook"
                    >
                      <Facebook size={15} />
                    </a>
                    <a
                      href={`mailto:?subject=${postTitleEscaped}&body=Check%20out%20this%20article%20on%20The%20Forge%20Chronicles%3A%20${shareUrlEscaped}`}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-600 text-stone-700 dark:text-stone-300 transition-colors"
                      title="Share via Email"
                      aria-label="Share via Email"
                    >
                      <Mail size={15} />
                    </a>
                  </div>
                </div>

                <h4 className="text-base font-bold font-heading text-stone-900 dark:text-stone-100">
                  Pass on the wisdom
                </h4>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  Send this craft log or guide directly to your tabletop party or fellow artisans.
                </p>
              </div>

              {/* Sharable URL input & copy button */}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 min-h-[44px] px-3.5 py-2.5 text-xs font-mono rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 focus:outline-none select-all truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={cn(
                    "min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer shrink-0 shadow-xs",
                    copied
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-stone-900 dark:bg-stone-750 border-stone-900 dark:border-stone-700 text-amber-200 hover:text-white"
                  )}
                  title="Copy link"
                >
                  {copied ? <Check size={14} className="text-white" /> : <Copy size={14} />}
                  <span>{copied ? "Copied!" : "Copy"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Section: Scribe Guild Logs & Community Comments & Replies */}
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3 gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <MessageSquare size={17} />
                </div>
                <div>
                  <h3 className="text-lg font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <span>Guild Scribe Logs & Discussion</span>
                    <span className="text-xs bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-300 px-2 py-0.5 rounded-full font-mono font-bold">
                      {isAdminUser ? comments.length : publicComments.length}
                    </span>
                  </h3>
                </div>
              </div>

              {isAdminUser && flaggedComments.length > 0 && (
                <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setAdminCommentTab('all')}
                    className={cn(
                      "min-h-[44px] px-3.5 py-2 rounded-lg transition-all cursor-pointer flex items-center",
                      adminCommentTab === 'all'
                        ? "bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-2xs font-black"
                        : "text-stone-500 hover:text-stone-900 dark:hover:text-stone-200"
                    )}
                  >
                    All ({comments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminCommentTab('flagged')}
                    className={cn(
                      "min-h-[44px] px-3.5 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                      adminCommentTab === 'flagged'
                        ? "bg-amber-600 text-white shadow-2xs font-black"
                        : "text-amber-700 dark:text-amber-400 hover:text-amber-900"
                    )}
                  >
                    <Flag size={13} className={adminCommentTab === 'flagged' ? 'fill-white' : ''} />
                    Flagged ({flaggedComments.length})
                  </button>
                </div>
              )}
            </div>

            {/* Leave Comment Form */}
            <form onSubmit={handleSubmitComment} className="space-y-3.5 bg-stone-50/70 dark:bg-stone-800/40 border border-stone-200/70 dark:border-stone-800 p-4 sm:p-5 rounded-2xl">
              {!user && (
                <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3.5 py-2 rounded-xl">
                  <span className="font-bold">Posting as Guest Explorer.</span>
                  <span className="text-stone-500 dark:text-stone-400">Sign in to earn guild member badges on your inscriptions.</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3">
                {!user ? (
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase font-black text-stone-400 dark:text-stone-500 tracking-wider">
                      Your Adventurer / Scribe Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Squire Galahad"
                      value={commentAuthorName}
                      onChange={(e) => setCommentAuthorName(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 font-sans"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 bg-white dark:bg-stone-900 p-2.5 rounded-xl border border-stone-200/60 dark:border-stone-750">
                    <img
                      src={profile?.photoURL || user?.photoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${user?.email || 'member'}`}
                      className="w-7 h-7 rounded-full border border-stone-200 dark:border-stone-700 shrink-0"
                      alt="avatar"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                        {profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Guild Member'}
                      </div>
                      <div className="text-[9px] font-mono text-amber-600 dark:text-amber-400">Authenticated Adventurer</div>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase font-black text-stone-400 dark:text-stone-500 tracking-wider">
                    Chronicle Inscription
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Share your thoughts, review, question, or feedback on this craft log..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 font-sans resize-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={submittingComment || !commentText.trim()}
                  className="inline-flex items-center gap-2 bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submittingComment ? (
                    <span className="w-3.5 h-3.5 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send size={12} className="text-amber-400 dark:text-white" />
                  )}
                  <span>Engrave Comment</span>
                </button>
              </div>
            </form>

            {/* Comments and Threaded Replies List */}
            <div className="space-y-4 pt-2">
              {displayedComments.length === 0 ? (
                <div className="py-10 text-center text-stone-400 space-y-1.5 bg-stone-50/50 dark:bg-stone-800/30 rounded-2xl border border-stone-100 dark:border-stone-800 p-4">
                  <MessageSquare className="mx-auto text-stone-300 dark:text-stone-600" size={24} />
                  <p className="text-xs font-bold font-sans text-stone-700 dark:text-stone-300">
                    {adminCommentTab === 'flagged' ? 'No flagged inscriptions found' : 'No comments chronicled yet'}
                  </p>
                  <p className="text-[11px] text-stone-400 max-w-xs mx-auto">
                    {adminCommentTab === 'flagged'
                      ? 'All inscriptions are in good standing.'
                      : 'Be the first adventurer to inscribe your comment and start the discussion!'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <AnimatePresence initial={false}>
                    {displayedComments.map((comment) => {
                      const isAdminComment = comment.authorEmail?.toLowerCase() === 'sithknight2@gmail.com';
                      const isMyComment = user && comment.authorUid === user.uid;
                      const canDelete = isMyComment || isAdminUser;
                      const isCommentFlagged = Boolean(comment.isFlagged || comment.flagged);
                      const isLiked = Boolean(likedCommentKeys[comment.id]);
                      const isReplying = replyingToCommentId === comment.id;
                      const repliesList = Array.isArray(comment.replies) ? comment.replies : [];

                      return (
                        <motion.div
                          key={comment.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ duration: 0.2 }}
                          className={cn(
                            "p-4 sm:p-5 rounded-2xl flex flex-col space-y-3 relative duration-150 transition-all",
                            isCommentFlagged
                              ? "bg-amber-500/10 dark:bg-amber-950/20 border-2 border-amber-400/50 dark:border-amber-700/60 shadow-2xs"
                              : "bg-stone-50/80 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-750 hover:border-stone-300 dark:hover:border-stone-700"
                          )}
                        >
                          {/* Flagged notice for admins */}
                          {isCommentFlagged && isAdminUser && (
                            <div className="bg-amber-100/70 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[10px] font-mono px-2.5 py-1 rounded-lg flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 font-bold">
                                <EyeOff size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                <span>Flagged as Inappropriate &bull; Hidden from Public View</span>
                              </div>
                              {comment.flaggedAt && (
                                <span className="text-[9px] text-amber-750 dark:text-amber-400 font-sans">
                                  Flagged {new Date(comment.flaggedAt).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Comment Header: Avatar, Name, Badges, Date, and Top-Right actions */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={comment.authorPhotoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(comment.authorName)}`}
                                className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-stone-700 border border-stone-200 dark:border-stone-600 shrink-0"
                                alt="avatar"
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-black text-stone-900 dark:text-stone-100 font-heading">
                                    {comment.authorName}
                                  </span>
                                  {isAdminComment && (
                                    <span className="bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-[8px] font-mono px-1.5 py-0.5 rounded font-black uppercase tracking-wider">
                                      Master Smith
                                    </span>
                                  )}
                                  {comment.authorUid && !isAdminComment && (
                                    <span className="bg-stone-200/70 dark:bg-stone-700 text-stone-600 dark:text-stone-300 text-[8px] font-mono px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                                      Guild Member
                                    </span>
                                  )}
                                </div>
                                <div className="text-[9px] font-mono text-stone-400 dark:text-stone-500">
                                  {comment.createdAt ? new Date(comment.createdAt).toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  }) : 'Recent'}
                                </div>
                              </div>
                            </div>

                            {/* Admin Moderation controls */}
                            <div className="flex items-center gap-1 shrink-0">
                              {isAdminUser && (
                                <button
                                  type="button"
                                  disabled={flaggingCommentId === comment.id}
                                  onClick={() => handleToggleFlagComment(comment.id, isCommentFlagged)}
                                  className={cn(
                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer border shadow-2xs",
                                    isCommentFlagged
                                      ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700"
                                      : "bg-white dark:bg-stone-700 hover:bg-amber-50 dark:hover:bg-stone-600 text-stone-600 dark:text-stone-300 hover:text-amber-700 dark:hover:text-amber-300 border-stone-200 dark:border-stone-600"
                                  )}
                                  title={isCommentFlagged ? "Restore to public" : "Flag inappropriate"}
                                >
                                  {flaggingCommentId === comment.id ? (
                                    <span className="w-2.5 h-2.5 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                                  ) : isCommentFlagged ? (
                                    <>
                                      <Eye size={10} className="text-amber-700 dark:text-amber-300" />
                                      <span className="hidden sm:inline">Restore</span>
                                    </>
                                  ) : (
                                    <>
                                      <Flag size={10} className="text-stone-400" />
                                      <span className="hidden sm:inline">Flag</span>
                                    </>
                                  )}
                                </button>
                              )}

                              {canDelete && (
                                <button
                                  onClick={() => handleDeleteComment(comment.id)}
                                  className="p-1 text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-700 rounded-lg transition-colors cursor-pointer"
                                  title="Delete inscription"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Comment Content */}
                          <p className="text-stone-800 dark:text-stone-200 text-xs font-sans leading-relaxed whitespace-pre-wrap break-words pl-0 sm:pl-12">
                            {comment.content}
                          </p>

                          {/* Comment Action Footer: Like Button + Reply Button */}
                          <div className="flex items-center gap-3 pt-1 pl-0 sm:pl-12">
                            {/* Like / Upvote Comment */}
                            <button
                              type="button"
                              onClick={() => handleToggleLikeComment(comment.id)}
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border shadow-2xs",
                                isLiked
                                  ? "bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                                  : "bg-white dark:bg-stone-700 text-stone-600 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 border-stone-200 dark:border-stone-600"
                              )}
                              title={isLiked ? "Unlike comment" : "Like comment"}
                            >
                              <Heart
                                size={12}
                                className={cn(
                                  "transition-transform",
                                  isLiked ? "fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400" : "text-stone-400 dark:text-stone-500"
                                )}
                              />
                              <span className="font-mono text-[11px]">{comment.likes || 0}</span>
                            </button>

                            {/* Reply Button */}
                            <button
                              type="button"
                              onClick={() => {
                                if (isReplying) {
                                  setReplyingToCommentId(null);
                                } else {
                                  setReplyingToCommentId(comment.id);
                                  setReplyText('');
                                }
                              }}
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border shadow-2xs",
                                isReplying
                                  ? "bg-amber-600 text-white border-amber-600"
                                  : "bg-white dark:bg-stone-700 hover:bg-amber-50 dark:hover:bg-stone-650 text-stone-700 dark:text-stone-300 hover:text-amber-800 border-stone-200 dark:border-stone-600"
                              )}
                              title="Leave a reply to this inscription"
                            >
                              <MessageCircle size={12} className={isReplying ? "text-white" : "text-amber-600 dark:text-amber-400"} />
                              <span>{isReplying ? "Cancel Reply" : "Reply"}</span>
                              {repliesList.length > 0 && !isReplying && (
                                <span className="bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 px-1.5 py-0.2 rounded-full font-mono text-[10px]">
                                  {repliesList.length}
                                </span>
                              )}
                            </button>
                          </div>

                          {/* Inline Reply Form (when replyingToCommentId === comment.id) */}
                          <AnimatePresence>
                            {isReplying && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden pl-0 sm:pl-12 pt-2"
                              >
                                <div className="bg-white dark:bg-stone-900 border-2 border-amber-500/40 rounded-2xl p-3.5 space-y-3 shadow-xs">
                                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-400">
                                    <CornerDownRight size={13} className="text-amber-600" />
                                    <span>Replying to {comment.authorName}</span>
                                  </div>

                                  {!user && (
                                    <input
                                      type="text"
                                      placeholder="Your Name (e.g. Scribe Lyndis)"
                                      value={replyAuthorName}
                                      onChange={(e) => setReplyAuthorName(e.target.value)}
                                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-amber-500"
                                    />
                                  )}

                                  <textarea
                                    rows={2}
                                    placeholder={`Write your reply to ${comment.authorName}...`}
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none"
                                  />

                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setReplyingToCommentId(null)}
                                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 transition-colors cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={submittingReply || !replyText.trim()}
                                      onClick={() => handleSubmitReply(comment.id)}
                                      className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs px-4 py-1.5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                                    >
                                      {submittingReply ? (
                                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                      ) : (
                                        <Send size={11} />
                                      )}
                                      <span>Inscribe Reply</span>
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Render Nested Threaded Replies List */}
                          {repliesList.length > 0 && (
                            <div className="pl-2 sm:pl-12 pt-2 space-y-2.5">
                              <div className="border-l-2 border-amber-500/30 pl-3 sm:pl-4 space-y-2.5">
                                {repliesList.map((reply: any) => {
                                  const isMyReply = user && reply.authorUid === user.uid;
                                  const canDeleteReply = isMyReply || isAdminUser;
                                  const isReplyLiked = Boolean(likedCommentKeys[`${comment.id}_${reply.id}`]);

                                  return (
                                    <div
                                      key={reply.id}
                                      className="bg-white/90 dark:bg-stone-850 border border-stone-200/70 dark:border-stone-750 p-3 rounded-xl space-y-2 text-xs"
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                          <img
                                            src={reply.authorPhotoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(reply.authorName || 'reply')}`}
                                            className="w-6 h-6 rounded-lg bg-amber-50 dark:bg-stone-700 border border-stone-200 dark:border-stone-600 shrink-0"
                                            alt="avatar"
                                          />
                                          <div>
                                            <div className="flex items-center gap-1.5">
                                              <span className="font-bold text-stone-900 dark:text-stone-100">
                                                {reply.authorName}
                                              </span>
                                              {reply.authorEmail?.toLowerCase() === 'sithknight2@gmail.com' && (
                                                <span className="bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[7px] font-mono px-1 py-0.2 rounded font-black uppercase">
                                                  Master Smith
                                                </span>
                                              )}
                                            </div>
                                            <span className="text-[9px] font-mono text-stone-400">
                                              {reply.createdAt ? new Date(reply.createdAt).toLocaleDateString(undefined, {
                                                month: 'short',
                                                day: 'numeric',
                                                hour: '2-digit',
                                                minute: '2-digit'
                                              }) : 'Recent'}
                                            </span>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                          {/* Upvote reply */}
                                          <button
                                            type="button"
                                            onClick={() => handleToggleLikeComment(comment.id, reply.id)}
                                            className={cn(
                                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer",
                                              isReplyLiked
                                                ? "bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                                                : "bg-stone-50 dark:bg-stone-750 text-stone-500 dark:text-stone-400 border-stone-200 dark:border-stone-700 hover:text-amber-600 dark:hover:text-amber-400"
                                            )}
                                            title="Like reply"
                                          >
                                            <Heart size={10} className={isReplyLiked ? "fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400" : ""} />
                                            <span>{reply.likes || 0}</span>
                                          </button>

                                          {canDeleteReply && (
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteReply(comment.id, reply.id)}
                                              className="p-1 text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 rounded transition-colors cursor-pointer"
                                              title="Delete reply"
                                            >
                                              <Trash2 size={11} />
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      <p className="text-stone-700 dark:text-stone-300 text-xs font-sans leading-relaxed whitespace-pre-wrap break-words pl-8">
                                        {reply.content}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recommended Reading Section (3 related articles based on tags/category) */}
        {recommendedPosts.length > 0 && (
          <section className="mt-16 max-w-5xl mx-auto pt-10 border-t border-stone-200/70 dark:border-stone-800">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
              <div>
                <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-xs font-mono font-black uppercase tracking-wider mb-1">
                  <Sparkles size={14} className="text-amber-600 dark:text-amber-400" />
                  <span>Curated Guild Lore</span>
                </div>
                <h3 className="text-2xl md:text-3xl font-black font-heading text-stone-900 dark:text-stone-100">
                  Recommended Reading
                </h3>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 font-sans max-w-xs sm:text-right">
                Handpicked chronicles related to <strong className="text-stone-800 dark:text-stone-200">{post.category || 'this path'}</strong> and shared tags.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recommendedPosts.map((recPost) => (
                <article
                  key={recPost.id}
                  onClick={() => {
                    if (onSelectPost) {
                      onSelectPost(recPost.slug || recPost.id);
                    }
                  }}
                  className="group bg-white dark:bg-stone-900 rounded-3xl border border-stone-200/80 dark:border-stone-800 overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col cursor-pointer"
                >
                  {/* Cover thumbnail */}
                  <div className="relative h-44 overflow-hidden bg-stone-100 dark:bg-stone-800">
                    <img
                      src={recPost.coverImage || 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800'}
                      alt={recPost.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 duration-500 transition-all filter brightness-[0.96] dark:brightness-[0.88]"
                    />
                    <div className="absolute top-3 left-3 bg-white/95 dark:bg-stone-900/90 backdrop-blur-xs text-[9px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-300 border border-transparent dark:border-amber-700/40 px-2.5 py-1 rounded-full shadow-xs">
                      {recPost.category}
                    </div>
                    <div className="absolute bottom-3 right-3 bg-stone-950/75 backdrop-blur-xs text-amber-300 text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Clock size={10} />
                      <span>{recPost.readTime || '5 min read'}</span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      {/* Match Reason Tag */}
                      <div className="text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200/70 dark:border-amber-800/60 w-fit flex items-center gap-1">
                        <Sparkles size={9} className="text-amber-600 dark:text-amber-400" />
                        <span>{recPost.matchReason}</span>
                      </div>

                      <h4 className="text-base font-bold font-heading text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                        {recPost.title}
                      </h4>

                      <p className="text-xs text-stone-600 dark:text-stone-300 font-medium line-clamp-2 leading-relaxed">
                        {recPost.excerpt}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-stone-100 dark:border-stone-800 text-xs">
                      <span className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1 group-hover:translate-x-1 duration-200 transition-transform">
                        <span>Read Scroll</span>
                        <ChevronRight size={13} className="text-amber-600 dark:text-amber-400" />
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const recSlug = String(recPost.slug || recPost.id || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                          const url = `${window.location.origin}/blogs/anvil-and-scroll/${recSlug}`;
                          navigator.clipboard.writeText(url);
                          setToastNotification(`Sharable link for "${recPost.title}" copied to clipboard!`);
                        }}
                        className="p-1.5 text-stone-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/60 rounded-lg transition-colors cursor-pointer"
                        title="Copy link to this related chronicle"
                      >
                        <Share2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Elegant Footer Scribe Mark */}
        <div className="max-w-3xl mx-auto text-center mt-16 border-t border-stone-200/60 dark:border-stone-800 pt-8 px-4">
          <div className="inline-flex items-center justify-center p-3 bg-white dark:bg-stone-900 rounded-full border border-stone-100 dark:border-stone-800 shadow-sm mb-4">
            <img 
              src={`https://api.dicebear.com/7.x/bottts/svg?seed=${post.author || 'scribe'}`} 
              className="w-10 h-10 rounded-full bg-amber-50 dark:bg-stone-800 border border-amber-100 dark:border-stone-700 shrink-0" 
              alt="author-icon" 
            />
          </div>
          <h5 className="text-xs font-bold text-stone-900 dark:text-stone-100 font-heading">End of Archive Log</h5>
          <p className="text-[10px] text-stone-400 dark:text-stone-500 font-mono mt-0.5">Chronicled by {post.author || 'Guild Historian'} on {post.date}</p>
          <button
            onClick={onBack}
            className="mt-6 inline-flex items-center gap-2 bg-stone-900 dark:bg-amber-500 text-amber-200 dark:text-stone-950 hover:text-white dark:hover:text-stone-950 hover:bg-stone-800 dark:hover:bg-amber-400 text-xs font-black px-6 py-3 rounded-full shadow transition-all cursor-pointer"
          >
            <span>Explore Other Chronicled Scrolls</span>
          </button>
        </div>

        {/* Change Cover Image Modal */}
        {showChangeCoverModal && post && (
          <ChangeCoverImageModal
            isOpen={showChangeCoverModal}
            onClose={() => setShowChangeCoverModal(false)}
            post={post}
            onCoverUpdated={(newUrl, updatedPost) => {
              setPost(updatedPost);
              setToastNotification(`Cover image updated!`);
            }}
          />
        )}
      </div>
    </div>
  );
}

function BlogWidgetSection({
  widget,
  posts,
  onSelectPost,
  onViewAll
}: {
  key?: any;
  widget: any;
  posts: any[];
  onSelectPost: (id: string) => void;
  onViewAll: () => void;
}) {
  const { user, profile } = useFirebase();
  const isAdminUser = Boolean(
    user && (
      user.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.role === 'owner' ||
      profile?.isAdmin === true ||
      profile?.isSuperAdmin === true
    )
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [sortMode, setSortMode] = useState<'newest' | 'oldest' | 'shuffled'>('newest');
  const [shuffleSeed, setShuffleSeed] = useState('seed');
  const PAGE_SIZE = 9;

  const curatedIds = Array.isArray(widget.curatedPostIds) ? widget.curatedPostIds : [];
  
  // Strictly filter to only published and live posts (never showing drafts or scheduled posts)
  const publishedPosts = posts.filter((p: any) => isArticlePublishedAndLive(p));

  const displayPosts = widget.curationMode === 'curated'
    ? (publishedPosts.filter((p: any) => curatedIds.includes(p.id)).length > 0
        ? publishedPosts.filter((p: any) => curatedIds.includes(p.id))
        : publishedPosts)
    : publishedPosts;

  const sortedPosts = [...displayPosts].sort((a, b) => {
    if (sortMode === 'shuffled') {
      const hashA = (a.id + shuffleSeed).split('').reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) % 1000003, 7);
      const hashB = (b.id + shuffleSeed).split('').reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) % 1000003, 7);
      return hashA - hashB;
    }
    if (sortMode === 'oldest') {
      const dateA = new Date(a.date || a.createdAt || 0).getTime();
      const dateB = new Date(b.date || b.createdAt || 0).getTime();
      return dateA - dateB;
    }
    const dateA = new Date(a.date || a.createdAt || 0).getTime();
    const dateB = new Date(b.date || b.createdAt || 0).getTime();
    return dateB - dateA;
  });

  const totalPages = Math.max(1, Math.ceil(sortedPosts.length / PAGE_SIZE));
  const currentPageClamped = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (currentPageClamped - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, sortedPosts.length);
  const paginatedPosts = sortedPosts.slice(startIndex, endIndex);

  const handleShuffle = () => {
    setSortMode('shuffled');
    setShuffleSeed(Date.now().toString(36) + Math.random().toString(36).substring(2, 6));
    setCurrentPage(1);
  };

  return (
    <div className="bg-white dark:bg-stone-950 py-16 px-4 border-b border-gray-100/50 dark:border-stone-800 transition-colors duration-300">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4.5xl font-heading font-black text-gray-900 dark:text-stone-100 leading-tight">
            {widget.title || "Curated Scrolls & Chronicles"}
          </h2>
          <p className="text-gray-500 dark:text-stone-400 max-w-lg mx-auto text-sm mt-2">
            {widget.subtitle || (widget.curationMode === 'curated' ? "Chronicles specially selected to match this chronicle" : "Explore all tavern chronicles & guild guidelines")}
          </p>
        </div>

        {/* Action / Sort bar */}
        {sortedPosts.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-8 bg-stone-50/80 dark:bg-stone-900/90 p-3 rounded-2xl border border-stone-200/70 dark:border-stone-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
              <span>Showing {startIndex + 1}–{endIndex} of {sortedPosts.length} Chronicles</span>
              <span className="text-stone-300 dark:text-stone-600">•</span>
              <span className="text-stone-500 dark:text-stone-400 font-mono text-[11px]">9 per page</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShuffle}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 transition-all cursor-pointer shadow-2xs"
              >
                <Shuffle size={13} className={sortMode === 'shuffled' ? 'text-amber-600 dark:text-amber-400' : ''} />
                <span>Shuffle</span>
              </button>

              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center gap-1 text-xs font-bold px-3.5 py-1.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-white transition-all cursor-pointer shadow-2xs"
              >
                <span>All Chronicles in Anvil & Scroll</span>
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

        {widget.curationMode === 'curated' && displayPosts.length === 0 ? (
          <div className="max-w-md mx-auto text-center p-8 bg-amber-50/45 dark:bg-amber-950/20 rounded-2xl border border-amber-100 dark:border-amber-900/40 border-dashed">
            <p className="text-amber-800 dark:text-amber-300 font-bold text-sm mb-1">Curated Featured Blogs</p>
            <p className="text-xs text-gray-500 dark:text-stone-400">No blog posts have been curated for this widget yet. Select articles in the Advanced Features panel!</p>
          </div>
        ) : sortedPosts.length === 0 ? (
          <div className="max-w-md mx-auto text-center p-8 bg-stone-50 dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
            <p className="text-stone-700 dark:text-stone-300 font-bold text-sm mb-1">No Published Chronicles Yet</p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mb-3">Published guild guides and scrolls will appear here.</p>
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs font-bold text-amber-800 dark:text-amber-400 underline cursor-pointer"
            >
              Open Anvil & Scroll
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {paginatedPosts.map((post: any) => (
              <article
                key={post.id}
                onClick={() => onSelectPost(post.id)}
                className="group bg-white dark:bg-stone-900 rounded-3xl border border-stone-200/70 dark:border-stone-800 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col cursor-pointer text-left"
              >
                <div className="relative h-48 overflow-hidden bg-stone-100 dark:bg-stone-800">
                  <img
                    src={post.coverImage || 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800'}
                    alt={post.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 duration-500 transition-all filter brightness-[0.96]"
                  />
                  <div className="absolute top-4 left-4">
                    <span className="bg-white/95 dark:bg-stone-900/95 backdrop-blur-sm text-[10px] font-black tracking-wider uppercase text-amber-800 dark:text-amber-300 px-2.5 py-1 rounded-full shadow-sm border border-stone-200/60 dark:border-stone-700">
                      {post.category || 'Guild Guide'}
                    </span>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[10px] font-mono font-medium text-stone-400 dark:text-stone-500 mb-2">
                      {post.date || 'Lately'} &bull; {post.author || 'Tavern Keeper'}
                    </div>
                    <h3 className="text-base font-bold font-heading text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug group-hover:text-amber-800 dark:group-hover:text-amber-400 transition-colors duration-200 mb-2">
                      {post.title}
                    </h3>
                    <p className="text-stone-550 dark:text-stone-400 text-xs leading-relaxed line-clamp-3 mb-4">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
                    <span className="text-xs font-bold text-amber-850 dark:text-amber-400 flex items-center gap-1 group-hover:translate-x-1 duration-200 transition-transform">
                      <span>Read Scroll</span>
                      <ChevronRight size={12} className="text-amber-600 dark:text-amber-400" />
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPageClamped <= 1}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(page => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`w-8 h-8 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  currentPageClamped === page
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-black'
                    : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPageClamped >= totalPages}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function resolveInitialRouteState() {
  if (typeof window === 'undefined') {
    return { view: 'home', landingSlug: null as string | null, affiliateLandingCode: null as string | null, postId: null as string | null };
  }

  let pathname = window.location.pathname;
  if (pathname.startsWith('/fr/') || pathname === '/fr') {
    pathname = pathname.replace(/^\/fr(\/|$)/, '/') || '/';
  }

  if (
    pathname === '/clear' || pathname === '/cdn' || pathname.startsWith('/clear/') || pathname.startsWith('/cdn/') ||
    pathname.startsWith('/services/login_with_shop') || pathname.startsWith('/customer_authentication')
  ) {
    return { view: '404', landingSlug: null, affiliateLandingCode: null, postId: null };
  }

  const landingMatch = pathname.match(/^\/landing\/([a-zA-Z0-9_-]+)/);
  const launchMatch = pathname.match(/^\/(?:launch|launches)\/([a-zA-Z0-9_-]+)/i);
  const isExclusiveLaunch = pathname === '/exclusive-launch' || pathname === '/capitalism-launch' || pathname === '/launch' || pathname === '/capitalism';
  const joinMatch = pathname.match(/^\/(?:join|affiliate)\/([a-zA-Z0-9_-]+)/i);
  const productMatch = pathname.match(/^\/products?\/(?:([0-9]+)\/)?([a-zA-Z0-9_-]+)/i);
  const collectionMatch = pathname.match(/^\/collections\/([a-zA-Z0-9_-]+)/i);
  const blogPostMatch = pathname.match(/^\/blogs\/(?:[a-zA-Z0-9_-]+\/)?([a-zA-Z0-9_-]+)/i);
  const pageMatch = pathname.match(/^\/pages\/([a-zA-Z0-9_-]+)/i);

  const params = new URLSearchParams(window.location.search);
  const urlLanding = params.get('landing') || (params.get('view') === 'landing' ? params.get('slug') : null);
  const urlView = params.get('view') || params.get('target') || params.get('dest') || params.get('page');
  const urlPostId = params.get('postId');
  const queryJoinCode = params.get('join') || (urlView === 'affiliate-landing' ? params.get('code') : null);

  if (launchMatch) {
    return { view: 'landing', landingSlug: launchMatch[1], affiliateLandingCode: null, postId: null };
  }
  if (isExclusiveLaunch) {
    return { view: 'landing', landingSlug: 'exclusive-launch', affiliateLandingCode: null, postId: null };
  }
  if (joinMatch) {
    return { view: 'affiliate-landing', landingSlug: null, affiliateLandingCode: joinMatch[1].toUpperCase(), postId: null };
  }
  if (queryJoinCode) {
    return { view: 'affiliate-landing', landingSlug: null, affiliateLandingCode: queryJoinCode.toUpperCase(), postId: null };
  }
  if (landingMatch) {
    return { view: 'landing', landingSlug: landingMatch[1], affiliateLandingCode: null, postId: null };
  }
  if (urlLanding) {
    return { view: 'landing', landingSlug: urlLanding, affiliateLandingCode: null, postId: null };
  }
  if (productMatch) {
    return { view: 'catalog', landingSlug: null, affiliateLandingCode: null, postId: null };
  }
  if (collectionMatch) {
    const col = collectionMatch[1].toLowerCase();
    if (col === 'young-artists' || col === 'kids') {
      return { view: 'young-artists', landingSlug: null, affiliateLandingCode: null, postId: null };
    }
    if (col === 'seasonal' || col === 'themed') {
      return { view: 'seasonal', landingSlug: null, affiliateLandingCode: null, postId: null };
    }
    return { view: 'catalog', landingSlug: null, affiliateLandingCode: null, postId: null };
  }
  if (blogPostMatch) {
    const slug = blogPostMatch[1].toLowerCase();
    if (slug === 'anvil-and-scroll' || slug === 'all' || slug === 'blogs') {
      return { view: 'blog', landingSlug: null, affiliateLandingCode: null, postId: null };
    }
    return { view: 'blog-post', landingSlug: null, affiliateLandingCode: null, postId: blogPostMatch[1] };
  }
  if (pageMatch) {
    const handle = pageMatch[1].toLowerCase();
    if (handle === 'contact' || handle === 'contact-us') return { view: 'contact', landingSlug: null, affiliateLandingCode: null, postId: null };
    if (handle === 'faq' || handle === 'codex') return { view: 'faq', landingSlug: null, affiliateLandingCode: null, postId: null };
    if (handle === 'privacy') return { view: 'privacy', landingSlug: null, affiliateLandingCode: null, postId: null };
    if (handle === 'terms') return { view: 'terms', landingSlug: null, affiliateLandingCode: null, postId: null };
    if (handle === 'about' || handle === 'story') return { view: 'story', landingSlug: null, affiliateLandingCode: null, postId: null };
    if (handle === 'wholesale' || handle === 'pitch') return { view: 'pitch', landingSlug: null, affiliateLandingCode: null, postId: null };
    if (handle === 'party-kit' || handle === 'adventure-kit' || handle === 'build-a-kit') return { view: 'party-kit', landingSlug: null, affiliateLandingCode: null, postId: null };
    return { view: handle, landingSlug: null, affiliateLandingCode: null, postId: null };
  }
  if (pathname === '/policies/contact-information' || pathname === '/contact' || pathname === '/contact-us') {
    return { view: 'contact', landingSlug: null, affiliateLandingCode: null, postId: null };
  }
  if (pathname === '/policies/refund-policy' || pathname === '/policies/terms-of-service' || pathname.startsWith('/policies')) {
    if (pathname === '/policies/shipping-policy') {
      return { view: 'shipping-dashboard', landingSlug: null, affiliateLandingCode: null, postId: null };
    }
    return { view: 'terms', landingSlug: null, affiliateLandingCode: null, postId: null };
  }
  if (pathname === '/signup' || pathname === '/register') return { view: 'signup', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/login' || pathname === '/signin') return { view: 'login', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/catalog' || pathname === '/products' || pathname === '/collections') return { view: 'catalog', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/customizer' || pathname === '/design') return { view: 'customizer', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/party-kit' || pathname === '/adventure-kit' || pathname === '/build-a-kit') return { view: 'party-kit', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/affiliate' || pathname === '/promoter' || pathname === '/affiliates') return { view: 'affiliate', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/gallery') return { view: 'gallery', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/faq' || pathname === '/codex') return { view: 'faq', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/story' || pathname === '/about') return { view: 'story', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/privacy' || pathname === '/privacy-policy') return { view: 'privacy', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/terms' || pathname === '/terms-of-service') return { view: 'terms', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/account') return { view: 'account', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/checkout') return { view: 'checkout', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/admin') return { view: 'admin', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/builder' || pathname === '/site-builder' || pathname === '/page-builder') {
    let savedPostId = urlPostId || null;
    try {
      if (!savedPostId) savedPostId = sessionStorage.getItem('fantasy_forge_selected_post_id');
    } catch (_) {}
    return { view: 'builder', landingSlug: null, affiliateLandingCode: null, postId: savedPostId };
  }
  if (
    pathname === '/seasonal' ||
    pathname === '/themed' ||
    pathname.startsWith('/seasonal/') ||
    pathname.startsWith('/themed/')
  ) {
    return { view: 'seasonal', landingSlug: null, affiliateLandingCode: null, postId: null };
  }
  if (pathname === '/secret-vault' || pathname === '/vip-vault' || pathname === '/secret') return { view: 'secret_link', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/pitch' || pathname === '/wholesale') return { view: 'pitch', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/young-artists') return { view: 'young-artists', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/shipping') return { view: 'shipping-dashboard', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (pathname === '/blogs' || pathname === '/blog') return { view: 'blog', landingSlug: null, affiliateLandingCode: null, postId: null };
  if (urlView && urlView !== 'landing' && urlView !== '404') {
    return { view: urlView, landingSlug: null, affiliateLandingCode: null, postId: urlPostId || null };
  }

  // Fallback to sessionStorage if user refreshed while on a view that didn't update pathname or inside an iframe reload
  try {
    const savedView = sessionStorage.getItem('fantasy_forge_active_view');
    const savedPostId = sessionStorage.getItem('fantasy_forge_selected_post_id');
    const savedLandingSlug = sessionStorage.getItem('fantasy_forge_landing_slug');
    const savedAffiliateCode = sessionStorage.getItem('fantasy_forge_affiliate_landing_code');
    if (savedView && savedView !== '404') {
      return {
        view: savedView,
        landingSlug: savedLandingSlug || null,
        affiliateLandingCode: savedAffiliateCode || null,
        postId: savedPostId || null
      };
    }
  } catch (_) {}

  return { view: 'home', landingSlug: null, affiliateLandingCode: null, postId: null };
}

export default function App() {
  const { formatCurrency } = useCurrency();
  const initialRoute = useMemo(() => resolveInitialRouteState(), []);
  const [view, setView] = useState(initialRoute.view);
  const [landingSlug, setLandingSlug] = useState<string | null>(initialRoute.landingSlug);
  const [affiliateLandingCode, setAffiliateLandingCode] = useState<string | null>(initialRoute.affiliateLandingCode);
  const [isAffiliateCodeModalOpen, setIsAffiliateCodeModalOpen] = useState(false);
  const [storedAffiliateCode, setStoredAffiliateCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem('fantasy_forge_affiliate_ref');
    } catch {
      return null;
    }
  });
  const [cart, setCart] = useState<CartItem[]>(() => getLocalCart());
  const [isCartSyncing, setIsCartSyncing] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [wishlistProductId, setWishlistProductId] = useState<number | string | null>(null);
  const [selectedGalleryProductId, setSelectedGalleryProductId] = useState<number | string | null>(null);
  const [selectedGalleryProductColor, setSelectedGalleryProductColor] = useState<string | null>(null);
  const [galleryLightboxIndex, setGalleryLightboxIndex] = useState<number | null>(null);
  const [selectedInstagramItem, setSelectedInstagramItem] = useState<any | null>(null);
  const [homeGalleryLayout, setHomeGalleryLayout] = useState<'grid' | 'carousel'>('grid');
  const homeGalleryScrollRef = useRef<HTMLDivElement>(null);
  const [selectedBlogPostId, setSelectedBlogPostId] = useState<string | null>(initialRoute.postId);
  const [blogCategoryFilter, setBlogCategoryFilter] = useState('All');
  const [blogTagFilter, setBlogTagFilter] = useState<string | null>(null);
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [gelatoSyncError, setGelatoSyncError] = useState<string | null>(null);
  const [printifySyncError, setPrintifySyncError] = useState<string | null>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [selectedWidgetVariants, setSelectedWidgetVariants] = useState<Record<string, any>>({});
  const [selectedWidgetSizes, setSelectedWidgetSizes] = useState<Record<string, string>>({});
  const [selectedWidgetColors, setSelectedWidgetColors] = useState<Record<string, string>>({});

  const { user, loading: authLoading, brandSettings, pageLayouts, profile, addCredits, refreshBranding, isQuotaExceeded, updateNewsletterSubscription, claimNewsletterSubscriptionBonus } = useFirebase();
  const { isDark } = useTheme();

  // Cross-device cart synchronization and auto-merging
  useEffect(() => {
    if (!user?.uid) return;

    let isMounted = true;
    async function syncUserCart() {
      setIsCartSyncing(true);
      try {
        const isSameUserOwner = getLocalCartOwner() === user.uid;
        const cloudCart = await fetchCloudCart(user.uid);
        if (!isMounted) return;

        if (cloudCart && cloudCart.length > 0) {
          setCart(prev => {
            const merged = mergeCarts(prev, cloudCart, isSameUserOwner);
            saveLocalCart(merged, user.uid);
            debounceSyncCartWithCloud(user.uid, merged, 100);
            return merged;
          });
        } else {
          // If customer has items in device cache, sync up to newly created/logged-in cloud account
          setLocalCartOwner(user.uid);
          setCart(prev => {
            if (prev.length > 0) {
              debounceSyncCartWithCloud(user.uid, prev, 100);
            }
            return prev;
          });
        }
      } catch (err) {
        console.warn('[CartSync] Background sync error:', err);
      } finally {
        if (isMounted) setIsCartSyncing(false);
      }
    }

    syncUserCart();

    return () => {
      isMounted = false;
    };
  }, [user?.uid]);

  // Synchronize cart changes immediately to local storage (0ms) and debounce-sync to cloud profile & abandoned-cart tracker
  useEffect(() => {
    debounceSyncCartWithCloud(user?.uid, cart);

    const capturedEmail = (() => {
      if (user?.email) return user.email.trim().toLowerCase();
      try {
        return (localStorage.getItem('fantasy_forge_captured_email') || '').trim().toLowerCase();
      } catch {
        return '';
      }
    })();

    if (!capturedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(capturedEmail)) return;

    const timer = window.setTimeout(() => {
      const cartSubtotal = cart.reduce(
        (sum, item) => sum + (Number(item.quantity) || 1) * (Number(item.selectedVariant?.price) || 24.99),
        0
      );
      fetch('/api/automations/cart-activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: capturedEmail,
          displayName: user?.displayName || profile?.displayName || '',
          items: cart.slice(0, 20),
          subtotal: cartSubtotal,
          source: 'cart',
        }),
      }).catch(() => null);
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [cart, user?.uid, user?.email, user?.displayName, profile?.displayName]);

  // Dynamic Favicon synchronization across browser tabs and devices
  useFavicon(brandSettings?.faviconUrl);
  const isAdmin = Boolean(
    user && (
      user.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.role === 'owner' ||
      profile?.isAdmin === true ||
      profile?.isSuperAdmin === true
    )
  );
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [quotaNoticeDismissed, setQuotaNoticeDismissed] = useState(false);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [agentSessionInfo, setAgentSessionInfo] = useState<any | null>(null);

  // Visitor & Returning User Session State
  const [returningSession, setReturningSession] = useState<any>(null);

  // Secret Links & Exclusive Options System ("not just on one page")
  const [allSecretLinks, setAllSecretLinks] = useState<SecretLink[]>([]);
  const [unlockedSecretTokens, setUnlockedSecretTokens] = useState<string[]>(getUnlockedSessionTokens);
  const [isSecretRuneGateOpen, setIsSecretRuneGateOpen] = useState(false);
  const [secretTargetProductId, setSecretTargetProductId] = useState<number | string | null>(null);
  const [activeSecretLink, setActiveSecretLink] = useState<SecretLink | null>(null);

  // Launch Page & Early Access System
  const [earlyAccessUnlockedPages, setEarlyAccessUnlockedPages] = useState<Set<string>>(() => new Set());
  const [toastNotification, setToastNotification] = useState<string | null>(null);

  useEffect(() => {
    if (toastNotification) {
      const timer = setTimeout(() => setToastNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toastNotification]);

  useEffect(() => {
    const handleEarlyAccessUnlocked = (e: any) => {
      if (e.detail?.pageId) {
        setEarlyAccessUnlockedPages(prev => new Set(prev).add(e.detail.pageId));
      }
    };
    window.addEventListener('fantasy_forge_early_access_unlocked', handleEarlyAccessUnlocked);
    return () => window.removeEventListener('fantasy_forge_early_access_unlocked', handleEarlyAccessUnlocked);
  }, []);

  // Google Customer Reviews & Business Profile System
  const [googleReviews, setGoogleReviews] = useState<GoogleReview[]>(INITIAL_SEED_GOOGLE_REVIEWS);
  const [googleReviewsSettings, setGoogleReviewsSettings] = useState<GoogleReviewsSettings>(DEFAULT_GOOGLE_REVIEWS_SETTINGS);
  const [isGoogleReviewsModalOpen, setIsGoogleReviewsModalOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<any>(undefined);

  useEffect(() => {
    let isMounted = true;
    getGoogleReviews().then(res => {
      if (isMounted && res && res.length > 0) setGoogleReviews(res);
    }).catch(err => console.warn("Google reviews fetch error:", err));

    getGoogleReviewsSettings().then(setts => {
      if (isMounted && setts) setGoogleReviewsSettings(setts);
    }).catch(err => console.warn("Google reviews settings fetch error:", err));

    return () => { isMounted = false; };
  }, []);

  const handleOpenAdminReviews = () => {
    setAdminInitialTab('reviews');
    setView('admin');
  };

  useEffect(() => {
    const unsub = subscribeSecretLinks((links) => {
      setAllSecretLinks(links);
    });
    return () => unsub();
  }, []);

  const unlockedSecretLinks = useMemo(() => {
    const lowerTokens = unlockedSecretTokens.map(t => t.toLowerCase());
    return allSecretLinks.filter(l => {
      if (!l || l.isActive === false) return false;
      if (l.expiresAt && new Date(l.expiresAt).getTime() <= Date.now()) return false;
      if (l.maxUses && typeof l.useCount === 'number' && l.useCount >= l.maxUses) return false;
      const tok = (l.token || '').trim().toLowerCase();
      const pass = (l.passcode || '').trim().toLowerCase();
      const id = (l.id || '').trim().toLowerCase();
      return (
        (tok && lowerTokens.includes(tok)) || 
        (pass && lowerTokens.includes(pass)) ||
        (id && lowerTokens.includes(id))
      );
    });
  }, [allSecretLinks, unlockedSecretTokens]);

  const handleUnlockSecretLink = (link: SecretLink) => {
    if (link.token) saveUnlockedSessionToken(link.token);
    if (link.passcode) saveUnlockedSessionToken(link.passcode);
    if (link.id) saveUnlockedSessionToken(link.id);
    setUnlockedSecretTokens(getUnlockedSessionTokens());
    recordSecretLinkUsage(link.id);
    setActiveSecretLink(link);

    // Route to destination: dedicated Secret Link page (similar to Seasonal page)
    if (link.targetType === 'special_page' && link.targetPageId) {
      setView(link.targetPageId);
    } else {
      setView('secret_link');
    }
  };

  const handleLockSecretLink = (tokenOrLink: string | SecretLink) => {
    if (typeof tokenOrLink === 'string') {
      const match = allSecretLinks.find(l => 
        (l.token && l.token.toLowerCase() === tokenOrLink.toLowerCase()) ||
        (l.passcode && l.passcode.toLowerCase() === tokenOrLink.toLowerCase()) ||
        l.id === tokenOrLink
      );
      if (match) {
        removeUnlockedSessionTokensForLink(match);
      }
      removeUnlockedSessionToken(tokenOrLink);
    } else if (tokenOrLink) {
      removeUnlockedSessionTokensForLink(tokenOrLink);
    }
    setUnlockedSecretTokens(getUnlockedSessionTokens());
    setActiveSecretLink(null);
    if (view === 'secret_link' || view === 'secret-link' || view === 'secret' || view === 'secret-vault' || view === 'vip-vault') {
      setView('catalog');
    }
  };

  // Customer Tag Rules & Discount
  const [tagRules, setTagRules] = useState<CustomerTagRule[]>([]);
  useEffect(() => {
    loadCustomerTagRules().then(setTagRules);
  }, []);

  const activeCustomerTagDiscount = getCustomerTagDiscount(profile?.tags, tagRules);

  useEffect(() => {
    // Initialize Google Ads Conversion Tags & Tag Manager
    loadGoogleAdsConfig().then(cfg => {
      injectGoogleAdsScript(cfg);
    });
    const sess = getVisitorSession();
    setReturningSession(sess);
  }, []);

  useEffect(() => {
    // Track Page View Telemetry
    trackPageView(view, user?.uid);
  }, [view, user?.uid]);

  const refreshSubmissions = () => setRefreshSeed(prev => prev + 1);
  
  // Guard the admin view (wait for Firebase auth loading to complete so refresh on /admin doesn't redirect to home)
  useEffect(() => {
    if (view === 'admin' && !authLoading && !isAdmin) {
      setView('home');
    }
  }, [view, isAdmin, authLoading]);

  // Persist active view state in sessionStorage so refreshes always stay on the current screen
  useEffect(() => {
    try {
      sessionStorage.setItem('fantasy_forge_active_view', view);
      if (selectedBlogPostId) {
        sessionStorage.setItem('fantasy_forge_selected_post_id', String(selectedBlogPostId));
      } else {
        sessionStorage.removeItem('fantasy_forge_selected_post_id');
      }
      if (landingSlug) {
        sessionStorage.setItem('fantasy_forge_landing_slug', landingSlug);
      } else {
        sessionStorage.removeItem('fantasy_forge_landing_slug');
      }
      if (affiliateLandingCode) {
        sessionStorage.setItem('fantasy_forge_affiliate_landing_code', affiliateLandingCode);
      } else {
        sessionStorage.removeItem('fantasy_forge_affiliate_landing_code');
      }
    } catch (_) {}
  }, [view, selectedBlogPostId, landingSlug, affiliateLandingCode]);

  // Scroll to top on view changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [view]);

  // JSON-LD Schema for FAQPage Structured Data to boost SEO visibility in search crawlers & AI
  useEffect(() => {
    // 1. Core Guild FAQs sourced from authoritative GuildFaqCodex
    const defaultFaqs = GUILD_FAQS.map(faq => ({
      question: faq.question,
      answer: faq.answer
    }));

    // 2. Extract dynamic FAQs from custom page builder layouts if available
    const customFaqs: { question: string; answer: string }[] = [];
    if (pageLayouts && typeof pageLayouts === 'object') {
      Object.values(pageLayouts).forEach((layout: any) => {
        if (Array.isArray(layout?.sections)) {
          layout.sections.forEach((sec: any) => {
            if (sec.type === 'faq' && Array.isArray(sec.faqs)) {
              sec.faqs.forEach((f: any) => {
                if (f.question && f.answer) {
                  customFaqs.push({ question: f.question, answer: f.answer });
                }
              });
            }
          });
        }
      });
    }

    const allFaqs = [...defaultFaqs, ...customFaqs];

    const faqJsonLd = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": allFaqs.map(faq => ({
        "@type": "Question",
        "name": faq.question,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": faq.answer
        }
      }))
    };

    let scriptEl = document.getElementById('crawler-faq-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'crawler-faq-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(faqJsonLd, null, 2);

    return () => {
      if (scriptEl) scriptEl.remove();
    };
  }, [pageLayouts]);

  // Inject structured JSON-LD for Homepage Products / Artifacts for Google Search Console & AI Crawlers
  useEffect(() => {
    if (view !== 'home' && view !== '') return;

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforge.pro';
    const itemsForSchema = (liveProducts.length > 0 ? liveProducts.slice(0, 12) : []).map(p => buildProductJsonLd(p, origin)).filter(Boolean);

    if (itemsForSchema.length === 0) return;

    const schemaData = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": "Featured Tabletop Apparel & Armor - Fantasy Forge Creations",
      "numberOfItems": itemsForSchema.length,
      "itemListElement": itemsForSchema.map((item, idx) => ({
        "@type": "ListItem",
        "position": idx + 1,
        "item": item
      }))
    };

    let scriptEl = document.getElementById('crawler-products-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'crawler-products-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(schemaData, null, 2);

    return () => {
      if (scriptEl) scriptEl.remove();
    };
  }, [view, liveProducts]);

  // Load submissions from Firestore
  useEffect(() => {
    async function loadSubmissions() {
      try {
        const querySnapshot = await getDocs(query(collection(db, 'submissions'), limit(30)));
        const list = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setSubmissions(list);
        try { localStorage.setItem('forge_cached_submissions', JSON.stringify(list)); } catch (_) {}
      } catch (err) {
        if (!isQuotaExceededError(err)) {
          console.error("Failed to load submissions from Firestore:", err);
        } else {
          console.warn("Firestore quota reached when loading submissions, using cache.");
        }
        try {
          const cached = localStorage.getItem('forge_cached_submissions');
          if (cached) {
            setSubmissions(JSON.parse(cached));
          }
        } catch (_) {}
      }
    }
    loadSubmissions();
  }, [refreshSeed]);

  // Load blog posts from Firestore and unified vault
  useEffect(() => {
    async function fetchPosts() {
      try {
        const postsSnap = await getDocs(query(collection(db, 'posts'), limit(30))).catch(() => null);
        const blogPostsSnap = await getDocs(query(collection(db, 'blog_posts'), limit(30))).catch(() => null);
        const map = new Map<string, any>();
        if (postsSnap) {
          postsSnap.forEach(doc => {
            map.set(doc.id, { id: doc.id, ...doc.data() });
          });
        }
        if (blogPostsSnap) {
          blogPostsSnap.forEach(doc => {
            if (!map.has(doc.id)) {
              map.set(doc.id, { id: doc.id, ...doc.data() });
            }
          });
        }
        let fetched = Array.from(map.values());
        const { allPosts } = await loadAllUnifiedPosts(fetched);
        const synced = await syncDueScheduledPosts(allPosts, true);
        
        synced.sort((a, b) => {
          const dateA = new Date(a.date || a.createdAt || '').getTime();
          const dateB = new Date(b.date || b.createdAt || '').getTime();
          return dateB - dateA;
        });
        setPosts(synced);
      } catch (e) {
        console.warn("Failed to load/fetch posts in App:", e);
      }
    }
    fetchPosts();
  }, [view, refreshSeed]);

  // Check if a signed-in user has already subscribed or already stated that they didn't want the newsletter based on their profile
  const isUserNewsletterDecisionRecorded = Boolean(
    user && profile && (
      profile.emailOptIn === true ||
      profile.marketingConsent === 'opted_in' ||
      profile.marketingConsent === 'all' ||
      Boolean(profile.newsletterSubscribedAt) ||
      profile.newsletterBonusGranted === true ||
      profile.newsletterBonusClaimed === true ||
      Boolean(profile.newsletterUnsubscribedAt) ||
      profile.marketingConsent === 'none' ||
      profile.marketingConsent === 'opted_out' ||
      profile.emailOptIn === false ||
      profile.declinedNewsletter === true ||
      profile.newsletterOptOut === true ||
      profile.hasStatedNoNewsletter === true ||
      profile.acceptedMarketingTerms === false
    )
  );

  // Legacy cream Marketing Promo Popup removed so only the themed RPG EmailCaptureSystem modal appears.

  const refreshProducts = async () => {
    try {
      const res = await fetch('/api/products', {
        headers: { 'Accept': 'application/json', 'Cache-Control': 'no-cache' },
        cache: 'no-store'
      });
      if (res.ok) {
        const type = res.headers.get('content-type');
        if (type && type.includes('application/json')) {
          const data = await res.json();
          setGelatoSyncError(data?.gelatoError || null);
          setPrintifySyncError(data?.printifyError || null);
          if (data && data.result && Array.isArray(data.result) && data.result.length > 0) {
            const baseProducts = data.result;
            setLiveProducts(baseProducts);

            // Non-blocking background fetch of actual Printful product variants & prices to enrich context
            baseProducts.forEach((p: Product) => {
              fetch(`/api/products/${p.id}`, {
                headers: { 'Accept': 'application/json' }
              })
              .then(res => {
                if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
                  return res.json();
                }
                throw new Error("Invalid response");
              })
              .then(detailData => {
                if (detailData.result && detailData.result.sync_variants) {
                  const variants = detailData.result.sync_variants.map((v: any) => ({
                    id: v.id,
                    name: v.name,
                    size: v.size,
                    color: v.color,
                    color_code: v.color_code,
                    price: v.retail_price,
                    image_url: v.thumbnail_url,
                    files: v.files
                  }));
                  setLiveProducts(prev => prev.map(oldP => oldP.id === p.id ? { ...oldP, variants } : oldP));
                }
              })
              .catch(err => {
                console.warn(`Could not load variants in App for product ${p.id}:`, err);
              });
            });
          }
        }
      }
    } catch (err) {
      console.error("Failed to load live Printful products for Hero and Gallery:", err);
    }
  };

  // Synchronize view and blog post selection with URL query params
  useEffect(() => {
    const handleUrlParams = () => {
      let pathname = window.location.pathname;

      // Handle French Locale (/fr/) - Strip /fr/ prefix for clean canonical redirect
      if (pathname.startsWith('/fr/') || pathname === '/fr') {
        pathname = pathname.replace(/^\/fr(\/|$)/, '/') || '/';
        try {
          window.history.replaceState({}, '', `${pathname}${window.location.search}`);
        } catch (_) {}
      }

      const resolved = resolveInitialRouteState();
      setView(resolved.view);
      if (resolved.landingSlug) setLandingSlug(resolved.landingSlug);
      if (resolved.affiliateLandingCode) {
        setAffiliateLandingCode(resolved.affiliateLandingCode);
        setStoredAffiliateCode(resolved.affiliateLandingCode);
        try { localStorage.setItem('fantasy_forge_affiliate_ref', resolved.affiliateLandingCode); } catch (_) {}
      }
      if (resolved.postId) setSelectedBlogPostId(resolved.postId);

      const params = new URLSearchParams(window.location.search);
      const urlView = params.get('view') || params.get('target') || params.get('dest') || params.get('page');

      // Check for affiliate ref parameters (?ref=CODE or ?aff=CODE)
      const refCandidate = (params.get('ref') || params.get('aff') || '').trim().toUpperCase();
      if (refCandidate) {
        setStoredAffiliateCode(refCandidate);
        try { localStorage.setItem('fantasy_forge_affiliate_ref', refCandidate); } catch (_) {}
      }

      // Check for Secret Links & Exclusive Options Parameter in URL
      const secretCandidate = params.get('secret') || params.get('invite') || params.get('exclusive') || params.get('passcode') || params.get('token') || params.get('key');
      if (secretCandidate) {
        const cleanToken = cleanSecretCandidate(secretCandidate);
        const rawToken = secretCandidate.trim().toLowerCase();
        if (cleanToken) saveUnlockedSessionToken(cleanToken);
        if (rawToken && rawToken !== cleanToken) saveUnlockedSessionToken(rawToken);
        setUnlockedSecretTokens(getUnlockedSessionTokens());
        
        // Immediate check from local storage / cache
        const localList = getLocalSecretLinks();
        const localMatch = localList.find(l => {
          if (!l) return false;
          const tok = (l.token || '').trim().toLowerCase();
          const pass = (l.passcode || '').trim().toLowerCase();
          const id = (l.id || '').trim().toLowerCase();
          return tok === cleanToken || pass === cleanToken || id === cleanToken || tok === rawToken || pass === rawToken;
        });
        if (localMatch && localMatch.isActive !== false) {
          recordSecretLinkUsage(localMatch.id);
          setActiveSecretLink(localMatch);
          if (localMatch.targetType === 'special_page' && localMatch.targetPageId && !urlView) {
            setView(localMatch.targetPageId);
          } else if (!urlView || urlView === 'secret_link') {
            setView('secret_link');
          }
        }

        // Also query Firestore for remote secret links and sync
        getDocs(collection(db, 'secret_links')).then(snap => {
          if (snap.empty) return;
          const remoteList = snap.docs.map(d => ({ id: d.id, ...d.data() } as SecretLink));
          const match = remoteList.find(l => {
            if (!l) return false;
            const tok = (l.token || '').trim().toLowerCase();
            const pass = (l.passcode || '').trim().toLowerCase();
            const id = (l.id || '').trim().toLowerCase();
            return tok === cleanToken || pass === cleanToken || id === cleanToken || tok === rawToken || pass === rawToken;
          });
          if (match && match.isActive !== false) {
            recordSecretLinkUsage(match.id);
            setActiveSecretLink(match);
            if (match.targetType === 'special_page' && match.targetPageId && !urlView) {
              setView(match.targetPageId);
            } else if (!urlView || urlView === 'secret_link') {
              setView('secret_link');
            }
          }
        }).catch(() => {});
      }

      // Check for Agentic Commerce Session Rehydration
      const agentSessionId = params.get('agent_session');
      if (agentSessionId) {
        fetch(`/api/agent/session/${agentSessionId}`)
          .then(res => res.ok ? res.json() : null)
          .then(sessionData => {
            if (sessionData && Array.isArray(sessionData.items) && sessionData.items.length > 0) {
              setCart(sessionData.items);
              setAgentSessionInfo(sessionData);
              setView('checkout');
            }
          })
          .catch(err => console.error("Error loading agent session:", err));
      }

      // Check for Direct Single-Product 1-Click Checkout
      const directCheckout = params.get('direct_checkout') || params.get('direct');
      const sku = params.get('sku') || params.get('productId');
      if (directCheckout && sku) {
        const qty = Math.max(1, parseInt(params.get('qty') || '1', 10));
        const variantId = params.get('variant') || params.get('variantId');
        fetch(`/api/agent/products/${sku}`)
          .then(res => res.ok ? res.json() : null)
          .then(prod => {
            if (prod) {
              let variant = prod.variants?.[0];
              if (variantId) {
                const match = prod.variants?.find((v: any) => String(v.id) === String(variantId));
                if (match) variant = match;
              }
              const cartItem: CartItem = {
                id: prod.id,
                name: prod.name,
                price: variant?.price || prod.price,
                quantity: qty,
                thumbnail_url: prod.thumbnail_url,
                selectedVariant: variant ? {
                  id: variant.id,
                  name: variant.name,
                  size: variant.size,
                  color: variant.color,
                  price: variant.price,
                  image_url: variant.image_url
                } : undefined
              };
              setCart([cartItem]);
              setView('checkout');
            }
          })
          .catch(err => console.error("Error loading direct checkout product:", err));
      }
    };

    // Run on mount
    handleUrlParams();
    refreshProducts();
    captureAffiliateRefFromUrl();
  }, []);

  // Keep URL address bar in perfect sync with active view state
  useEffect(() => {
    try {
      if (view === 'affiliate-landing' && affiliateLandingCode) {
        const targetPath = `/join/${affiliateLandingCode}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ view: 'affiliate-landing', code: affiliateLandingCode }, '', targetPath);
        }
        return;
      }

      if (view === 'landing' && landingSlug) {
        const targetPath = (landingSlug === 'exclusive-launch' || landingSlug === 'capitalism-launch') ? '/exclusive-launch' : `/landing/${landingSlug}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ view: 'landing', landingSlug }, '', targetPath);
        }
        return;
      }

      if (view === 'signup' || view === 'register') {
        const targetPath = '/signup';
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ view: 'signup' }, '', targetPath);
        }
        return;
      }

      if (view === 'login' || view === 'signin') {
        const targetPath = '/login';
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ view: 'login' }, '', targetPath);
        }
        return;
      }

      const currentPath = window.location.pathname;
      const isThemedItemSubpath =
        currentPath.startsWith('/collections/seasonal/') ||
        currentPath.startsWith('/collections/themed/') ||
        currentPath.startsWith('/seasonal/') ||
        currentPath.startsWith('/themed/');
      const seasonalCanonicalPath = isThemedItemSubpath
        ? currentPath.replace(/^\/(?:collections\/)?(?:seasonal|themed)\//i, '/collections/seasonal/')
        : '/collections/seasonal';

      const cleanViewPathMap: Record<string, string> = {
        'home': '/',
        'catalog': (currentPath.startsWith('/products/') || (currentPath.startsWith('/collections/') && currentPath !== '/collections/seasonal' && !currentPath.startsWith('/collections/seasonal/') && currentPath !== '/collections/themed' && !currentPath.startsWith('/collections/themed/') && currentPath !== '/collections/young-artists') || currentPath === '/catalog') ? currentPath : '/catalog',
        'customizer': '/customizer',
        'design': '/customizer',
        'party-kit': '/party-kit',
        'adventure-kit': '/party-kit',
        'build-a-kit': '/party-kit',
        'faq': '/pages/faq',
        'codex': '/pages/faq',
        'faq-codex': '/pages/faq',
        'help': '/pages/faq',
        'contact': '/pages/contact',
        'contact-us': '/pages/contact',
        'gallery': '/gallery',
        'seasonal': seasonalCanonicalPath,
        'themed': seasonalCanonicalPath,
        'themed_showcase': seasonalCanonicalPath,
        'halloween': seasonalCanonicalPath,
        'christmas': seasonalCanonicalPath,
        'thanksgiving': seasonalCanonicalPath,
        'blog': currentPath === '/blogs' ? '/blogs' : '/blogs/anvil-and-scroll',
        'anvil-and-scroll': '/blogs/anvil-and-scroll',
        'story': '/pages/story',
        'privacy': '/pages/privacy',
        'terms': '/pages/terms',
        'pitch': '/pages/wholesale',
        'artisan-pitch': '/pages/wholesale',
        'artisan': '/pages/wholesale',
        'affiliate': '/affiliate',
        'affiliates': '/affiliate',
        'shipping-dashboard': '/shipping',
        'shipping': '/shipping',
        'shipping_dashboard': '/shipping',
        'account': '/account',
        'checkout': '/checkout',
        'admin': '/admin',
        'builder': '/builder',
        'site-builder': '/builder',
        'page-builder': '/builder',
        'secret_link': '/secret-vault',
        'secret-link': '/secret-vault',
        'secret': '/secret-vault',
        'secret-vault': '/secret-vault',
        'vip-vault': '/secret-vault',
        'young-artists': '/young-artists'
      };

      let targetCleanPath = cleanViewPathMap[view] || `/pages/${view}`;
      if (view === 'blog-post' && selectedBlogPostId) {
        const cleanSlug = String(selectedBlogPostId).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        targetCleanPath = `/blogs/anvil-and-scroll/${cleanSlug}`;
      }

      const newParams = new URLSearchParams(window.location.search);
      const isProductDetailPath = currentPath.startsWith('/products/') || currentPath.startsWith('/product/');
      // Never pollute canonical URLs with crumb, filter, tracking, or legacy navigation query parameters
      // Preserve ?variant= on product detail URLs so Google Merchant Center variant deep links remain intact
      const nonCanonicalParams = [
        'crumb', 'view', 'tab', 'landing', 'slug', 'postId', 'target', 'dest',
        ...(isProductDetailPath ? [] : ['variant']),
        'page', 'currency', 'filter', 'sort', 'sort_by', 'category', 'tag',
        '_pos', '_sid', '_ss', 'section_id', 'preview_theme_id', 'shpxid', 'pr_prod_strat',
        'fbclid', 'gclid', 'ttclid', 'msclkid', 'mc_cid', 'mc_eid', 'srsltid', '_ga', '_gl'
      ];
      nonCanonicalParams.forEach(param => newParams.delete(param));
      Array.from(newParams.keys()).forEach(key => {
        if (key.toLowerCase().startsWith('utm_')) {
          newParams.delete(key);
        }
      });

      const newSearch = newParams.toString();
      const newUrl = `${targetCleanPath}${newSearch ? '?' + newSearch : ''}`;
      if (`${currentPath}${window.location.search}` !== newUrl) {
        if (currentPath === targetCleanPath) {
          window.history.replaceState({ view, postId: selectedBlogPostId || '' }, '', newUrl);
        } else {
          window.history.pushState({ view, postId: selectedBlogPostId || '' }, '', newUrl);
        }
      }
    } catch (_) {}
  }, [view, selectedBlogPostId, landingSlug, affiliateLandingCode]);

  // Support standard browser back and forward button navigation
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (e.state && e.state.view) {
        setView(e.state.view);
        if (e.state.postId) setSelectedBlogPostId(e.state.postId);
        if (e.state.landingSlug) setLandingSlug(e.state.landingSlug);
        if (e.state.code) setAffiliateLandingCode(e.state.code);
        return;
      }
      const resolved = resolveInitialRouteState();
      setView(resolved.view);
      setLandingSlug(resolved.landingSlug);
      if (resolved.affiliateLandingCode) {
        setAffiliateLandingCode(resolved.affiliateLandingCode);
        setStoredAffiliateCode(resolved.affiliateLandingCode);
      }
      setSelectedBlogPostId(resolved.postId);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Active Landing Page Resolution & Distraction-Free state
  const allStorePages = useMemo(() => {
    let pages = DEFAULT_PAGES;
    if (pageLayouts && Array.isArray(pageLayouts) && pageLayouts.length > 0) {
      const merged = [...pageLayouts];
      DEFAULT_PAGES.forEach(dp => {
        if (!merged.some(p => p.id === dp.id)) {
          merged.push(dp);
        }
      });
      pages = merged;
    }

    return pages.map(page => {
      if (page.id === 'home' && Array.isArray(page.sections)) {
        const updatedSections = page.sections.map((sec: any) => {
          if (sec.type === 'hero') {
            const repairedHero = { ...sec };
            if (!repairedHero.title || repairedHero.title === 'Fantasy Forge Creations' || repairedHero.title === 'Legends Forged, Custom Crafted.' || repairedHero.title === "YOU DIDN'T OUTGROW THE HOBBY. YOU OUTGREW THE MERCH.") {
              repairedHero.title = "You didn't outgrow the hobby. You outgrew the merch.";
            }
            if (!repairedHero.subtitle || repairedHero.subtitle.startsWith('Equip your party with high-grade')) {
              repairedHero.subtitle = "Original fantasy art on tees and hoodies, in your choice of fit, with youth sizes for the next generation of players. Designed by a DM who wears and washes every piece.";
            }
            if (!repairedHero.buttonText || repairedHero.buttonText === 'Explore the Armory' || repairedHero.buttonText === 'SHOP PARTY PACKS →') {
              repairedHero.buttonText = "Shop Party Packs";
              repairedHero.buttonLink = "party-kit";
            }
            if (!repairedHero.layoutStyle) {
              repairedHero.layoutStyle = 'carousel-fullbleed';
            }
            return repairedHero;
          }
          if (sec.type === 'bento' && (!sec.title || sec.title.includes('Why Adventurers Choose') || sec.title === 'WHY GUILDS CHOOSE THE FORGE')) {
            return {
              ...sec,
              title: "Why Guilds Choose the Forge",
              subtitle: "Crafting premium custom-printed gears directly using masterwork blacksmith forging.",
              columns: [
                { title: "Dungeon Durable", subtitle: "Using high-grade thick textiles designed to withstand wild monster crawls.", icon: "🛡️", bg: "#D97706" },
                { title: "Party Sizing", subtitle: "Easily register and select sizes for full adventurer parties from newborn halflings to giants.", icon: "🧙‍♂️", bg: "#DC2626" },
                { title: "Fast Teleport Delivery", subtitle: "Ethically custom printed, packed, and delivered worldwide in record time.", icon: "⚡", bg: "#059669" }
              ]
            };
          }
          return sec;
        });
        return { ...page, sections: updatedSections };
      }
      return page;
    });
  }, [pageLayouts]);

  const [launchClockMs, setLaunchClockMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setLaunchClockMs(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const currentLandingPage = allStorePages.find((p: any) => 
    (p.isLandingPage || p.isLaunchPage || p.slug) && (
      (landingSlug && (p.slug === landingSlug || p.id === landingSlug)) ||
      p.slug === view ||
      p.id === view
    )
  );

  const isCurrentLandingExpired = Boolean(currentLandingPage && isLaunchPageExpired(currentLandingPage, launchClockMs));
  const isLandingDistractionFree = view === 'landing' && Boolean(currentLandingPage?.hideNavbar) && !isCurrentLandingExpired;
  const isLandingHideFooter = view === 'landing' && Boolean(currentLandingPage?.hideFooter) && !isCurrentLandingExpired;

  // Synchronize dynamic Landing Page SEO metadata
  useEffect(() => {
    if (view === 'landing' && currentLandingPage) {
      const bName = brandSettings?.companyName || 'Fantasy Forge Creations';
      document.title = currentLandingPage.metaTitle || `${currentLandingPage.name} | ${bName}`;
      if (currentLandingPage.metaDescription) {
        const metaDescEl = document.querySelector('meta[name="description"]');
        if (metaDescEl) {
          metaDescEl.setAttribute('content', currentLandingPage.metaDescription);
        }
      }
    }
  }, [view, currentLandingPage, brandSettings?.companyName]);

  // Find products that are synchronized and have valid thumbnail URLs or catalog designations
  const syncProductsWithImages = liveProducts.filter(p => p.thumbnail_url || p.name);

  // 1. Authentic Hero Forge Banner & Lifestyle Mockup Image
  const heroProduct = syncProductsWithImages[0];
  const defaultHeroImage = brandSettings?.heroBannerUrl || "https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?q=80&w=1200&auto=format&fit=crop";
  const hideFillerImages = Boolean(brandSettings?.hideFillerImages);
  const removedFillerUrls: string[] = brandSettings?.removedFillerUrls || [];
  
  const heroImage = heroProduct 
    ? getRealisticLifestyleImage(heroProduct.name, getEffectiveProductThumbnail(heroProduct.id, heroProduct.thumbnail_url) || (hideFillerImages || removedFillerUrls.includes(defaultHeroImage) ? "" : defaultHeroImage)) 
    : ((hideFillerImages || removedFillerUrls.includes(defaultHeroImage)) ? "" : defaultHeroImage);
  const heroProductName = heroProduct ? heroProduct.name : undefined;

  // 2. Smile Gallery Images (featuring kids and adults in authentic lifestyle conditions)
  const fallbackGallery = [
    { url: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=800&auto=format&fit=crop", name: "Sorcerer's Crest Tee" },
    { url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800&auto=format&fit=crop", name: "Hero-in-Training Bodysuit" },
    { url: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=800&auto=format&fit=crop", name: "Dragon's Ember Hoodie" },
    { url: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800&auto=format&fit=crop", name: "Bag of Holding Tote" }
  ].filter(item => !hideFillerImages && !removedFillerUrls.includes(item.url));

  // Map synced products (excluding the hero product if we have multiple) to their beautiful custom photo representations
  const syncGalleryItems = syncProductsWithImages.map(p => ({
    url: getRealisticLifestyleImage(p.name, p.thumbnail_url || ""),
    name: p.name
  })).filter(item => item.url && (!hideFillerImages && !removedFillerUrls.includes(item.url)));

  // Combine sync products images with backgrounds, ensuring unique product representation
  const rawBaseGallery: { url: string; name: string }[] = [];
  const seenNames = new Set<string>();

  // Add mapped synced items first (if filler is not hidden)
  if (!hideFillerImages) {
    syncGalleryItems.forEach(item => {
      if (!removedFillerUrls.includes(item.url) && rawBaseGallery.length < 8 && !seenNames.has(item.name)) {
        rawBaseGallery.push(item);
        seenNames.add(item.name);
      }
    });

    // Supplement with fallback high-fidelity pictures
    fallbackGallery.forEach(fb => {
      if (!removedFillerUrls.includes(fb.url) && rawBaseGallery.length < 8 && !seenNames.has(fb.name)) {
        rawBaseGallery.push(fb);
        seenNames.add(fb.name);
      }
    });
  }

  // Get approved submissions from Firestore
  const approvedSubmissions = submissions
    .filter(s => s.status === 'approved')
    .map(s => ({
      id: s.id,
      userId: s.userId,
      url: s.imageUrl,
      name: s.productName,
      caption: s.caption,
      altText: s.altText || s.caption || s.productName,
      userDisplayName: s.userDisplayName || 'Guest Smiler',
      userPhotoURL: s.userPhotoURL,
      isUserSubmission: true as const,
      featured: s.featured || false
    }))
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

  // Build final list: prepending all approved user submissions!
  const defaultHeroes = [
    { name: "Sir Gareth of York", quote: "Keeps me warm during late night D&D campaign sessions!", finish: "Metallic Gold Foil Screenprint", base: "350GSM Arcane Heavy Fleece" },
    { name: "Lyra Moonwhisper", quote: "The gold foil arcane runes shine brilliantly in the sunlight.", finish: "Luminescent Arcane Foil", base: "Arcane Warm-Up Fleece" },
    { name: "Thorin Ironshield", quote: "Wore it to Renaissance Faire and got so many compliments!", finish: "Ultra-HD High-Density Ink", base: "100% Ringspun Cotton Armor Tee" },
    { name: "Aria Silverleaf", quote: "Carries all my spellbooks, 10 dice sets, and DM screen.", finish: "Heavy-Pigment Canvas Print", base: "Heavy Expedition Canvas Tote" },
    { name: "Kaelen Dawnseeker", quote: "The soft fleece and crisp print make it my favorite battle gear.", finish: "Artisan Guild Armor Print", base: "Dragon Hoard Hooded Armor" },
    { name: "Rowan Ashwood", quote: "Exquisite stitching and vibrant fantasy crest print.", finish: "Metallic Gold Foil Screenprint", base: "Sorcerer's Crest Armor" }
  ];

  const galleryItems = [
    ...approvedSubmissions.map(s => ({
      ...s,
      verified: true
    })),
    ...rawBaseGallery.map((g, gIdx) => {
      const hero = defaultHeroes[gIdx % defaultHeroes.length];
      return {
        url: g.url,
        name: g.name,
        caption: hero.quote,
        userDisplayName: hero.name,
        userPhotoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${g.name}-${gIdx}`,
        isUserSubmission: false as const,
        featured: gIdx === 0,
        printFinish: hero.finish,
        baseProduct: hero.base,
        verified: true
      };
    })
  ];

  const handleOpenGalleryProduct = (item: any) => {
    const itemName = item?.name || '';
    const liveProd = liveProducts.find(lp => (lp.name || '').toLowerCase() === itemName.toLowerCase() || (lp.name || '').toLowerCase().includes(itemName.toLowerCase()));
    const productId = liveProd ? liveProd.id : (findProductIdByName(itemName) || (liveProducts[0]?.id || 1));
    
    if (productId) {
      setSelectedGalleryProductId(productId);
      let inferredColor = "";
      const nameLower = itemName.toLowerCase();
      if (nameLower.includes("sage")) inferredColor = "Sage White";
      else if (nameLower.includes("coral")) inferredColor = "Sunset Coral";
      else if (nameLower.includes("blue")) inferredColor = "Soft Blue";
      else if (nameLower.includes("cream")) inferredColor = "Eco Cream";
      else if (nameLower.includes("navy")) inferredColor = "Navy Blue";
      else if (nameLower.includes("buffalo") || nameLower.includes("black") || nameLower.includes("dragon")) inferredColor = "Black";
      else if (nameLower.includes("gold") || nameLower.includes("yellow")) inferredColor = "Gold";
      
      if (!inferredColor && liveProd && liveProd.variants) {
        const matchedVarByColor = liveProd.variants.find(v => 
          v.color && nameLower.includes((v.color || '').toLowerCase())
        );
        if (matchedVarByColor && matchedVarByColor.color) {
          inferredColor = matchedVarByColor.color;
        }
      }
      setSelectedGalleryProductColor(inferredColor);
    }
  };

  const addToCart = (product: Product, variant?: ProductVariant) => {
    setCart(prev => {
      const variantId = variant?.id || 0;
      const existing = prev.find(item => item.id === product.id && (item.selectedVariant?.id || 0) === variantId);
      
      if (existing) {
        return prev.map(item => 
          (item.id === product.id && (item.selectedVariant?.id || 0) === variantId) 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      }
      return [...prev, { ...product, quantity: 1, selectedVariant: variant }];
    });
    setIsCartOpen(true);
  };

  const addMultipleToCart = (items: { product: Product; variant?: ProductVariant; quantity?: number }[]) => {
    setCart(prev => {
      let current = [...prev];
      items.forEach(({ product, variant, quantity = 1 }) => {
        const variantId = variant?.id || 0;
        const existingIdx = current.findIndex(item => item.id === product.id && (item.selectedVariant?.id || 0) === variantId);
        if (existingIdx !== -1) {
          current[existingIdx] = {
            ...current[existingIdx],
            quantity: current[existingIdx].quantity + quantity
          };
        } else {
          current.push({
            ...product,
            quantity,
            selectedVariant: variant
          });
        }
      });
      return current;
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (id: number | string, variantId?: number | string) => {
    const vId = variantId ? String(variantId) : '0';
    setCart(prev => prev.filter(item => !(String(item.id) === String(id) && String(item.selectedVariant?.id || 0) === vId)));
  };

  const updateQuantity = (id: number | string, delta: number, variantId?: number | string) => {
    const vId = variantId ? String(variantId) : '0';
    setCart(prev => prev.map(item => {
      if (String(item.id) === String(id) && String(item.selectedVariant?.id || 0) === vId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const total = cart.reduce((sum, item) => sum + (item.quantity * (Number(item.selectedVariant?.price) || 24.99)), 0);

  // Intercept click on internal hyperlinks to route without full page reloads!
  const handleInternalLinkClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const anchor = target.closest('a');
    if (anchor) {
      const href = anchor.getAttribute('href');
      if (href && href.startsWith('?view=')) {
        e.preventDefault();
        const params = new URLSearchParams(href);
        const targetView = params.get('view');
        const targetPostId = params.get('postId');
        if (targetView) {
          setView(targetView);
          if (targetPostId) {
            setSelectedBlogPostId(targetPostId);
          } else {
            setSelectedBlogPostId(null);
          }
        }
      }
    }
  };

  // Parses [showcase productId="..."] and [relic ...] tags in rich narrative texts dynamically
  const parseTextAndInlineShowcases = (content: string, fontClass: string, sizeClass: string) => {
    if (!content) return null;

    const regex = /(\[showcase\s+[^\]]*\]|\[relic\s+[^\]]*\])/g;
    const parts = content.split(regex);

    if (parts.length === 1) {
      // Standard flow, format markdown and HTML to support uploaded and embedded images
      const formattedHtml = formatArticleMarkdown(content);
      return (
        <div 
          className={cn("text-gray-655 dark:text-stone-300 leading-relaxed pt-4 border-t border-gray-100 dark:border-stone-800 prose dark:prose-invert max-w-none text-left [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_strong]:font-bold [&_em]:italic [&_u]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-amber-500 [&_blockquote]:pl-5 [&_blockquote]:italic [&_blockquote]:my-5 [&_blockquote]:text-stone-600 dark:[&_blockquote]:text-stone-400 [&_blockquote]:font-serif [&_img]:my-6 [&_img]:shadow-md [&_img]:rounded-2xl [&_img]:border [&_img]:border-stone-200 dark:[&_img]:border-stone-800 [&_h1]:text-3xl [&_h1]:font-black [&_h1]:my-4 [&_h1]:text-stone-900 dark:[&_h1]:text-stone-100 [&_h2]:text-2xl [&_h2]:font-black [&_h2]:my-3 [&_h2]:text-stone-900 dark:[&_h2]:text-stone-100 [&_h3]:text-xl [&_h3]:font-black [&_h3]:my-2 [&_h3]:text-stone-900 dark:[&_h3]:text-stone-100 [&_h4]:text-lg [&_h4]:font-bold [&_h4]:my-2 [&_h4]:text-stone-900 dark:[&_h4]:text-stone-100 [&_h5]:text-sm [&_h5]:font-bold [&_h5]:my-1 [&_h5]:text-stone-900 dark:[&_h5]:text-stone-100 [&_table]:w-full [&_table]:border-collapse [&_table]:my-6 [&_th]:border [&_th]:border-stone-200 dark:[&_th]:border-stone-700 [&_th]:px-4 [&_th]:py-2 [&_th]:bg-stone-50 dark:[&_th]:bg-stone-850 [&_th]:font-bold [&_th]:text-stone-800 dark:[&_th]:text-stone-200 [&_td]:border [&_td]:border-stone-200 dark:[&_td]:border-stone-700 [&_td]:px-4 [&_td]:py-2 [&_td]:text-stone-600 dark:[&_td]:text-stone-300 [&_hr]:border-stone-200 dark:[&_hr]:border-stone-800 [&_hr]:my-6", fontClass, sizeClass)}
          dangerouslySetInnerHTML={{ __html: formattedHtml }}
          onClick={handleInternalLinkClick}
        />
      );
    }

    return (
      <div className="space-y-4 pt-4 border-t border-gray-100">
        {parts.map((part, idx) => {
          if (!part) return null;

          if (part.startsWith('[showcase')) {
            const productIdsAttr = part.match(/productIds="([^"]*)"/);
            const productIdAttr = part.match(/productId="([^"]*)"/) || part.match(/id="([^"]*)"/);
            const customTitleAttr = part.match(/title="([^"]*)"/);
            const customSubtitleAttr = part.match(/subtitle="([^"]*)"/);

            let idList: number[] = [];
            if (productIdsAttr) {
              idList = productIdsAttr[1].split(',').map(id => Number(id.trim())).filter(Boolean);
            } else if (productIdAttr) {
              idList = [Number(productIdAttr[1])].filter(Boolean);
            }

            if (idList.length === 0) {
              return (
                <div key={idx} className="p-3 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs rounded-xl font-mono border border-amber-500/20">
                  ⚠️ [Showcase] configuration is incorrect: ID is missing.
                </div>
              );
            }

            const productsToShow = idList.map(id => {
              const p = liveProducts.find(item => item.id === id);
              return p ? { id, ...p } : { id, loading: true };
            });

            const allLoading = productsToShow.every(p => 'loading' in p);
            if (allLoading) {
              return (
                <div key={idx} className="p-4 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-md mx-auto text-center space-y-1">
                  <span className="text-lg">⚙️</span>
                  <p className="text-xs font-bold text-stone-700 dark:text-stone-300 font-mono">Synced Showcase Products</p>
                  <p className="text-[10px] text-stone-400 dark:text-stone-500">Loading catalog variant context...</p>
                </div>
              );
            }

            const resolvedProducts = productsToShow.filter(p => !('loading' in p)) as any[];
            const blockTitle = customTitleAttr ? customTitleAttr[1] : null;
            const blockSubtitle = customSubtitleAttr ? customSubtitleAttr[1] : null;

            if (resolvedProducts.length === 1) {
              const p = resolvedProducts[0];
              const name = blockTitle || p.name;
              const subtitle = blockSubtitle || p.description || 'Exclusive release crafted with premium battle-grade quality.';
              const img = p.thumbnail_url || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=400';
              const price = p.variants?.[0]?.price || '24.99';

              return (
                <div key={idx} className="my-6 max-w-xl mx-auto bg-stone-50 dark:bg-stone-900/90 rounded-[2rem] border border-stone-200/60 dark:border-stone-800 p-6 text-left shadow-md hover:shadow-lg transition-all duration-300 animate-fadeIn hover:-translate-y-0.5">
                  <div className="flex flex-col sm:flex-row gap-5 items-center">
                    <div className="relative w-28 h-28 shrink-0 rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shadow-sm">
                      <img 
                        src={img} 
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" 
                        alt={name}
                        referrerPolicy="no-referrer"
                      />
                      <span className="absolute bottom-1.5 left-1.5 bg-amber-600/90 backdrop-blur-xs text-white text-[6.5px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm">
                        SPOTLIGHT
                      </span>
                    </div>
                    <div className="space-y-2 flex-1 min-w-0 w-full">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[8px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest font-mono bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/40 dark:border-amber-800/40">EXCLUSIVE GEAR</span>
                        {p.provider && (
                          <span className="text-[7.5px] font-bold uppercase text-stone-500 dark:text-stone-400 tracking-wider font-mono bg-stone-200/40 dark:bg-stone-800 px-1.5 py-0.5 rounded-md">
                            {p.provider}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-black text-stone-900 dark:text-stone-100 leading-snug tracking-tight">{name}</h4>
                      <p className="text-[10px] text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed font-medium">
                        {subtitle}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/40 dark:border-stone-800 mt-1">
                        <span className="text-sm font-black text-amber-600 dark:text-amber-400 font-mono">
                          {formatCurrency(Number(price) || 24.99)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            addToCart(p, p.variants?.[0]);
                            setView('checkout');
                          }}
                          className="px-4 py-2 bg-amber-600 text-white text-[8.5px] font-black uppercase tracking-widest rounded-xl hover:bg-amber-700 transition-all shadow-sm hover:shadow-md cursor-pointer active:scale-95"
                        >
                          Buy Now
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            if (resolvedProducts.length === 2) {
              const p1 = resolvedProducts[0];
              const p2 = resolvedProducts[1];
              return (
                <div key={idx} className="my-8 max-w-3xl mx-auto bg-stone-50/70 dark:bg-stone-900/80 rounded-[2.5rem] border border-stone-200/60 dark:border-stone-800 p-6 text-left shadow-sm hover:shadow-md transition-all duration-300 animate-fadeIn">
                  {(blockTitle || blockSubtitle) ? (
                    <div className="text-center mb-5 space-y-1">
                      {blockTitle && <h3 className="text-xs font-black uppercase tracking-widest text-stone-900 dark:text-stone-100 font-heading">{blockTitle}</h3>}
                      {blockSubtitle && <p className="text-[9.5px] text-stone-500 dark:text-stone-400 font-mono tracking-wide">{blockSubtitle}</p>}
                    </div>
                  ) : (
                    <div className="text-center mb-5">
                      <span className="text-[8px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest font-mono bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full border border-amber-200/40 dark:border-amber-800/40">DUO SHOWCASE SPOTLIGHT</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {[p1, p2].map((p, pIdx) => {
                      const img = p.thumbnail_url || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=400';
                      const price = p.variants?.[0]?.price || '24.99';
                      const desc = p.description || 'Exclusive release crafted with premium battle-grade quality.';
                      const isEven = pIdx === 0;

                      return (
                        <div 
                          key={p.id} 
                          className={cn(
                            "rounded-3xl border p-5 flex flex-col justify-between hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group",
                            isEven 
                              ? "bg-white dark:bg-stone-900 border-stone-200/70 dark:border-stone-800" 
                              : "bg-stone-100/40 dark:bg-stone-900/60 border-stone-200/90 dark:border-stone-800"
                          )}
                        >
                          <div className="space-y-4">
                            <div className="relative aspect-square w-full rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800">
                              <img 
                                src={img} 
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                                alt={p.name}
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute top-3 left-3 bg-stone-900/90 backdrop-blur-xs text-amber-200 text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md shadow-xs">
                                ITEM {pIdx + 1}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[7.5px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest font-mono">{p.provider || 'exclusive'}</span>
                              </div>
                              <h4 className="text-xs font-black text-stone-900 dark:text-stone-100 line-clamp-1 leading-snug tracking-tight">{p.name}</h4>
                              <p className="text-[9.5px] text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed min-h-[30px]">{desc}</p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-4 border-t border-stone-100 dark:border-stone-800 mt-4">
                            <span className="text-xs font-black text-amber-600 dark:text-amber-400 font-mono">
                              {formatCurrency(Number(price) || 24.99)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                addToCart(p, p.variants?.[0]);
                                setView('checkout');
                              }}
                              className="px-3.5 py-1.5 bg-amber-600 text-white text-[8px] font-black uppercase tracking-widest rounded-xl hover:bg-amber-700 transition-colors cursor-pointer shadow-xs active:scale-95"
                            >
                              Buy Now
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }

            // Layout for 3 or more products (Asymmetrical Bento Spotlight!)
            return (
              <div key={idx} className="my-8 max-w-4xl mx-auto bg-stone-50/40 dark:bg-stone-900/60 rounded-[2.5rem] border border-stone-200/60 dark:border-stone-800 p-6 text-left shadow-xs hover:shadow-md transition-all duration-300 animate-fadeIn">
                {(blockTitle || blockSubtitle) ? (
                  <div className="text-center mb-6 space-y-1">
                    {blockTitle && <h3 className="text-xs font-black uppercase tracking-widest text-stone-900 dark:text-stone-100 font-heading">{blockTitle}</h3>}
                    {blockSubtitle && <p className="text-[9.5px] text-stone-500 dark:text-stone-400 font-mono tracking-wide">{blockSubtitle}</p>}
                  </div>
                ) : (
                  <div className="text-center mb-6">
                    <span className="text-[8px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest font-mono bg-amber-50 dark:bg-amber-950/40 px-3 py-1 rounded-full border border-amber-200/40 dark:border-amber-800/40">FEATURED TRIO EXPEDITION</span>
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {resolvedProducts.map((p, pIdx) => {
                    const img = p.thumbnail_url || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=400';
                    const price = p.variants?.[0]?.price || '24.99';
                    const desc = p.description || 'Exclusive release crafted with premium battle-grade quality.';
                    
                    // Asymmetrical bento grid: first item is featured slightly larger
                    const isHero = pIdx === 0;

                    return (
                      <div 
                        key={p.id} 
                        className={cn(
                          "rounded-3xl border p-5 flex flex-col justify-between hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group",
                          isHero 
                            ? "bg-stone-900 text-amber-100 border-stone-800 md:col-span-2 md:flex-row gap-5 items-stretch" 
                            : "bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 border-stone-200/60 dark:border-stone-800"
                        )}
                      >
                        {isHero ? (
                          <>
                            <div className="relative aspect-square w-full md:w-48 rounded-2xl overflow-hidden border border-stone-800/80 bg-stone-950 shrink-0">
                              <img 
                                src={img} 
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                                alt={p.name}
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute top-3 left-3 bg-amber-600 text-white text-[7px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shadow-xs">
                                HERO CHOICE
                              </span>
                            </div>
                            <div className="flex flex-col justify-between flex-1 min-w-0 pt-2 md:pt-0">
                              <div className="space-y-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[7px] font-black uppercase text-amber-500 tracking-widest font-mono bg-stone-800 px-2 py-0.5 rounded-sm border border-stone-700/50">PRIMARY GEAR</span>
                                  <span className="text-[7.5px] font-bold uppercase text-stone-400 tracking-wider font-mono">{p.provider || 'gelato'}</span>
                                </div>
                                <h4 className="text-sm font-black text-white leading-snug tracking-tight">{p.name}</h4>
                                <p className="text-[10px] text-stone-400 line-clamp-3 leading-relaxed">{desc}</p>
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-4 border-t border-stone-800 mt-4 md:mt-0">
                                <span className="text-sm font-black text-amber-400 font-mono">
                                  {formatCurrency(Number(price) || 24.99)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    addToCart(p, p.variants?.[0]);
                                    setView('checkout');
                                  }}
                                  className="px-4 py-2 bg-amber-500 text-stone-950 text-[8.5px] font-black uppercase tracking-widest rounded-xl hover:bg-amber-400 transition-colors shadow-xs active:scale-95 cursor-pointer"
                                >
                                  Buy Now
                                </button>
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="space-y-4">
                              <div className="relative aspect-square w-full rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800">
                                <img 
                                  src={img} 
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                                  alt={p.name}
                                  referrerPolicy="no-referrer"
                                />
                                <span className="absolute top-3 left-3 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[7px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shadow-xs border border-stone-200 dark:border-stone-700">
                                  COMPANION {pIdx}
                                </span>
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[7.5px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest font-mono">{p.provider || 'curated'}</span>
                                </div>
                                <h4 className="text-xs font-black text-stone-900 dark:text-stone-100 line-clamp-1 leading-snug tracking-tight">{p.name}</h4>
                                <p className="text-[9.5px] text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed min-h-[30px]">{desc}</p>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-4 border-t border-stone-100 dark:border-stone-800 mt-4">
                              <span className="text-xs font-black text-amber-600 dark:text-amber-400 font-mono">
                                  {formatCurrency(Number(price) || 24.99)}
                                </span>
                              <button
                                type="button"
                                onClick={() => {
                                  addToCart(p, p.variants?.[0]);
                                  setView('checkout');
                                }}
                                className="px-3.5 py-1.5 bg-amber-600 text-white text-[8px] font-black uppercase tracking-widest rounded-xl hover:bg-amber-700 transition-colors cursor-pointer shadow-xs active:scale-95"
                              >
                                Buy Now
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          if (part.startsWith('[relic')) {
            const nameAttr = part.match(/name="([^"]*)"/);
            const rarityAttr = part.match(/rarity="([^"]*)"/);
            const levelAttr = part.match(/level="([^"]*)"/) || part.match(/itemLevel="([^"]*)"/);
            const durabilityAttr = part.match(/durability="([^"]*)"/);
            const imgAttr = part.match(/imageUrl="([^"]*)"/) || part.match(/image="([^"]*)"/) || part.match(/img="([^"]*)"/);
            const attrsAttr = part.match(/attributes="([^"]*)"/);

            const name = nameAttr ? nameAttr[1] : 'Mythic Relic';
            const rarity = rarityAttr ? rarityAttr[1] : 'Legendary Item';
            const level = levelAttr ? levelAttr[1] : '85';
            const durability = durabilityAttr ? durabilityAttr[1] : '100%';
            const img = imgAttr ? imgAttr[1] : '';
            const attributes = attrsAttr ? attrsAttr[1].split(',') : ['+45 Attack Rating', '+15 All Resistances'];

            return (
              <div key={idx} className="my-6 max-w-md mx-auto bg-stone-950 text-white rounded-[2rem] border border-cyan-800/45 p-5 text-left shadow-lg animate-fadeIn relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl pointer-events-none" />
                <div className="flex flex-col sm:flex-row gap-4 items-center relative z-10">
                  {img ? (
                    <img 
                      src={img} 
                      className="w-20 h-20 object-cover rounded-xl border border-cyan-500/20 shadow-md shrink-0 rotate-1 hover:rotate-0 transition-transform" 
                      alt={name}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-20 h-20 bg-cyan-950/40 border border-cyan-800/50 rounded-xl flex items-center justify-center text-2xl shrink-0">🛡️</div>
                  )}
                  <div className="space-y-1 flex-1 min-w-0 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-300 rounded-full text-[7.5px] font-black uppercase tracking-wider font-mono">
                        {rarity}
                      </span>
                      <span className="text-[8px] text-stone-400 font-mono font-bold">Lvl {level}</span>
                    </div>
                    <h4 className="text-xs font-black text-white truncate leading-snug">{name}</h4>
                    
                    <div className="flex flex-wrap gap-1 pt-1">
                      {attributes.map((attr, aIdx) => (
                        <span key={aIdx} className="bg-cyan-950/60 border border-cyan-800/30 text-cyan-200 text-[8px] px-1.5 py-0.5 rounded-md font-bold font-mono">
                          {attr.trim()}
                        </span>
                      ))}
                    </div>

                    {durability && (
                      <div className="text-[8px] text-stone-400 font-mono font-bold flex items-center gap-1 pt-1">
                        <span>Durability:</span>
                        <span className="text-emerald-400">{durability}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          }

          const formattedPart = formatArticleMarkdown(part);
          return (
            <div 
              key={idx}
              className={cn("text-gray-655 dark:text-stone-300 leading-relaxed prose dark:prose-invert max-w-none text-left [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_strong]:font-bold [&_em]:italic [&_u]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-amber-500 [&_blockquote]:pl-5 [&_blockquote]:italic [&_blockquote]:my-5 [&_blockquote]:text-stone-600 dark:[&_blockquote]:text-stone-400 [&_blockquote]:font-serif [&_img]:my-6 [&_img]:shadow-md [&_img]:rounded-2xl [&_img]:border [&_img]:border-stone-200 dark:[&_img]:border-stone-800 [&_h1]:text-3xl [&_h1]:font-black [&_h1]:my-4 [&_h1]:text-stone-900 dark:[&_h1]:text-stone-100 [&_h2]:text-2xl [&_h2]:font-black [&_h2]:my-3 [&_h2]:text-stone-900 dark:[&_h2]:text-stone-100 [&_h3]:text-xl [&_h3]:font-black [&_h3]:my-2 [&_h3]:text-stone-900 dark:[&_h3]:text-stone-100 [&_h4]:text-lg [&_h4]:font-bold [&_h4]:my-2 [&_h4]:text-stone-900 dark:[&_h4]:text-stone-100 [&_h5]:text-sm [&_h5]:font-bold [&_h5]:my-1 [&_h5]:text-stone-900 dark:[&_h5]:text-stone-100 [&_table]:w-full [&_table]:border-collapse [&_table]:my-6 [&_th]:border [&_th]:border-stone-200 dark:[&_th]:border-stone-700 [&_th]:px-4 [&_th]:py-2 [&_th]:bg-stone-50 dark:[&_th]:bg-stone-850 [&_th]:font-bold [&_th]:text-stone-800 dark:[&_th]:text-stone-200 [&_td]:border [&_td]:border-stone-200 dark:[&_td]:border-stone-700 [&_td]:px-4 [&_td]:py-2 [&_td]:text-stone-600 dark:[&_td]:text-stone-300 [&_hr]:border-stone-200 dark:[&_hr]:border-stone-800 [&_hr]:my-6", fontClass, sizeClass)}
              dangerouslySetInnerHTML={{ __html: formattedPart }}
              onClick={handleInternalLinkClick}
            />
          );
        })}
      </div>
    );
  };

  // Dynamic Page Builder sections helper
  const renderBuilderWidgets = (sections: any[], isBlogPost = false) => {
    return (
      <div className="space-y-0">
        {sections.map((widget, i) => {
          // Check placement targeting scope
          const placement = widget.targetPlacement || 'all';
          if (isBlogPost && placement === 'site_only') return null;
          if (!isBlogPost && placement === 'blog_only') return null;

          if (widget.type === 'hero') {
            const style = widget.layoutStyle || 'classic-center';

            // Multi-Image Cycling Carousel Styles
            if (style.startsWith('carousel-')) {
              return (
                <HeroCarousel
                  key={widget.id || i}
                  widget={widget}
                  brandSettings={brandSettings}
                  onNavigate={(link) => setView(link || 'catalog')}
                />
              );
            }

            const isLightColor = (hex?: string) => {
              if (!hex) return true;
              const clean = hex.replace('#', '').trim();
              if (clean.length === 3) {
                const r = parseInt(clean[0] + clean[0], 16);
                const g = parseInt(clean[1] + clean[1], 16);
                const b = parseInt(clean[2] + clean[2], 16);
                return (r * 299 + g * 587 + b * 114) / 1000 > 135;
              }
              if (clean.length === 6) {
                const r = parseInt(clean.slice(0, 2), 16);
                const g = parseInt(clean.slice(2, 4), 16);
                const b = parseInt(clean.slice(4, 6), 16);
                return (r * 299 + g * 587 + b * 114) / 1000 > 135;
              }
              return true;
            };

            const heroBgColor = isDark
              ? (isLightColor(widget.backgroundColor) ? '#171514' : widget.backgroundColor)
              : (widget.backgroundColor || '#FAF8F0');

            const heroTextColor = isDark
              ? (isLightColor(widget.backgroundColor) ? '#f5f5f4' : (widget.textColor || '#f5f5f4'))
              : (widget.textColor || '#254152');
            
            if (style === 'split-left') {
              return (
                <div 
                  key={widget.id || i}
                  className="py-24 px-6 md:px-12 min-h-[500px] flex items-center relative overflow-hidden transition-colors duration-300" 
                  style={{ backgroundColor: heroBgColor, color: heroTextColor }}
                >
                  <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center text-left w-full relative z-10 animate-fadeIn">
                    <div className="space-y-6">
                      <h1 className="text-4xl sm:text-6xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                      <p className="text-lg opacity-90 leading-relaxed max-w-xl">{widget.subtitle}</p>
                      {widget.buttonText && (
                        <button 
                          onClick={() => setView(widget.buttonLink || 'catalog')}
                          className="text-white px-8 py-3.5 rounded-xl font-bold hover:scale-105 transition-all cursor-pointer shadow-lg inline-block"
                          style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                        >
                          {widget.buttonText}
                        </button>
                      )}
                    </div>
                    {widget.imageUrl && (
                      <div className="relative">
                        <img 
                          src={widget.imageUrl} 
                          className="w-full h-[400px] object-cover rounded-[2.5rem] border border-gray-100/50 dark:border-stone-800 shadow-xl" 
                          alt="Hero banner graphic" 
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            if (style === 'split-right') {
              return (
                <div 
                  key={widget.id || i}
                  className="py-24 px-6 md:px-12 min-h-[500px] flex items-center relative overflow-hidden transition-colors duration-300" 
                  style={{ backgroundColor: heroBgColor, color: heroTextColor }}
                >
                  <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center text-left w-full relative z-10 animate-fadeIn">
                    {widget.imageUrl && (
                      <div className="relative order-last md:order-first">
                        <img 
                          src={widget.imageUrl} 
                          className="w-full h-[400px] object-cover rounded-[2.5rem] border border-gray-100/50 dark:border-stone-800 shadow-xl" 
                          alt="Hero banner graphic" 
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                    <div className="space-y-6">
                      <h1 className="text-4xl sm:text-6xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                      <p className="text-lg opacity-90 leading-relaxed max-w-xl">{widget.subtitle}</p>
                      {widget.buttonText && (
                        <button 
                          onClick={() => setView(widget.buttonLink || 'catalog')}
                          className="text-white px-8 py-3.5 rounded-xl font-bold hover:scale-105 transition-all cursor-pointer shadow-lg inline-block"
                          style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                        >
                          {widget.buttonText}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            if (style === 'minimal-stark') {
              return (
                <div 
                  key={widget.id || i}
                  className="py-32 px-4 text-center relative transition-colors duration-300" 
                  style={{ backgroundColor: heroBgColor, color: heroTextColor }}
                >
                  <div className="max-w-3xl mx-auto space-y-8 relative z-10 animate-fadeIn">
                    <span className="text-xs uppercase font-mono tracking-widest px-3 py-1 bg-black/5 dark:bg-white/10 rounded-full inline-block font-bold">Specially Crafted Collections</span>
                    <h1 className="text-5xl sm:text-7xl font-heading font-black tracking-tight leading-none text-gray-900 dark:text-stone-100">{widget.title}</h1>
                    <p className="text-lg opacity-90 max-w-xl mx-auto leading-relaxed">{widget.subtitle}</p>
                    {widget.buttonText && (
                      <button 
                        onClick={() => setView(widget.buttonLink || 'catalog')}
                        className="text-white px-8 py-3.5 rounded-xl font-bold hover:scale-105 transition-all cursor-pointer shadow-md inline-block"
                        style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                      >
                        {widget.buttonText}
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            if (style === 'bg-image-overlay') {
              return (
                <div 
                  key={widget.id || i}
                  className="py-36 px-4 w-full min-h-[580px] bg-cover bg-center flex items-center justify-center relative text-white text-center"
                  style={{ backgroundImage: `url(${widget.imageUrl})` }}
                >
                  <div className="absolute inset-0 bg-black/50 z-0" />
                  <div className="relative z-10 max-w-3xl bg-black/45 backdrop-blur-md p-10 sm:p-16 rounded-[2.5rem] border border-white/10 space-y-6">
                    <h1 className="text-4xl sm:text-5xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                    <p className="text-base sm:text-lg opacity-90 leading-relaxed max-w-xl mx-auto">{widget.subtitle}</p>
                    {widget.buttonText && (
                      <button 
                        onClick={() => setView(widget.buttonLink || 'catalog')}
                        className="text-white px-8 py-3.5 rounded-xl font-bold hover:scale-105 transition-all cursor-pointer shadow-lg inline-block"
                        style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                      >
                        {widget.buttonText}
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            if (style === 'glass-card-left') {
              return (
                <div 
                  key={widget.id || i}
                  className="py-24 px-4 w-full min-h-[580px] bg-cover bg-center flex items-center justify-start relative text-white"
                  style={{ backgroundImage: `url(${widget.imageUrl})` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/20 to-transparent z-0" />
                  <div className="relative z-10 max-w-xl text-left bg-black/40 backdrop-blur-lg p-8 sm:p-12 rounded-[2.5rem] border border-white/10 md:ml-12 space-y-6">
                    <h1 className="text-3xl sm:text-5xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                    <p className="text-sm sm:text-base opacity-90 leading-relaxed">{widget.subtitle}</p>
                    {widget.buttonText && (
                      <button 
                        onClick={() => setView(widget.buttonLink || 'catalog')}
                        className="text-white px-8 py-3.5 rounded-xl font-bold hover:scale-105 transition-all cursor-pointer shadow-lg inline-block"
                        style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                      >
                        {widget.buttonText}
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            if (style === 'neo-brutalist') {
              const brutalBg = isDark ? '#18181b' : (widget.backgroundColor || '#FFF4E0');
              const brutalText = isDark ? '#f4f4f5' : '#000000';
              const brutalBorder = isDark ? 'border-amber-500/80' : 'border-black';
              return (
                <div key={widget.id || i} className={cn("border-y-4 py-20 px-4 w-full animate-fadeIn transition-colors duration-300", brutalBorder)} style={{ backgroundColor: brutalBg, color: brutalText }}>
                  <div className="grid md:grid-cols-2 gap-12 items-center max-w-7xl mx-auto text-left relative z-10 animate-fadeIn animate-duration-300">
                    <div className="space-y-6 p-4">
                      <span className="inline-block bg-yellow-300 text-black border-2 border-black font-mono text-xs font-bold px-3 py-1 uppercase tracking-wider shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                        ★ EPIC FANTASY GEAR ★
                      </span>
                      <h1 className="text-4xl sm:text-6xl font-heading font-black tracking-tight leading-none drop-shadow-sm">{widget.title}</h1>
                      <p className="text-lg opacity-90 font-mono leading-relaxed">{widget.subtitle}</p>
                      {widget.buttonText && (
                        <button 
                          onClick={() => setView(widget.buttonLink || 'catalog')}
                          className="inline-block text-black bg-[#FF9F9F] border-4 border-black px-8 py-3.5 rounded-none font-mono font-black text-sm uppercase hover:-translate-y-1 transition-transform shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-0 active:shadow-none cursor-pointer"
                        >
                          {widget.buttonText}
                        </button>
                      )}
                    </div>
                    {widget.imageUrl && (
                      <div className="relative">
                        <img src={widget.imageUrl} className="w-full h-96 object-cover border-4 border-black shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] bg-stone-900" alt="Graphic" referrerPolicy="no-referrer" />
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            if (style === 'editorial-serif') {
              const editorialBg = isDark ? '#171514' : '#FAF5EE';
              const editorialText = isDark ? '#f5f5f4' : '#2B2B2B';
              return (
                <div key={widget.id || i} className="py-20 px-4 w-full transition-colors duration-300" style={{ backgroundColor: editorialBg, color: editorialText }}>
                  <div className="grid md:grid-cols-12 gap-8 md:gap-12 items-center max-w-7xl mx-auto text-center md:text-left relative z-10">
                    <div className="md:col-span-7 space-y-6">
                      <span className="font-mono text-xs text-gray-400 dark:text-stone-400 uppercase tracking-widest block font-bold">ESTABLISHED WITH CARE</span>
                      <h1 className="text-4xl sm:text-6xl font-serif text-gray-950 dark:text-stone-100 font-bold tracking-tight leading-tight" style={{ fontFamily: 'Playfair Display, Georgia, serif' }}>
                        {widget.title}
                      </h1>
                      <p className="text-lg text-gray-600 dark:text-stone-300 font-medium leading-relaxed italic max-w-2xl">{widget.subtitle}</p>
                      <div className="pt-4">
                        {widget.buttonText && (
                          <button 
                            onClick={() => setView(widget.buttonLink || 'catalog')}
                            className="px-8 py-3.5 bg-amber-600 dark:bg-amber-500 text-white rounded-none border border-black/10 font-bold hover:bg-amber-700 transition-colors shadow-sm cursor-pointer"
                          >
                            {widget.buttonText}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="md:col-span-5 flex justify-center w-full">
                      {widget.imageUrl && (
                        <div className="relative group max-w-md w-full">
                          <div className="absolute inset-0 bg-[#E8DFD3] dark:bg-stone-800 rounded-[90px_90px_0_0] -rotate-3 group-hover:rotate-0 transition-transform duration-500 z-0" />
                          <img src={widget.imageUrl} className="w-full h-[450px] object-cover rounded-[90px_90px_0_0] relative z-10 border-4 border-[#FAF5EE] dark:border-stone-700 shadow-md hover:scale-[1.02] transition-transform duration-500" alt="Graphic Image" referrerPolicy="no-referrer" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            if (style === 'asymmetric-modern') {
              return (
                <div key={widget.id || i} className="py-24 px-4 w-full bg-cover relative transition-colors duration-300" style={{ backgroundColor: heroBgColor, color: heroTextColor }}>
                  <div className="grid md:grid-cols-5 gap-12 items-center max-w-7xl mx-auto relative z-10">
                    <div className="md:col-span-3 space-y-6 text-left">
                      <div className="inline-flex items-center gap-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/40 rounded-full px-3 py-1 text-xs text-rose-500 dark:text-rose-300 font-bold">
                        <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse" /> Cozy Moments
                      </div>
                      <h1 className="text-4xl sm:text-6xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                      <p className="text-lg opacity-85 leading-relaxed">{widget.subtitle}</p>
                      {widget.buttonText && (
                        <button 
                          onClick={() => setView(widget.buttonLink || 'catalog')}
                          className="px-8 py-3.5 rounded-[1.5rem] font-black text-white hover:shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center max-w-xs shadow-md"
                          style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                        >
                          {widget.buttonText}
                        </button>
                      )}
                    </div>
                    <div className="md:col-span-2 relative w-full flex justify-center">
                      {widget.imageUrl && (
                        <div className="relative p-3 bg-white dark:bg-stone-800 border border-gray-100 dark:border-stone-700 shadow-2xl rounded-[2.5rem] rotate-3 hover:rotate-0 transition-all duration-500 max-w-md w-full">
                          <img src={widget.imageUrl} className="w-full h-80 object-cover rounded-[2rem]" alt="Graphic" referrerPolicy="no-referrer" />
                          <div className="absolute -bottom-4 -left-4 bg-yellow-300 dark:bg-amber-400 p-4 rounded-2xl shadow-lg border-2 border-white dark:border-stone-800 text-xs font-black text-gray-900 dark:text-stone-950 rotate-12">
                            ✨ 100% Cotton Comfort
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            if (style === 'curved-wave-bottom') {
              return (
                <div key={widget.id || i} className="py-24 pb-36 px-4 w-full relative text-center flex flex-col justify-center items-center overflow-hidden transition-colors duration-300" style={{ backgroundColor: heroBgColor, color: heroTextColor }}>
                  <div className="max-w-4xl mx-auto space-y-6 relative z-10 flex flex-col items-center">
                    <h1 className="text-4xl sm:text-6.5xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                    <p className="text-lg opacity-90 max-w-2xl mx-auto leading-relaxed">{widget.subtitle}</p>
                    {widget.buttonText && (
                      <button 
                        onClick={() => setView(widget.buttonLink || 'catalog')}
                        className="text-white px-8 py-3.5 rounded-full font-bold hover:scale-105 transition-transform cursor-pointer shadow-lg inline-block hover:shadow-xl duration-300"
                        style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                      >
                        {widget.buttonText}
                      </button>
                    )}
                    {widget.imageUrl && (
                      <img src={widget.imageUrl} className="w-full max-w-4xl h-80 object-cover rounded-[2.5rem] mt-12 border border-gray-150/40 dark:border-stone-800 shadow-md" alt="Wave Bottom Graphic" referrerPolicy="no-referrer" />
                    )}
                  </div>
                  <div className="absolute bottom-0 inset-x-0 w-full overflow-hidden leading-none z-0">
                    <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="relative block w-full h-[60px]" style={{ fill: isDark ? '#0c0a09' : '#FFFFFF' }}>
                      <path d="M321.39,56.44c58-10.79,114.16-30.13,172-41.86,82.39-16.72,168.19-17.73,250.45-.39C823.78,31,906.67,72,985.66,92.83c70.05,18.48,146.53,26.09,214.34,3V120H0V0C26.9,8.75,57.05,18.3,87.43,26.54,166.7,48,247.16,63.63,321.39,56.44Z"></path>
                    </svg>
                  </div>
                </div>
              );
            }

            if (style === 'bento-collage') {
              return (
                <div key={widget.id || i} className="py-20 px-4 w-full animate-fadeIn transition-colors duration-300" style={{ backgroundColor: heroBgColor, color: heroTextColor }}>
                  <div className="max-w-7xl mx-auto grid md:grid-cols-12 gap-6 relative z-10">
                    <div className="md:col-span-8 p-10 bg-white dark:bg-stone-900 shadow-sm border border-gray-100 dark:border-stone-800 rounded-[2.5rem] flex flex-col justify-center text-left space-y-6">
                      <h1 className="text-4xl sm:text-5xl font-heading font-black tracking-tight leading-tight text-gray-900 dark:text-stone-100">{widget.title}</h1>
                      <p className="text-lg opacity-90 leading-relaxed text-gray-700 dark:text-stone-300">{widget.subtitle}</p>
                      <div>
                        {widget.buttonText && (
                          <button 
                            onClick={() => setView(widget.buttonLink || 'catalog')}
                            className="text-white px-8 py-3.5 rounded-xl font-bold hover:scale-105 transition-transform cursor-pointer shadow"
                            style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                          >
                            {widget.buttonText}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="md:col-span-4 grid grid-rows-2 gap-6 w-full">
                      <div className="shadow-sm border border-orange-100 dark:border-amber-900/40 rounded-[2rem] p-6 text-center flex flex-col items-center justify-center text-white" style={{ backgroundColor: brandSettings?.secondaryColor || '#F17E65' }}>
                        <span className="text-3xl">🧸</span>
                        <h3 className="font-heading font-black text-xl mt-2 text-white">Cozy Club Perks</h3>
                        <p className="text-xs opacity-90">Auto-appended checkout code</p>
                      </div>
                      {widget.imageUrl ? (
                        <img src={widget.imageUrl} className="w-full h-full object-cover rounded-[2rem] shadow-sm border dark:border-stone-800" alt="Bento Graphic" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="bg-sky-100 dark:bg-stone-800 rounded-[2rem]" />
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            if (style === 'two-tone-staggered') {
              return (
                <div key={widget.id || i} className="w-full grid md:grid-cols-2 min-h-[500px] items-stretch animate-fadeIn">
                  <div className="p-12 sm:p-20 flex flex-col justify-center text-left space-y-6 transition-colors duration-300" style={{ backgroundColor: heroBgColor, color: heroTextColor }}>
                    <h1 className="text-4xl sm:text-5xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                    <p className="text-base sm:text-lg opacity-90 leading-relaxed">{widget.subtitle}</p>
                    {widget.buttonText && (
                      <div>
                        <button 
                          onClick={() => setView(widget.buttonLink || 'catalog')}
                          className="text-white px-8 py-3.5 rounded-full font-bold hover:scale-105 transition-transform cursor-pointer shadow-md"
                          style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                        >
                          {widget.buttonText}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-center p-8 relative overflow-hidden" style={{ backgroundColor: `${brandSettings?.secondaryColor || '#F17E65'}10` }}>
                    {widget.imageUrl && (
                      <img src={widget.imageUrl} className="w-4/5 h-[400px] object-cover rounded-[2.5rem] shadow-2xl -rotate-2 border border-white dark:border-stone-800 hover:rotate-0 transition-all duration-500" alt="Graphic" referrerPolicy="no-referrer" />
                    )}
                  </div>
                </div>
              );
            }

            {/* Default classic-center style if nothing else matched */}
            return (
              <div 
                key={widget.id || i}
                className="py-24 px-4 min-h-[480px] flex flex-col justify-center items-center text-center relative transition-colors duration-300" 
                style={{ backgroundColor: heroBgColor, color: heroTextColor }}
              >
                <div className="max-w-4xl mx-auto space-y-6">
                  <h1 className="text-4xl sm:text-6xl font-heading font-black tracking-tight leading-tight">{widget.title}</h1>
                  <p className="text-lg opacity-90 max-w-2xl mx-auto leading-relaxed">{widget.subtitle}</p>
                  {widget.buttonText && (
                    <button 
                      onClick={() => setView(widget.buttonLink || 'catalog')}
                      className="text-white px-8 py-3.5 rounded-xl font-bold hover:scale-105 transition-transform cursor-pointer shadow-lg shadow-brand-soft/20"
                      style={{ backgroundColor: brandSettings?.primaryColor || '#75BDD0' }}
                    >
                      {widget.buttonText}
                    </button>
                  )}
                  {widget.imageUrl && (
                    <img src={widget.imageUrl} className="w-full max-w-4xl h-96 object-cover rounded-3xl border border-gray-100/50 dark:border-stone-800 mt-12 shadow px-0" alt="Hero banner" referrerPolicy="no-referrer" />
                  )}
                </div>
              </div>
            );
          }
          if (widget.type === 'catalog') {
            const curatedIds = Array.isArray(widget.curatedProductIds) ? widget.curatedProductIds : [];

            return (
              <div key={widget.id || i} className="bg-white dark:bg-stone-950 py-20 px-4 transition-colors duration-300">
                <div className="max-w-7xl mx-auto text-center mb-12">
                  <h2 className="text-4xl font-heading font-black mb-4 text-gray-900 dark:text-stone-100">{widget.title || "Featured Favorites"}</h2>
                  <p className="text-gray-550 dark:text-stone-400 max-w-lg mx-auto text-lg">{widget.subtitle || (widget.curationMode === 'curated' ? "Curated selection specially for this adventure" : "Explore our full custom catalog")}</p>
                </div>
                {widget.curationMode === 'curated' && curatedIds.length === 0 ? (
                  <div className="max-w-md mx-auto text-center p-8 bg-purple-50/40 rounded-2xl border border-purple-100 border-dashed">
                    <p className="text-purple-700 font-bold text-sm mb-1">Curated Featured Shop</p>
                    <p className="text-xs text-gray-500">No products have been curated for this post yet. Select items in the Advanced Features panel!</p>
                  </div>
                ) : (
                  <Catalog 
                    onAddToCart={addToCart} 
                    onAddMultipleToCart={addMultipleToCart} 
                    products={liveProducts} 
                    curatedProductIds={curatedIds}
                    curationMode={widget.curationMode}
                    unlockedSecretLinks={unlockedSecretLinks}
                    isHomePage={view === 'home'}
                    onViewAll={() => setView('catalog')}
                  />
                )}
              </div>
            );
          }
          if (widget.type === 'blogs') {
            return (
              <BlogWidgetSection
                key={widget.id || i}
                widget={widget}
                posts={posts}
                onSelectPost={(postId) => {
                  setSelectedBlogPostId(postId);
                  setView('blog-post');
                }}
                onViewAll={() => setView('blog')}
              />
            );
          }
          if (widget.type === 'bento') {
            return (
              <div key={widget.id || i} className="relative overflow-hidden py-20 px-4 bg-gradient-to-b from-[#181512] via-[#1f1a16] to-[#161311] dark:from-[#120f0d] dark:via-[#181411] dark:to-[#0f0c0a] text-stone-100 border-y border-amber-900/40">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(245,158,11,0.14),transparent)] pointer-events-none" />
                <div className="relative max-w-7xl mx-auto text-center z-10">
                  <h2 className="text-3xl sm:text-5xl font-heading font-black mb-4 text-white tracking-tight">{widget.title || "Why Guilds Choose the Forge"}</h2>
                  <p className="text-stone-300 max-w-2xl mx-auto text-base sm:text-lg mb-14 leading-relaxed font-sans">{widget.subtitle}</p>
                  <div className="grid md:grid-cols-3 gap-6 sm:gap-8 mt-6">
                    {(widget.columns || []).map((col: any, cIdx: number) => (
                      <motion.div 
                        key={cIdx}
                        whileHover={{ y: -8 }}
                        className="relative p-8 rounded-3xl bg-[#26201b]/90 border border-amber-900/40 hover:border-amber-500/60 text-center h-full flex flex-col items-center justify-between shadow-xl shadow-black/30 backdrop-blur-xs transition-all duration-300 group"
                      >
                        <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
                        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-3xl mb-6 shadow-inner group-hover:scale-110 transition-transform duration-300">
                          {col.icon}
                        </div>
                        <h3 className="text-xl font-heading font-black mb-3 text-amber-100">{col.title}</h3>
                        <p className="text-stone-300 leading-relaxed text-sm sm:text-base mb-4">{col.subtitle || col.desc}</p>
                        {col.badge ? (
                          <div className="mt-auto pt-4 border-t border-amber-900/40 w-full flex items-center justify-center">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400/90 font-bold">
                              {col.badge}
                            </span>
                          </div>
                        ) : null}
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            );
          }
          if (widget.type === 'gallery') {
            return (
              <div key={widget.id || i} className="bg-white dark:bg-stone-950 py-20 px-4 overflow-hidden transition-colors duration-300">
                <div className="max-w-7xl mx-auto">
                  <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
                    <div>
                      <h2 className="text-4xl font-heading font-black mb-4 text-gray-900 dark:text-stone-100">{widget.title || "Forge Legends Gallery"}</h2>
                      <p className="text-gray-500 dark:text-stone-400 max-w-lg text-lg">{widget.subtitle}</p>
                    </div>
                    <button 
                      onClick={() => setIsShareModalOpen(true)}
                      className="text-white px-6 sm:px-8 py-3 rounded-xl font-bold hover:scale-105 active:scale-95 transition-all shadow-lg cursor-pointer flex items-center gap-2"
                      style={{ backgroundColor: brandSettings?.primaryColor || '#D97706' }}
                    >
                      <Flame size={16} />
                      <span>Submit Guild Artifact</span>
                    </button>
                  </div>
                  {(() => {
                    const displayItems = Array.isArray(widget.items) && widget.items.length > 0 
                      ? widget.items 
                      : galleryItems.slice(0, widget.limit || 8);

                    return (
                      <div 
                        className={cn(
                          widget.layoutStyle === 'carousel'
                            ? "flex gap-5 overflow-x-auto pb-4 snap-x no-scrollbar scroll-smooth"
                            : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
                        )}
                        role="list"
                        aria-label="Forge legends community artifact gallery"
                        itemScope 
                        itemType="https://schema.org/ItemList"
                      >
                        {displayItems.map((item, gIdx) => {
                          const framing = widget.itemAdjustments?.[gIdx] || {
                            focalX: item.focalX ?? 50,
                            focalY: item.focalY ?? 50,
                            zoom: item.zoom ?? 1,
                            objectFit: item.objectFit || 'cover'
                          };

                          const { baseProduct, printFinish, verified, richAlt } = getGalleryItemMetadata(item);
                          const matchedProd = liveProducts.find(p => {
                            const pName = (p.name || '').toLowerCase().trim();
                            const iName = (item.name || '').toLowerCase().trim();
                            return pName === iName || pName.includes(iName) || iName.includes(pName);
                          });
                          const itemPrice = matchedProd?.price ? Number(matchedProd.price).toFixed(2) : ((item as any).price ? Number((item as any).price).toFixed(2) : "34.00");
                          const itemSlug = (item.name || 'guild-artifact').toLowerCase().replace(/[^a-z0-9]+/g, '-');
                          const productSku = `FFC-HERO-${itemSlug.toUpperCase()}-${gIdx + 1}`;
                          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforge.pro';
                          const itemUrl = matchedProd ? `${origin}/#product-${matchedProd.id}` : `${origin}/gallery#artifact-${itemSlug}`;
                          const itemImageUrl = item.url?.startsWith('http') ? item.url : `${origin}${item.url?.startsWith('/') ? '' : '/'}${item.url || ''}`;

                          return (
                            <motion.article 
                              key={item.id || gIdx}
                              id={`home-gallery-card-1-${gIdx}`}
                              whileHover={{ y: -4 }}
                              transition={{ duration: 0.2 }}
                              onClick={() => setGalleryLightboxIndex(gIdx)}
                              className={cn(
                                "group relative rounded-2xl sm:rounded-3xl overflow-hidden aspect-square border border-stone-200/90 dark:border-stone-800 bg-stone-900 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col justify-end",
                                widget.layoutStyle === 'carousel' && "min-w-[280px] sm:min-w-[320px] snap-start shrink-0",
                                item.featured && "ring-2 ring-amber-400 border-amber-400/80 shadow-amber-500/10"
                              )}
                              itemProp="itemListElement"
                              itemScope
                              itemType="https://schema.org/Product"
                              title="Click photo to inspect print in full-screen zoom"
                            >
                              <meta itemProp="position" content={String(gIdx + 1)} />
                              <meta itemProp="name" content={`${item.name || 'Fantasy Forge Custom Armor'} - Handcrafted for ${item.userDisplayName || 'Guild Member'}`} />
                              <meta itemProp="image" content={itemImageUrl} />
                              <meta itemProp="description" content={`${item.caption || 'Adventurer custom design showcase'} - Custom printed on ${baseProduct} with ${printFinish}`} />
                              <meta itemProp="sku" content={productSku} />
                              <meta itemProp="material" content={baseProduct} />
                              <div itemProp="brand" itemScope itemType="https://schema.org/Brand" className="hidden">
                                <meta itemProp="name" content="Fantasy Forge Creations" />
                              </div>
                              <div itemProp="offers" itemScope itemType="https://schema.org/Offer" className="hidden">
                                <meta itemProp="priceCurrency" content="USD" />
                                <meta itemProp="price" content={itemPrice} />
                                <meta itemProp="availability" content="https://schema.org/InStock" />
                                <meta itemProp="itemCondition" content="https://schema.org/NewCondition" />
                                <meta itemProp="url" content={itemUrl} />
                                <div itemProp="seller" itemScope itemType="https://schema.org/Organization">
                                  <meta itemProp="name" content="Fantasy Forge Creations" />
                                </div>
                              </div>
                              <div itemProp="aggregateRating" itemScope itemType="https://schema.org/AggregateRating" className="hidden">
                                <meta itemProp="ratingValue" content="5.0" />
                                <meta itemProp="reviewCount" content="48" />
                                <meta itemProp="bestRating" content="5" />
                                <meta itemProp="worstRating" content="1" />
                              </div>

                              {/* Corner Badges: Featured, Print Finish Craftsmanship & Verified Guild Order */}
                              <div className="absolute top-3.5 left-3.5 z-20 flex flex-col items-start gap-1.5 pointer-events-none">
                                {item.featured && (
                                  <div className="bg-amber-400 text-stone-950 px-2.5 py-1 rounded-full shadow-md flex items-center gap-1 text-[10px] font-black uppercase tracking-wider">
                                    <Star size={11} fill="currentColor" />
                                    <span>Featured</span>
                                  </div>
                                )}
                                {(() => {
                                  const finishBadge = getPrintFinishBadge(printFinish);
                                  if (finishBadge.type === 'standard' || finishBadge.type === 'dtf' || finishBadge.shortLabel.toLowerCase().includes('dtf') || finishBadge.label.toLowerCase().includes('dtf')) {
                                    return null;
                                  }
                                  return (
                                    <div 
                                      className={cn(
                                        "px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider backdrop-blur-md border shadow-md flex items-center gap-1.5 transition-transform group-hover:scale-105",
                                        finishBadge.badgeClass
                                      )}
                                      title={finishBadge.description}
                                    >
                                      {finishBadge.icon === 'sparkles' && <Sparkles size={11} className="shrink-0 animate-pulse" />}
                                      {finishBadge.icon === 'zap' && <Zap size={11} className="shrink-0" />}
                                      {finishBadge.icon === 'shield' && <Shield size={11} className="shrink-0" />}
                                      {finishBadge.icon === 'flame' && <Flame size={11} className="shrink-0" />}
                                      <span>{finishBadge.shortLabel}</span>
                                    </div>
                                  );
                                })()}
                              </div>

                              <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 z-20">
                                {verified && (
                                  <div className="bg-stone-950/85 backdrop-blur-md text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full shadow-md flex items-center gap-1 text-[9px] font-black uppercase tracking-wider pointer-events-none">
                                    <ShieldCheck size={11} className="text-emerald-400" />
                                    <span>Verified Order</span>
                                  </div>
                                )}
                                <button
                                  id={`home-gallery-ig-btn-1-${gIdx}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedInstagramItem(item);
                                  }}
                                  className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all cursor-pointer border border-white/30 backdrop-blur-sm group/ig"
                                  title="Share to Instagram (Pre-filled caption generator)"
                                  aria-label="Share this artifact to Instagram"
                                >
                                  <Instagram size={13} className="group-hover/ig:rotate-6 transition-transform" />
                                </button>
                              </div>

                              {/* Image container with focal positioning & zoom framing */}
                              <figure className="absolute inset-0 w-full h-full overflow-hidden m-0">
                                <div
                                  className="w-full h-full"
                                  style={{
                                    transformOrigin: `${framing.focalX}% ${framing.focalY}%`,
                                    transform: framing.zoom && framing.zoom !== 1 ? `scale(${framing.zoom})` : undefined
                                  }}
                                >
                                  {framing.objectFit === 'contain' && (
                                    <img
                                      src={item.url}
                                      className="w-full h-full object-cover blur-xl opacity-35 scale-110 pointer-events-none absolute inset-0"
                                      alt=""
                                      aria-hidden="true"
                                    />
                                  )}
                                  <img 
                                    src={item.url} 
                                    className={cn(
                                      "w-full h-full transition-transform duration-700 ease-out",
                                      framing.objectFit === 'contain' 
                                        ? "object-contain relative z-1" 
                                        : "object-cover group-hover:scale-105"
                                    )}
                                    style={{
                                      objectPosition: `${framing.focalX}% ${framing.focalY}%`
                                    }}
                                    alt={richAlt} 
                                    referrerPolicy="no-referrer" 
                                    itemProp="image"
                                  />
                                </div>
                              </figure>
                              
                              {/* Rich caption overlay with product grounding and dual actions */}
                              <figcaption className="relative z-10 p-4 sm:p-5 bg-gradient-to-t from-stone-950/95 via-stone-950/70 to-transparent text-white transition-opacity duration-300">
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {item.userPhotoURL && (
                                      <img 
                                        src={item.userPhotoURL} 
                                        className="w-5 h-5 rounded-full border border-white/50 object-cover shrink-0" 
                                        alt={item.userDisplayName || 'Guild Hero'} 
                                      />
                                    )}
                                    <span className="text-white/90 text-[10px] font-black uppercase tracking-wider truncate">
                                      {item.userDisplayName || 'Guild Member'}
                                    </span>
                                  </div>
                                  <span className="text-[9px] font-bold text-emerald-400/90 flex items-center gap-1 shrink-0">
                                    <ShieldCheck size={10} />
                                    <span className="hidden sm:inline">Verified</span>
                                  </span>
                                </div>

                                {/* Grounding Line: Garment Base Model & Print Technique */}
                                <div className="text-[10px] font-bold text-amber-300/95 flex items-center gap-1.5 truncate mb-1">
                                  <span className="truncate">{item.name || 'Custom Forge Artifact'}</span>
                                  <span className="text-white/30">•</span>
                                  <span className="text-stone-300 font-medium text-[9px] truncate">{printFinish}</span>
                                </div>

                                <p className="text-stone-100 text-xs font-semibold italic line-clamp-2 leading-snug font-serif mb-2.5">
                                  "{item.caption || item.name}"
                                </p>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-[11px]">
                                  <span className="text-amber-300 font-bold flex items-center gap-1 group-hover:text-amber-200 transition-colors">
                                    <ZoomIn size={12} />
                                    Inspect Print
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenGalleryProduct(item);
                                    }}
                                    className="bg-amber-400 hover:bg-amber-300 text-stone-950 font-black px-2.5 py-1 rounded-lg text-[10px] uppercase tracking-wider shadow-sm flex items-center gap-1 transition-all cursor-pointer hover:scale-105 active:scale-95"
                                    title="Open customizer to forge this armor"
                                  >
                                    <span>Shop Armor</span>
                                    <ArrowRight size={10} />
                                  </button>
                                </div>
                              </figcaption>
                            </motion.article>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          }
          if (widget.type === 'text') {
            const fontClass = widget.fontFamily === 'serif' ? 'font-serif' : widget.fontFamily === 'mono' ? 'font-mono' : 'font-sans font-medium';
            const sizeClass = widget.fontSize === 'sm' ? 'text-sm' : widget.fontSize === 'lg' ? 'text-xl' : widget.fontSize === 'xl' ? 'text-2xl' : widget.fontSize === '2xl' ? 'text-3xl' : 'text-base sm:text-lg';

            return (
              <div key={widget.id || i} className="bg-white dark:bg-stone-950 py-16 px-6 animate-fadeIn border-b border-gray-50/50 dark:border-stone-800 transition-colors duration-300">
                <div className="max-w-4xl mx-auto space-y-6">
                  {widget.blocks && widget.blocks.length > 0 ? (
                    <div className="space-y-6 text-left">
                      {/* Render structured list of custom content blocks */}
                      {widget.blocks.map((block: any, bIdx: number) => {
                        if (block.type === 'h1') {
                          return <h1 key={block.id || bIdx} className="text-4xl md:text-5xl font-heading font-black text-gray-900 dark:text-stone-100 tracking-tight mt-10 mb-4 leading-tight">{block.text}</h1>;
                        }
                        if (block.type === 'h2') {
                          return <h2 key={block.id || bIdx} className="text-3xl md:text-4xl font-heading font-black text-gray-900 dark:text-stone-100 tracking-tight mt-8 mb-3.5 leading-tight">{block.text}</h2>;
                        }
                        if (block.type === 'h3') {
                          return <h3 key={block.id || bIdx} className="text-2xl md:text-3xl font-heading font-bold text-gray-850 dark:text-stone-200 tracking-tight mt-6 mb-3">{block.text}</h3>;
                        }
                        if (block.type === 'h4') {
                          return <h4 key={block.id || bIdx} className="text-xl md:text-2xl font-heading font-bold text-gray-805 dark:text-stone-300 mt-5 mb-2.5">{block.text}</h4>;
                        }
                        if (block.type === 'h5') {
                          return <h5 key={block.id || bIdx} className="text-lg font-heading font-bold text-gray-700 dark:text-stone-400 mt-4 mb-2">{block.text}</h5>;
                        }
                        if (block.type === 'image') {
                          return (
                            <div key={block.id || bIdx} className="my-8 space-y-2">
                              <img 
                                src={block.imageUrl || block.url || block.src || block.image || 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800'} 
                                alt={block.imageAlt || block.alt || "Story illustration"} 
                                className="w-full max-h-[520px] object-cover rounded-3xl border border-stone-200 dark:border-stone-800 shadow-md animate-fadeIn" 
                                referrerPolicy="no-referrer"
                              />
                              {(block.imageAlt || block.alt) && <p className="text-center text-xs text-stone-400 dark:text-stone-500 font-mono italic">{block.imageAlt || block.alt}</p>}
                            </div>
                          );
                        }
                        if (block.type === 'list') {
                          return (
                            <ul key={block.id || bIdx} className="list-disc pl-6 space-y-2 my-4 text-stone-600 dark:text-stone-300">
                              {(block.listItems || []).map((item: string, lIdx: number) => (
                                <li key={lIdx} className={cn("text-stone-600 dark:text-stone-300 font-medium", fontClass, sizeClass)}>{item}</li>
                              ))}
                            </ul>
                          );
                        }
                        // Default is paragraph block
                        return (
                          <p key={block.id || bIdx} className={cn("text-stone-655 dark:text-stone-300 leading-relaxed whitespace-pre-line my-4 text-left", fontClass, sizeClass)}>
                            {block.text}
                          </p>
                        );
                      })}
                    </div>
                  ) : (
                    // Standard narrative layout (fallback)
                    <div className="space-y-6 text-left">
                      <div className="space-y-4">
                        <h2 className="text-3xl sm:text-5.5xl font-heading font-black text-gray-950 dark:text-stone-100 leading-tight tracking-tight">{widget.title}</h2>
                        {widget.subtitle && (
                          <p className="text-sm font-bold uppercase tracking-wider font-mono text-amber-600 dark:text-amber-400">
                            {widget.subtitle}
                          </p>
                        )}
                        {widget.imageUrl && (
                          <div className="my-6 rounded-3xl overflow-hidden border border-stone-200 dark:border-stone-800 shadow-md">
                            <img 
                              src={widget.imageUrl} 
                              alt={widget.title || "Section visual"} 
                              className="w-full max-h-[520px] object-cover" 
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                        {parseTextAndInlineShowcases(widget.content || '', fontClass, sizeClass)}
                      </div>
                    </div>
                  )}

                  {widget.showButton && (
                    <div className="pt-6 text-left">
                      <button
                        onClick={() => {
                          const url = widget.buttonLink || 'catalog';
                          if (url.startsWith('http://') || url.startsWith('https://')) {
                            window.open(url, '_blank', 'noopener,noreferrer');
                          } else {
                            setView(url);
                          }
                        }}
                        className="px-6 py-3.5 text-white rounded-2xl font-black text-xs hover:bg-opacity-95 shadow-lg active:scale-95 transition-all cursor-pointer inline-block tracking-wider uppercase"
                        style={{ backgroundColor: brandSettings?.primaryColor || '#D97706' }}
                      >
                        {widget.buttonText || 'Click Here'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          }
          if (widget.type === 'download') {
            return (
              <div key={widget.id || i} className="max-w-4xl mx-auto px-4 sm:px-6 my-6">
                <DownloadAssetWidget
                  widget={widget}
                  isDark={isDark}
                  brandSettings={brandSettings}
                />
              </div>
            );
          }
          if (widget.type === 'newsletter' || widget.type === 'signup') {
            return (
              <NewsletterSignupWidget
                key={widget.id || i}
                widget={widget}
                user={user}
                addCredits={addCredits}
                brandPrimaryColor={brandSettings?.primaryColor}
                brandSecondaryColor={brandSettings?.secondaryColor}
                onNavigate={(dest) => setView(dest)}
              />
            );
          }
          if (widget.type === 'carousel') {
            const slides = widget.slides || [];
            return (
              <CarouselSection 
                key={widget.id || i} 
                title={widget.title} 
                subtitle={widget.subtitle} 
                slides={slides} 
                onCtaClick={(link: string) => setView(link)} 
                primaryColor={brandSettings?.primaryColor} 
              />
            );
          }
          if (widget.type === 'testimonials') {
            const reviews = widget.reviews || [];
            return (
              <div key={widget.id || i} className="bg-brand-bg dark:bg-stone-900 py-20 px-4 border-b border-gray-100/50 dark:border-stone-800 transition-colors duration-300">
                <div className="max-w-7xl mx-auto">
                  {(widget.title || widget.subtitle) && (
                    <div className="text-center mb-16 animate-fadeIn">
                      {widget.title && <h2 className="text-4xl font-heading font-black mb-4 text-gray-950 dark:text-stone-100">{widget.title}</h2>}
                      {widget.subtitle && <p className="text-gray-500 dark:text-stone-400 max-w-xl mx-auto text-base sm:text-lg leading-relaxed">{widget.subtitle}</p>}
                    </div>
                  )}

                  <div className="grid md:grid-cols-3 gap-8">
                    {reviews.map((rev: any, rIdx: number) => (
                      <motion.div 
                        key={rIdx}
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        whileHover={{ y: -6 }}
                        transition={{ duration: 0.5, delay: rIdx * 0.1 }}
                        className="bg-white dark:bg-stone-950 p-8 rounded-[2.5rem] border border-gray-100 dark:border-stone-800 flex flex-col justify-between shadow-sm relative group transition-colors duration-300"
                      >
                        {/* Quote icon watermark */}
                        <div className="absolute top-4 right-6 text-gray-100/30 dark:text-stone-800 select-none text-7xl font-serif leading-none group-hover:text-gray-100 dark:group-hover:text-stone-700 transition-colors">”</div>
                        
                        <div className="space-y-4 relative z-10 text-left">
                          <div className="flex text-amber-400 gap-1">
                            {Array.from({ length: rev.rating || 5 }).map((_, st) => (
                              <Star key={st} size={16} fill="currentColor" className="text-amber-400 shrink-0" />
                            ))}
                          </div>
                          <p className="text-gray-650 dark:text-stone-300 text-gray-600 leading-relaxed text-[15px] italic">
                            "{rev.quote}"
                          </p>
                        </div>

                        <div className="flex items-center gap-4 mt-8 pt-6 border-t border-gray-150 dark:border-stone-800 pt-4 relative z-10 text-left">
                          {rev.avatarUrl ? (
                            <img src={rev.avatarUrl} className="w-12 h-12 rounded-full object-cover shrink-0 border-2 border-white dark:border-stone-700 shadow shadow-gray-100" alt={rev.author} />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-stone-800 shrink-0 flex items-center justify-center text-gray-400 dark:text-stone-400 font-bold">
                              {rev.author?.slice(0, 1)}
                            </div>
                          )}
                          <div className="leading-tight">
                            <span className="font-bold block text-gray-900 dark:text-stone-100 text-sm">{rev.author}</span>
                            <span className="text-xs text-gray-400 dark:text-stone-400 block">{rev.role || 'Verified Buyer'}</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          if (widget.type === 'google_reviews') {
            const maxCount = widget.maxReviewsToShow || 6;

            const effectiveSettings = {
              ...googleReviewsSettings,
              totalReviewCount: googleReviews.length,
              showcaseTitle: widget.title || googleReviewsSettings.showcaseTitle,
              showcaseSubtitle: widget.subtitle || googleReviewsSettings.showcaseSubtitle
            };

            return (
              <div key={widget.id || i} className="w-full">
                <GoogleReviewsSection 
                  reviews={googleReviews}
                  settings={effectiveSettings}
                  onOpenModal={() => setIsGoogleReviewsModalOpen(true)}
                  isAdmin={isAdmin}
                  onOpenAdminManager={handleOpenAdminReviews}
                  layoutVariant={widget.googleReviewsLayout || 'cards'}
                  showRatingSummary={widget.showRatingSummary !== false}
                  showReviewButton={widget.showReviewButton !== false}
                  badgeText={widget.badgeText || 'Google Customer Reviews'}
                  maxReviewsToShow={maxCount}
                  filterFeaturedOnly={widget.filterFeaturedOnly || false}
                />
              </div>
            );
          }

          if (widget.type === 'faq') {
            const faqs = widget.faqs || [];
            return (
              <div key={widget.id || i} className="bg-white py-20 px-6 border-b border-gray-100/50">
                <div className="max-w-4xl mx-auto">
                  {(widget.title || widget.subtitle) && (
                    <div className="text-center mb-12 animate-fadeIn">
                      {widget.title && <h2 className="text-3xl font-heading font-black mb-4 text-gray-950">{widget.title}</h2>}
                      {widget.subtitle && <p className="text-gray-500 text-base leading-relaxed">{widget.subtitle}</p>}
                    </div>
                  )}
                  <div className="space-y-4">
                    {faqs.map((faq: any, fIdx: number) => (
                      <motion.div
                        key={fIdx}
                        initial={{ opacity: 0, y: 15 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: fIdx * 0.05 }}
                        className="bg-gray-50/50 border border-gray-100/80 rounded-2xl p-6 text-left"
                      >
                        <h4 className="text-base font-bold text-gray-900 flex items-center gap-3">
                          <span className="text-emerald-500">🛡️</span>
                          {faq.question}
                        </h4>
                        <p className="text-sm text-gray-600 mt-2 leading-relaxed pl-8 border-l-2 border-emerald-100">
                          {faq.answer}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          if (widget.type === 'stats') {
            const stats = widget.stats || [];
            return (
              <div key={widget.id || i} className="bg-amber-50/20 py-20 px-6 border-b border-gray-100/50">
                <div className="max-w-7xl mx-auto">
                  {(widget.title || widget.subtitle) && (
                    <div className="text-center mb-12 animate-fadeIn">
                      {widget.title && <h2 className="text-3xl font-heading font-black mb-4 text-gray-950">{widget.title}</h2>}
                      {widget.subtitle && <p className="text-gray-500 text-base leading-relaxed">{widget.subtitle}</p>}
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {stats.map((st: any, sIdx: number) => (
                      <motion.div
                        key={sIdx}
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: sIdx * 0.1 }}
                        className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-xs flex flex-col items-center text-center"
                      >
                        <span className="text-4xl mb-4 block filter drop-shadow-sm">{st.icon || '🏆'}</span>
                        <span className="text-4xl font-black font-heading text-amber-600 block tracking-tight">{st.value}</span>
                        <span className="text-sm font-semibold text-gray-500 block mt-2">{st.label}</span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          if (widget.type === 'showcase') {
            const mode = widget.showcaseMode || 'synced_product';
            
            // 1. Relic mode (Classic Legacy View)
            if (mode === 'relic') {
              return (
                <div key={widget.id || i} className="bg-white py-20 px-6 border-b border-gray-100/50">
                  <div className="max-w-5xl mx-auto animate-fadeIn">
                    <div className="grid md:grid-cols-2 gap-12 items-center bg-cyan-50/10 rounded-[3rem] border border-cyan-100/50 p-8 md:p-12 text-left">
                      <div className="space-y-6">
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 bg-cyan-100 text-cyan-800 rounded-full text-xs font-black uppercase tracking-wider font-mono">
                            {widget.rarity || 'Legendary Item'}
                          </span>
                          <span className="text-xs text-gray-400 font-mono font-bold">Item Lvl {widget.itemLevel || 85}</span>
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-heading font-black text-gray-950 leading-tight">
                          {widget.title}
                        </h2>
                        <p className="text-gray-650 leading-relaxed text-base">
                          {widget.subtitle}
                        </p>
                        
                        <div className="space-y-2">
                          <span className="block text-[10px] font-black uppercase text-cyan-600 tracking-widest font-mono">Mythic Attributes</span>
                          <div className="flex flex-wrap gap-2">
                            {(widget.attributes || []).map((attr: string, aIdx: number) => (
                              <span key={aIdx} className="bg-cyan-50/50 border border-cyan-100/30 text-cyan-900 text-xs px-3 py-1.5 rounded-xl font-bold font-mono">
                                {attr}
                              </span>
                            ))}
                          </div>
                        </div>

                        {widget.durability && (
                          <div className="text-xs text-gray-400 font-mono font-bold">
                            Durability: <span className="text-emerald-500">{widget.durability}</span>
                          </div>
                        )}
                      </div>

                      <div className="relative">
                        {widget.imageUrl ? (
                          <img 
                            src={widget.imageUrl} 
                            className="w-full h-[350px] object-cover rounded-[2.5rem] border border-gray-100 shadow-xl rotate-1 hover:rotate-0 transition-transform duration-300" 
                            alt="Showcase Drop"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-[350px] bg-slate-100 rounded-[2.5rem] border flex items-center justify-center text-4xl">🛡️</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            // 2. Synced Single Product mode
            if (mode === 'synced_product') {
              const product = liveProducts.find(p => p.id === widget.productId);
              
              // Extract sizes and colors
              const productSizes = product?.variants ? Array.from(new Set(product.variants.map(v => v.size).filter(Boolean))) : [];
              const productColors = product?.variants ? Array.from(new Set(product.variants.map(v => v.color).filter(Boolean))) : [];

              const selectedSize = selectedWidgetSizes[widget.id] || productSizes[0] || '';
              const selectedColor = selectedWidgetColors[widget.id] || productColors[0] || '';

              const activeVariant = product?.variants?.find(v => 
                (!productSizes.length || v.size === selectedSize) && 
                (!productColors.length || v.color === selectedColor)
              ) || product?.variants?.[0];

              const title = widget.title || product?.name || 'Mythic Store Item';
              const imgUrl = activeVariant?.image_url || widget.imageUrl || product?.thumbnail_url || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=400';
              const price = activeVariant?.price || '24.99';

              const handlePurchase = () => {
                if (product) {
                  addToCart(product, activeVariant);
                  setView('checkout');
                }
              };

              return (
                <div key={widget.id || i} className="bg-white py-16 px-6 border-b border-gray-150">
                  <div className="max-w-5xl mx-auto animate-fadeIn">
                    <div className="grid md:grid-cols-2 gap-12 items-center bg-stone-50 rounded-[2.5rem] border border-stone-200/60 p-8 md:p-12 text-left shadow-xs">
                      {/* Product Visual */}
                      <div className="relative flex justify-center">
                        <img 
                          src={imgUrl} 
                          className="w-full max-h-[380px] object-cover rounded-3xl border border-stone-200 shadow-lg bg-white" 
                          alt={title}
                          referrerPolicy="no-referrer"
                        />
                        {widget.customBadge && (
                          <span className="absolute top-4 left-4 px-3 py-1.5 bg-amber-500 text-stone-950 text-[10px] font-black uppercase tracking-wider font-mono rounded-full shadow-md animate-pulse">
                            ✨ {widget.customBadge}
                          </span>
                        )}
                      </div>

                      {/* Product Content & Buying Controls */}
                      <div className="space-y-6">
                        <div className="space-y-2">
                          <span className="text-[10px] font-black uppercase text-cyan-600 tracking-widest font-mono">EXCLUSIVE GEAR SPOTLIGHT</span>
                          <h2 className="text-3xl sm:text-4xl font-heading font-black text-stone-900 leading-tight">
                            {title}
                          </h2>
                          <div className="flex items-baseline gap-2 hidden">
                            <span className="hidden text-2xl font-black text-cyan-700 font-mono">${price}</span>
                            <span className="hidden text-xs text-stone-400 line-through">$39.99</span>
                          </div>
                        </div>

                        <p className="text-stone-600 leading-relaxed text-sm">
                          {widget.subtitle || product?.description || 'Forged with precision and premium fabrics, this limited-edition release features rich visual fidelity and a soft fit. Highly durable and battle-tested.'}
                        </p>

                        {/* Interactive Variant Selection */}
                        {widget.showVariants !== false && product?.variants && product.variants.length > 0 && (
                          <div className="space-y-4 pt-2 border-t border-stone-200/50">
                            {/* Sizes */}
                            {productSizes.length > 0 && (
                              <div className="space-y-2">
                                <span className="block text-[10px] font-black uppercase text-stone-400 tracking-widest font-mono">Select Size</span>
                                <div className="flex flex-wrap gap-1.5">
                                  {productSizes.map(sz => {
                                    const isSelected = selectedSize === sz;
                                    return (
                                      <button
                                        key={sz}
                                        onClick={() => setSelectedWidgetSizes(prev => ({ ...prev, [widget.id]: sz }))}
                                        className={cn(
                                          "px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer",
                                          isSelected
                                            ? "border-cyan-600 bg-cyan-500 text-white shadow-xs"
                                            : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                                        )}
                                      >
                                        {sz}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Colors */}
                            {productColors.length > 0 && (
                              <div className="space-y-2">
                                <span className="block text-[10px] font-black uppercase text-stone-400 tracking-widest font-mono">Select Color</span>
                                <div className="flex flex-wrap gap-2">
                                  {productColors.map(col => {
                                    const isSelected = selectedColor === col;
                                    const variantOfColor = product?.variants?.find(v => v.color === col);
                                    return (
                                      <button
                                        key={col}
                                        onClick={() => setSelectedWidgetColors(prev => ({ ...prev, [widget.id]: col }))}
                                        className={cn(
                                          "group relative flex items-center gap-2 pr-3.5 pl-1 py-1 rounded-full border transition-all cursor-pointer",
                                          isSelected
                                            ? "border-cyan-600 bg-cyan-50/50"
                                            : "border-stone-200 bg-white hover:border-stone-400"
                                        )}
                                      >
                                        <div
                                          className="w-6 h-6 rounded-full border border-black/10 shadow-inner flex items-center justify-center"
                                          style={{ backgroundColor: variantOfColor?.color_code || '#ddd' }}
                                        >
                                          {isSelected && <Check size={10} className="text-white drop-shadow-md" />}
                                        </div>
                                        <span className="text-xs font-bold text-stone-700">{col}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Promo / Discount code callout */}
                        {widget.discountCode && (
                          <div className="bg-red-50 border border-red-100 p-3 rounded-2xl flex items-center justify-between">
                            <div className="space-y-0.5">
                              <span className="block text-[8px] font-black uppercase text-red-400 font-mono">Special Promotion</span>
                              <span className="text-xs font-bold text-red-800">Use promo code at checkout</span>
                            </div>
                            <span className="px-3 py-1.5 bg-red-100 text-red-700 rounded-xl font-black font-mono text-xs uppercase tracking-wider border border-red-200">
                              {widget.discountCode}
                            </span>
                          </div>
                        )}

                        {/* Buying Action Button */}
                        {widget.showBuyButton !== false && (
                          <div className="pt-2">
                            <button
                              onClick={handlePurchase}
                              className="w-full md:w-auto px-8 py-4 bg-cyan-600 hover:bg-cyan-700 text-white font-black text-xs uppercase tracking-wider rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer flex items-center justify-center gap-2"
                            >
                              <ShoppingBag size={14} />
                              {widget.buyButtonText || 'Buy Now & Checkout'}
                            </button>
                            <p className="text-[10px] text-stone-400 font-mono mt-2">🔒 Secure checkout synced directly to our official merchandise registry.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            // 3. Collection Grid mode
            if (mode === 'collection') {
              const category = widget.collectionId || 'All';
              const disabledIds = getLocalDisabledProductIds();
              const hiddenIds = getLocalHiddenProductIds();
              
              const filtered = liveProducts.filter(product => {
                const pIdStr = String(product?.id).trim();
                if (disabledIds.includes(pIdStr) || hiddenIds.includes(pIdStr)) return false;
                const name = (product?.name || '').toLowerCase();
                if (category === 'All') return true;
                if (category === 'Guild Masters') {
                  return !name.includes('youth') && !name.includes('kids') && !name.includes('toddler') && !name.includes('baby') && !name.includes('onesie');
                } else if (category === 'Apprentices') {
                  return name.includes('youth') || name.includes('kids');
                } else if (category === 'Initiates') {
                  return name.includes('toddler');
                } else if (category === 'Newborn Halflings') {
                  return name.includes('baby') || name.includes('onesie');
                } else if (category === 'Loot & Artifacts') {
                  return name.includes('tote') || name.includes('cap') || name.includes('mug') || name.includes('bag');
                }
                return true;
              });

              const displayList = filtered.slice(0, 3); // Showcase the top 3 items in a beautiful grid row

              return (
                <div key={widget.id || i} className="bg-white py-20 px-6 border-b border-gray-150">
                  <div className="max-w-5xl mx-auto animate-fadeIn text-left space-y-8">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                      <div className="space-y-2">
                        <span className="text-[10px] font-black uppercase text-cyan-600 tracking-widest font-mono">OFFICIAL CATALOG COLLECTION</span>
                        <h2 className="text-3xl font-heading font-black text-stone-900 leading-tight">
                          {widget.title || `Epic Collection: ${category}`}
                        </h2>
                        <p className="text-stone-500 max-w-xl text-sm leading-relaxed">
                          Explore premium-grade guild loot and officially sanctioned artifacts curated from our catalog. Direct global shipping.
                        </p>
                      </div>

                      {widget.discountCode && (
                        <div className="bg-amber-50 border border-amber-200 px-4 py-2.5 rounded-2xl flex items-center gap-3 shrink-0 self-start md:self-auto">
                          <span className="text-[10px] font-black uppercase text-amber-700 tracking-wider font-mono">Use Code:</span>
                          <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded font-black font-mono text-xs">
                            {widget.discountCode}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="grid sm:grid-cols-3 gap-6 pt-4">
                      {displayList.map(prod => {
                        const defaultPrice = prod.variants?.[0]?.price || '24.99';
                        return (
                          <div key={prod.id} className="group relative bg-stone-50 border border-stone-200 rounded-3xl p-4 flex flex-col justify-between hover:shadow-md transition-all">
                            <div>
                              <div className="relative aspect-square rounded-2xl overflow-hidden border border-stone-200 bg-white mb-4">
                                <img 
                                  src={prod.thumbnail_url} 
                                  alt={prod.name} 
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                              <h4 className="font-heading font-black text-stone-900 text-sm group-hover:text-cyan-700 transition-colors line-clamp-1">{prod.name}</h4>
                              <p className="text-[11px] text-stone-500 font-mono font-bold mt-1">{formatCurrency(Number(defaultPrice) || 24.99)}</p>
                            </div>

                            {widget.showBuyButton !== false && (
                              <button
                                onClick={() => {
                                  addToCart(prod, prod.variants?.[0]);
                                  setView('checkout');
                                }}
                                className="w-full mt-4 py-2.5 bg-stone-900 text-white rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-cyan-600 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                              >
                                <ShoppingBag size={12} />
                                {widget.buyButtonText || 'Buy Now'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            }
          }

          if (widget.type === 'timeline') {
            const events = widget.events || [];
            return (
              <div key={widget.id || i} className="bg-white py-20 px-6 border-b border-gray-100/50">
                <div className="max-w-4xl mx-auto">
                  {(widget.title || widget.subtitle) && (
                    <div className="text-center mb-16 animate-fadeIn">
                      {widget.title && <h2 className="text-3xl font-heading font-black mb-4 text-gray-950">{widget.title}</h2>}
                      {widget.subtitle && <p className="text-gray-500 text-base leading-relaxed">{widget.subtitle}</p>}
                    </div>
                  )}
                  <div className="relative border-l-2 border-violet-100 pl-8 ml-4 space-y-12 text-left">
                    {events.map((ev: any, eIdx: number) => (
                      <motion.div
                        key={eIdx}
                        initial={{ opacity: 0, x: -30 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: eIdx * 0.1 }}
                        className="relative"
                      >
                        {/* Dot */}
                        <div className="absolute -left-[41px] top-1.5 w-6 h-6 rounded-full bg-violet-100 border-4 border-white ring-2 ring-violet-500 flex items-center justify-center" />
                        <span className="text-sm font-black font-mono text-violet-600 block mb-1">{ev.year}</span>
                        <h3 className="text-lg font-black text-gray-950 mb-2">{ev.title}</h3>
                        <p className="text-gray-650 text-gray-650 leading-relaxed text-sm max-w-2xl">{ev.desc}</p>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            );
          }
          if (widget.type === 'form') {
            return (
              <div key={widget.id || i} className="max-w-4xl mx-auto px-4 sm:px-6 my-8 text-left">
                <FormWidgetRenderer widget={widget} pageId={view} />
              </div>
            );
          }
          if (widget.type === 'party_kit') {
            return (
              <div key={widget.id || i} className="py-8 px-4 sm:px-6 max-w-7xl mx-auto">
                <PartyAdventureKitBuilder
                  products={liveProducts}
                  onAddToCart={addToCart}
                  onAddMultipleToCart={addMultipleToCart}
                  onSelectProduct={(pId) => setWishlistProductId(pId)}
                  onOpenCart={() => setIsCartOpen(true)}
                  standalone={false}
                />
              </div>
            );
          }
          if (widget.type === 'launch_gate') {
            return (
              <div key={widget.id || i} className="py-8 px-4 sm:px-6">
                <LaunchEarlyAccessGate
                  pageId={view || 'launch'}
                  pageTitle={widget.title || 'Exclusive Founder Launch'}
                  headline={widget.title}
                  subtitle={widget.subtitle}
                  partnerBadge={widget.partnerBadge || 'Exclusive Guild Founder Release'}
                  embersReward={widget.bonusPoints || 50}
                  onUnlocked={() => {
                    setEarlyAccessUnlockedPages(prev => new Set(prev).add(view));
                    setToastNotification("🎉 Early access unlocked! $5.00 Store Credit credited to your account.");
                  }}
                />
              </div>
            );
          }
          return null;
        })}
      </div>
    );
  };

  const isAuthSubdomain = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const h = window.location.hostname.toLowerCase();
    return h.startsWith('auth.') || h.includes('auth.fantasyforge.pro');
  }, []);

  const pageSeo = useMemo(() => {
    const activePost = view === 'blog-post' && selectedBlogPostId
      ? SEED_POSTS.find(p => String(p.id) === String(selectedBlogPostId) || String((p as any).slug) === String(selectedBlogPostId))
      : undefined;
    return getPageSeo(view, {
      post: activePost,
      landingPage: currentLandingPage,
      secretLink: activeSecretLink,
      path: typeof window !== 'undefined' ? window.location.pathname : undefined
    });
  }, [view, selectedBlogPostId, currentLandingPage, activeSecretLink]);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col">
      {/* React 19 Document Metadata per page (BlogPostView renders its own self-referencing PageSEO) */}
      {!(view === 'blog-post' && selectedBlogPostId) && (
        <PageSEO 
          title={pageSeo.title}
          description={pageSeo.description}
          ogTitle={pageSeo.ogTitle}
          ogDescription={pageSeo.ogDescription}
          ogImage={pageSeo.ogImage}
          canonical={pageSeo.canonical}
          noindex={isAuthSubdomain || view === 'login' || view === 'signup' || view === 'signin' || view === 'register'}
        />
      )}
      {/* Dynamic Returning Visitor Banner Perk */}
      {!isLandingDistractionFree && returningSession?.isReturning && (
        <div className="bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-slate-950 py-2 px-4 text-center text-xs font-black shadow-sm relative z-50 flex items-center justify-center gap-2 border-b border-amber-600/20">
          <span className="bg-slate-950 text-amber-400 px-2.5 py-0.5 rounded-full text-[10px] uppercase font-mono tracking-wider shadow-xs">
            Welcome Back Adventurer!
          </span>
          <span>
            Special Returning Member Perk: Save 15% on your next forge order with code <strong className="underline underline-offset-2">RETURN15</strong>!
          </span>
        </div>
      )}

      {isQuotaExceeded && !quotaNoticeDismissed && (
        <div className="bg-amber-950/95 border-b border-amber-600/50 text-amber-200 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-3 sticky top-0 z-50 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="bg-amber-600/30 text-amber-300 font-semibold px-2 py-0.5 rounded text-[11px] uppercase tracking-wider border border-amber-500/40 flex items-center gap-1">
              ⚡ Free Daily Quota Exceeded
            </span>
            <span>
              Firestore free tier daily read quota has been reached for this project. The forge is safely operating from local cache and in-memory storage. Quota automatically resets tomorrow.
            </span>
            <a
              href="https://console.firebase.google.com/project/high-aggregator-nf4nj/firestore/databases/ai-studio-fantasyforge-2c7181cd-5a50-4df3-aef9-584360338b02/data?openUpgradeDialog=true"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 hover:text-amber-100 underline font-medium ml-1 inline-flex items-center gap-1"
            >
              Upgrade Database / Enable Billing &rarr;
            </a>
          </div>
          <button
            onClick={() => setQuotaNoticeDismissed(true)}
            className="text-amber-400 hover:text-amber-200 text-xs px-2 py-0.5 rounded bg-amber-900/50 hover:bg-amber-900/80 border border-amber-700/50 transition-colors ml-auto cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {!isLandingDistractionFree && (
        <>
          <Navbar 
            currentView={view} 
            cartCount={cart.reduce((sum, item) => sum + (item.quantity || 1), 0)}
            unlockedSecretLinks={unlockedSecretLinks}
            onOpenSecretGateModal={() => setIsSecretRuneGateOpen(true)}
            activeAffiliateCode={storedAffiliateCode}
            onOpenAffiliateCodeModal={() => setIsAffiliateCodeModalOpen(true)}
            onNavigate={(v) => {
              if (v === 'cart') setIsCartOpen(true);
              else if (v === 'wishlist') setIsWishlistOpen(true);
              else {
                if (view === 'landing') {
                  try { window.history.pushState({}, '', '/'); } catch (_) {}
                }
                setView(v);
              }
            }} 
          />

          {/* Secret Link VIP Access Banner */}
          <SecretAccessBanner 
            unlockedLinks={unlockedSecretLinks}
            onNavigateToExclusive={() => setView('secret_link')}
            onLockLink={(tok) => handleLockSecretLink(tok)}
          />
        </>
      )}

      <main className="flex-1 w-full max-w-full overflow-x-hidden">
        {view === '404' ? (
          <NotFoundPage 
            onNavigateHome={() => { try { window.history.pushState({}, '', '/'); } catch (_) {} setView('home'); }} 
            onNavigateCatalog={() => { try { window.history.pushState({}, '', '/catalog'); } catch (_) {} setView('catalog'); }} 
          />
        ) : view === 'landing' ? (
          <div className={cn("w-full max-w-full overflow-x-hidden", !currentLandingPage?.hideNavbar && "pt-16")}>
            {currentLandingPage ? (
              (() => {
                if (isCurrentLandingExpired) {
                  return (
                    <div className="min-h-[65vh] flex flex-col items-center justify-center p-8 text-center">
                      <div className="max-w-lg w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-[2rem] p-8 sm:p-10 shadow-sm space-y-5">
                        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                          <Clock size={32} />
                        </div>
                        <div className="space-y-2">
                          <span className="inline-block px-3 py-1 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-[10px] font-mono font-bold uppercase tracking-widest">
                            Launch Window Closed
                          </span>
                          <h2 className="text-2xl font-black font-heading text-stone-900 dark:text-stone-100">
                            This Launch Page Has Ended
                          </h2>
                          <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed">
                            The limited-time campaign <strong className="text-stone-700 dark:text-stone-200">{currentLandingPage.name}</strong> expired on{' '}
                            <span className="font-mono font-semibold text-stone-700 dark:text-stone-300">
                              {formatLaunchExpirationLabel(currentLandingPage.launchExpiresAt || (currentLandingPage as any).expiresAt)}
                            </span>{' '}
                            and is no longer available.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                          <button
                            onClick={() => {
                              try { window.history.pushState({}, '', '/'); } catch (_) {}
                              setView('home');
                            }}
                            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm cursor-pointer transition-colors"
                          >
                            Return to Storefront Home
                          </button>
                          <button
                            onClick={() => {
                              try { window.history.pushState({}, '', '/catalog'); } catch (_) {}
                              setView('catalog');
                            }}
                            className="px-5 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-bold text-sm cursor-pointer transition-colors"
                          >
                            Browse Shop Armory
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                const isLaunch = Boolean(
                  currentLandingPage.isLaunchPage || 
                  currentLandingPage.earlyAccessEnabled || 
                  currentLandingPage.id === 'exclusive-launch' || 
                  currentLandingPage.slug === 'exclusive-launch' ||
                  currentLandingPage.id === 'capitalism-launch' || 
                  currentLandingPage.slug === 'capitalism-launch'
                );
                const isUnlocked = !isLaunch || 
                  isPageEarlyAccessUnlocked(currentLandingPage.id, user?.email || profile?.email) || 
                  earlyAccessUnlockedPages.has(currentLandingPage.id);

                if (isLaunch && !isUnlocked) {
                  return (
                    <LaunchEarlyAccessGate
                      pageId={currentLandingPage.id}
                      pageTitle={currentLandingPage.name}
                      headline={currentLandingPage.earlyAccessHeadline}
                      subtitle={currentLandingPage.earlyAccessSubtitle}
                      launchDate={currentLandingPage.launchDate}
                      embersReward={currentLandingPage.earlyAccessRewardEmbers || 50}
                      partnerBadge={currentLandingPage.partnerBadge}
                      onUnlocked={() => {
                        setEarlyAccessUnlockedPages(prev => new Set(prev).add(currentLandingPage.id));
                        setToastNotification("🎉 Early access unlocked! $5.00 Store Credit credited to your account.");
                      }}
                    />
                  );
                }

                return (
                  <>
                    {/* VIP Early Access Announcement Bar if this is a launch page */}
                    {isLaunch && (
                      <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 border-b border-amber-500/30 text-stone-200 py-2.5 px-4 text-xs flex flex-wrap items-center justify-between gap-3 shadow-inner">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                          <span className="font-bold text-white font-heading">VIP Early Access Active:</span>
                          <span className="text-amber-300">You're viewing this launch page early + $5.00 Store Credit (50 Forge Embers) credited! (10 Embers = $1.00 credit)</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[11px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30 font-bold">VIP Code: VIPLAUNCH</span>
                          <button onClick={() => setView('account')} className="text-stone-400 hover:text-white underline text-[11px] cursor-pointer">View Forge Embers →</button>
                        </div>
                      </div>
                    )}

                    {currentLandingPage.hideNavbar && (
                      <div className="bg-stone-900/90 backdrop-blur-md text-stone-300 py-2.5 px-4 text-xs font-mono flex items-center justify-between border-b border-stone-800 sticky top-0 z-40">
                        <div className="flex items-center gap-2">
                          {brandSettings?.logoUrl ? (
                            <LogoImage src={brandSettings.logoUrl} className="h-5 object-contain" />
                          ) : (
                            <span className="font-bold text-amber-500 font-heading">{brandSettings?.companyName || 'Fantasy Forge'}</span>
                          )}
                          <span className="text-stone-600">•</span>
                          <span className="text-amber-400 font-semibold">{currentLandingPage.name}</span>
                        </div>
                        <button
                          onClick={() => {
                            try { window.history.pushState({}, '', '/'); } catch (_) {}
                            setView('home');
                          }}
                          className="text-stone-400 hover:text-white transition-colors cursor-pointer flex items-center gap-1 font-sans text-xs"
                        >
                          Storefront Home →
                        </button>
                      </div>
                    )}
                    {renderBuilderWidgets(currentLandingPage.sections || [])}
                  </>
                );
              })()
            ) : (
              <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-4">
                  <Rocket size={32} />
                </div>
                <h2 className="text-2xl font-black font-heading text-stone-900 dark:text-stone-100 mb-2">Landing Page Not Found</h2>
                <p className="text-stone-500 dark:text-stone-400 max-w-md text-sm mb-6">
                  The requested landing page <code className="font-mono bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 rounded text-amber-600">/landing/{landingSlug || ''}</code> could not be found or has moved.
                </p>
                <button
                  onClick={() => {
                    window.history.pushState({}, '', '/');
                    setView('home');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-sm cursor-pointer transition-colors"
                >
                  Return to Storefront Home
                </button>
              </div>
            )}
          </div>
        ) : allStorePages.length > 0 && !['gallery', 'catalog', 'seasonal', 'themed', 'themed_showcase', 'blog', 'blog-post', 'account', 'admin', 'finance', 'affiliate', 'affiliates', 'checkout', 'shipping', 'shipping-dashboard', 'signup', 'register', 'login', 'signin', 'customizer', 'design', 'party-kit', 'adventure-kit', 'build-a-kit', 'party-bundles', 'builder', 'site-builder', 'page-builder'].includes(view) && allStorePages.some((page: any) => (page.id === view || page.slug === view) && Array.isArray(page.sections) && page.sections.length > 0) ? (
          <div className="pt-16 w-full max-w-full overflow-x-hidden">
            {(() => {
              const currentPage = allStorePages.find((page: any) => page.id === view || page.slug === view);
              if (currentPage && isLaunchPageExpired(currentPage, launchClockMs)) {
                return (
                  <div className="min-h-[65vh] flex flex-col items-center justify-center p-8 text-center">
                    <div className="max-w-lg w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-[2rem] p-8 sm:p-10 shadow-sm space-y-5">
                      <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                        <Clock size={32} />
                      </div>
                      <div className="space-y-2">
                        <span className="inline-block px-3 py-1 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-[10px] font-mono font-bold uppercase tracking-widest">
                          Launch Window Closed
                        </span>
                        <h2 className="text-2xl font-black font-heading text-stone-900 dark:text-stone-100">
                          This Launch Page Has Ended
                        </h2>
                        <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed">
                          The limited-time campaign <strong className="text-stone-700 dark:text-stone-200">{currentPage.name}</strong> expired on{' '}
                          <span className="font-mono font-semibold text-stone-700 dark:text-stone-300">
                            {formatLaunchExpirationLabel(currentPage.launchExpiresAt || (currentPage as any).expiresAt)}
                          </span>{' '}
                          and is no longer available.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          onClick={() => {
                            try { window.history.pushState({}, '', '/'); } catch (_) {}
                            setView('home');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm cursor-pointer transition-colors"
                        >
                          Return to Storefront Home
                        </button>
                        <button
                          onClick={() => {
                            try { window.history.pushState({}, '', '/catalog'); } catch (_) {}
                            setView('catalog');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-bold text-sm cursor-pointer transition-colors"
                        >
                          Browse Shop Armory
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }
              if (currentPage && currentPage.isSecret && isPageExclusiveLocked(currentPage, unlockedSecretLinks)) {
                return (
                  <SecretRuneGateModal 
                    isOpen={true} 
                    isFullPageGate={true}
                    targetName={currentPage.name}
                    allLinks={allSecretLinks}
                    onClose={() => setView('catalog')}
                    onUnlockSuccess={(link) => handleUnlockSecretLink(link)}
                  />
                );
              }
              const isLaunch = Boolean(currentPage?.isLaunchPage || currentPage?.earlyAccessEnabled || currentPage?.id === 'capitalism-launch' || currentPage?.slug === 'capitalism-launch');
              const isUnlocked = !isLaunch || (currentPage && isPageEarlyAccessUnlocked(currentPage.id, user?.email || profile?.email)) || (currentPage && earlyAccessUnlockedPages.has(currentPage.id));

              if (isLaunch && !isUnlocked && currentPage) {
                return (
                  <LaunchEarlyAccessGate
                    pageId={currentPage.id}
                    pageTitle={currentPage.name}
                    headline={currentPage.earlyAccessHeadline}
                    subtitle={currentPage.earlyAccessSubtitle}
                    launchDate={currentPage.launchDate}
                    embersReward={currentPage.earlyAccessRewardEmbers || 50}
                    partnerBadge={currentPage.partnerBadge}
                    onUnlocked={() => {
                      setEarlyAccessUnlockedPages(prev => new Set(prev).add(currentPage.id));
                      setToastNotification("🎉 Early access unlocked! $5.00 Store Credit credited to your account.");
                    }}
                  />
                );
              }

              return (
                <>
                  {isLaunch && (
                    <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 border-b border-amber-500/30 text-stone-200 py-2.5 px-4 text-xs flex flex-wrap items-center justify-between gap-3 shadow-inner">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                        <span className="font-bold text-white font-heading">VIP Early Access Active:</span>
                        <span className="text-amber-300">You're viewing this launch page early + $5.00 Store Credit (50 Forge Embers) credited! (10 Embers = $1.00 credit)</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[11px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30 font-bold">VIP Code: CAPITALISM50</span>
                        <button onClick={() => setView('account')} className="text-stone-400 hover:text-white underline text-[11px] cursor-pointer">View Forge Embers →</button>
                      </div>
                    </div>
                  )}
                  {renderBuilderWidgets(currentPage?.sections || [])}
                </>
              );
            })()}
          </div>
        ) : (
          <ModuleErrorBoundary fallbackTitle="Guild Realm Navigation">
          <React.Suspense fallback={<ViewLoadingFallback />}>
            {view === 'home' && (
              <div className="pt-16 w-full max-w-full overflow-x-hidden">
                {/* 1. Hero Section */}
                <HeroCarousel
                  widget={{
                    id: 'home-hero',
                    type: 'hero',
                    title: "You didn't outgrow the hobby. You outgrew the merch.",
                    subtitle: "Original fantasy art on tees and hoodies, in your choice of fit, with youth sizes for the next generation of players. Designed by a DM who wears and washes every piece.",
                    buttonText: "Shop Party Packs",
                    buttonLink: "party-kit",
                    layoutStyle: "carousel-fullbleed",
                    imageUrl: brandSettings?.heroBannerUrl || heroImage || "https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?q=80&w=1200&auto=format&fit=crop",
                  }}
                  brandSettings={brandSettings}
                  onNavigate={(link) => setView((link || 'catalog') as any)}
                />

                {/* 2. Bento Section */}
                <div className="relative overflow-hidden py-20 px-4 bg-gradient-to-b from-[#181512] via-[#1f1a16] to-[#161311] dark:from-[#120f0d] dark:via-[#181411] dark:to-[#0f0c0a] text-stone-100 border-y border-amber-900/40">
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(245,158,11,0.14),transparent)] pointer-events-none" />
                  <div className="relative max-w-7xl mx-auto text-center z-10">
                    <h2 className="text-3xl sm:text-5xl font-heading font-black mb-4 text-white tracking-tight">
                      Why Guilds Choose the Forge
                    </h2>
                    <p className="text-stone-300 max-w-2xl mx-auto text-base sm:text-lg mb-14 leading-relaxed font-sans">
                      Crafting premium custom-printed gears directly using masterwork blacksmith forging.
                    </p>
                    <div className="grid md:grid-cols-3 gap-6 sm:gap-8 mt-6">
                      {[
                        { 
                          title: "Dungeon Durable", 
                          subtitle: "Using high-grade thick textiles designed to withstand wild monster crawls.", 
                          icon: "🛡️"
                        },
                        { 
                          title: "Party Sizing", 
                          subtitle: "Easily register and select sizes for full adventurer parties from newborn halflings to giants.", 
                          icon: "🧙‍♂️"
                        },
                        { 
                          title: "Fast Teleport Delivery", 
                          subtitle: "Ethically custom printed, packed, and delivered worldwide in record time.", 
                          icon: "⚡"
                        }
                      ].map((col: any, cIdx: number) => (
                        <motion.div 
                          key={cIdx}
                          whileHover={{ y: -8 }}
                          className="relative p-8 rounded-3xl bg-[#26201b]/90 border border-amber-900/40 hover:border-amber-500/60 text-center h-full flex flex-col items-center justify-between shadow-xl shadow-black/30 backdrop-blur-xs transition-all duration-300 group"
                        >
                          <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
                          <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-3xl mb-6 shadow-inner group-hover:scale-110 transition-transform duration-300">
                            {col.icon}
                          </div>
                          <h3 className="text-xl font-heading font-black mb-3 text-amber-100">{col.title}</h3>
                          <p className="text-stone-300 leading-relaxed text-sm sm:text-base mb-6">{col.subtitle}</p>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3. Catalog Section */}
                {(() => {
                  const homeLayout = allStorePages.find((p: any) => p.id === 'home');
                  const homeCatalogWidget = homeLayout?.sections?.find((s: any) => s.type === 'catalog');
                  const curatedIds = Array.isArray(homeCatalogWidget?.curatedProductIds) 
                    ? homeCatalogWidget.curatedProductIds 
                    : [];
                  const curationMode = homeCatalogWidget?.curationMode || (curatedIds.length > 0 ? 'curated' : 'all');

                  return (
                    <Catalog 
                      onAddToCart={addToCart} 
                      onAddMultipleToCart={addMultipleToCart} 
                      products={liveProducts} 
                      curatedProductIds={curatedIds}
                      curationMode={curationMode}
                      unlockedSecretLinks={unlockedSecretLinks}
                      isHomePage={true}
                      onViewAll={() => setView('catalog')}
                    />
                  );
                })()}

                {/* 4. Legendary Artifacts Gallery */}
                <div className="bg-white dark:bg-stone-900 py-16 sm:py-20 px-4 overflow-hidden">
                  <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 sm:mb-12 gap-6">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs uppercase font-black tracking-widest text-brand-primary">Tabletop Style & Community</span>
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-heading font-black mb-3 text-gray-900 dark:text-stone-100">The <span className="text-amber-600 dark:text-amber-400">Legendary Artifacts</span> Gallery</h2>
                        <p className="text-gray-500 dark:text-stone-400 max-w-lg text-base sm:text-lg">Browse custom-forged apparel and gear styled by fellow adventurers in the realm. Tag us to be featured!</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center bg-stone-100 dark:bg-stone-800/80 p-1 rounded-2xl border border-stone-200 dark:border-stone-700/60 shadow-inner">
                          <button
                            type="button"
                            id="home-gallery-grid-toggle"
                            onClick={() => setHomeGalleryLayout('grid')}
                            className={cn(
                              "flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-bold transition-all cursor-pointer",
                              homeGalleryLayout === 'grid'
                                ? "bg-white dark:bg-stone-900 text-brand-primary dark:text-amber-400 shadow-sm font-black"
                                : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"
                            )}
                            title="Switch to 4-Column Balanced Grid"
                          >
                            <LayoutGrid size={15} />
                            <span className="text-[11px] uppercase tracking-wider">Grid</span>
                          </button>

                          <button
                            type="button"
                            id="home-gallery-carousel-toggle"
                            onClick={() => setHomeGalleryLayout('carousel')}
                            className={cn(
                              "flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-bold transition-all cursor-pointer",
                              homeGalleryLayout === 'carousel'
                                ? "bg-white dark:bg-stone-900 text-brand-primary dark:text-amber-400 shadow-sm font-black"
                                : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200"
                            )}
                            title="Switch to Horizontal Swipe Carousel Track"
                          >
                            <Layers size={15} />
                            <span className="text-[11px] uppercase tracking-wider">Carousel</span>
                          </button>
                        </div>

                        {homeGalleryLayout === 'carousel' && (
                          <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800/80 p-1 rounded-2xl border border-stone-200 dark:border-stone-700/60">
                            <button
                              type="button"
                              onClick={() => {
                                if (homeGalleryScrollRef.current) {
                                  homeGalleryScrollRef.current.scrollBy({ left: -360, behavior: 'smooth' });
                                }
                              }}
                              className="p-1.5 sm:p-2 text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-white dark:hover:bg-stone-900 rounded-xl transition-all cursor-pointer"
                              title="Scroll Left"
                              aria-label="Previous artifacts"
                            >
                              <ChevronLeft size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (homeGalleryScrollRef.current) {
                                  homeGalleryScrollRef.current.scrollBy({ left: 360, behavior: 'smooth' });
                                }
                              }}
                              className="p-1.5 sm:p-2 text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-white dark:hover:bg-stone-900 rounded-xl transition-all cursor-pointer"
                              title="Scroll Right"
                              aria-label="Next artifacts"
                            >
                              <ChevronRight size={16} />
                            </button>
                          </div>
                        )}

                        <button 
                          id="home-submit-artifact-btn"
                          onClick={() => setIsShareModalOpen(true)}
                          className="bg-brand-primary hover:bg-brand-primary/95 text-white px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl font-bold hover:scale-105 active:scale-95 transition-all shadow-lg shadow-brand-primary/25 cursor-pointer flex items-center gap-2"
                        >
                          <Flame size={16} />
                          <span>Submit Guild Artifact</span>
                        </button>
                      </div>
                    </div>

                    {/* Live Sandbox Moderation Center */}
                    {submissions.filter(s => s.status === 'pending').length > 0 && isAdmin && (
                      <motion.div 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-gradient-to-r from-teal-50 to-emerald-50/50 border border-teal-100 p-6 rounded-[32px] mb-12"
                      >
                        <div className="flex items-center gap-2.5 mb-4">
                          <div className="p-2 bg-teal-500 rounded-xl text-white">
                            <Shield size={18} />
                          </div>
                          <div>
                            <h3 className="font-heading font-black text-teal-950 text-lg">Moderation Sandbox</h3>
                            <p className="text-xs text-teal-700">Approve photos below to award points and add them live to the gallery.</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {submissions.filter(s => s.status === 'pending').map((sub) => (
                            <div key={sub.id} className="bg-white p-4 rounded-2xl border border-teal-100/50 flex gap-4 items-center">
                              <img src={sub.imageUrl} className="w-20 h-20 rounded-xl object-cover border border-gray-100" />
                              <div className="flex-1 min-w-0">
                                <span className="text-[10px] uppercase font-black tracking-wider text-teal-600">Tagged: {sub.productName}</span>
                                <h4 className="text-sm font-black text-gray-900 truncate">"{sub.caption}"</h4>
                                <p className="text-xs text-gray-400 mt-1">Submitted by {sub.userDisplayName}</p>
                              </div>
                              <div className="flex gap-2 shrink-0">
                                <button
                                  onClick={async () => {
                                    try {
                                      await updateDoc(doc(db, 'submissions', sub.id), { status: 'approved' });
                                      refreshSubmissions();
                                    } catch (e) {
                                      console.error(e);
                                    }
                                  }}
                                  className="bg-teal-500 text-white p-2.5 rounded-xl hover:bg-teal-600 transition-colors cursor-pointer"
                                  title="Approve Submission"
                                >
                                  <Check size={16} />
                                </button>
                                <button
                                  onClick={async () => {
                                    try {
                                      await deleteDoc(doc(db, 'submissions', sub.id));
                                      refreshSubmissions();
                                    } catch (e) {
                                      console.error(e);
                                    }
                                  }}
                                  className="bg-red-50 text-red-500 p-2.5 rounded-xl hover:bg-red-100 transition-colors cursor-pointer"
                                  title="Delete Submission"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}

                    <div 
                      ref={homeGalleryScrollRef}
                      className={cn(
                        homeGalleryLayout === 'carousel'
                          ? "flex gap-5 overflow-x-auto pb-6 snap-x snap-mandatory no-scrollbar scroll-smooth -mx-4 px-4 sm:mx-0 sm:px-0"
                          : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
                      )}
                      role="list"
                      aria-label="Forge legends community artifact gallery"
                      itemScope 
                      itemType="https://schema.org/ItemList"
                    >
                      {galleryItems.slice(0, 8).map((item, i) => {
                        const framing = {
                          focalX: (item as any).focalX ?? 50,
                          focalY: (item as any).focalY ?? 50,
                          zoom: (item as any).zoom ?? 1,
                          objectFit: (item as any).objectFit || 'cover'
                        };

                        const { baseProduct, printFinish, verified, richAlt } = getGalleryItemMetadata(item);
                        const matchedProd = liveProducts.find(p => {
                          const pName = (p.name || '').toLowerCase().trim();
                          const iName = (item.name || '').toLowerCase().trim();
                          return pName === iName || pName.includes(iName) || iName.includes(pName);
                        });
                        const itemPrice = matchedProd?.price ? Number(matchedProd.price).toFixed(2) : ((item as any).price ? Number((item as any).price).toFixed(2) : "34.00");
                        const itemSlug = (item.name || 'guild-artifact').toLowerCase().replace(/[^a-z0-9]+/g, '-');
                        const productSku = `FFC-FALLBACK-${itemSlug.toUpperCase()}-${i + 1}`;
                        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforge.pro';
                        const itemUrl = matchedProd ? `${origin}/#product-${matchedProd.id}` : `${origin}/gallery#artifact-${itemSlug}`;
                        const itemImageUrl = item.url?.startsWith('http') ? item.url : `${origin}${item.url?.startsWith('/') ? '' : '/'}${item.url || ''}`;

                        return (
                          <motion.article 
                            key={(item as any).id || i}
                            id={`home-gallery-card-2-${i}`}
                            whileHover={{ y: -4 }}
                            transition={{ duration: 0.2 }}
                            onClick={() => setGalleryLightboxIndex(i)}
                            className={cn(
                              "group relative rounded-2xl sm:rounded-3xl overflow-hidden aspect-square border border-stone-200/90 dark:border-stone-800 bg-stone-900 shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col justify-end",
                              homeGalleryLayout === 'carousel' && "min-w-[280px] sm:min-w-[340px] snap-start shrink-0",
                              item.featured && "ring-2 ring-amber-400 border-amber-400/80 shadow-amber-500/10"
                            )}
                            itemProp="itemListElement"
                            itemScope
                            itemType="https://schema.org/Product"
                            title="Click photo to inspect print in full-screen zoom"
                          >
                            <meta itemProp="position" content={String(i + 1)} />
                            <meta itemProp="name" content={`${item.name || 'Fantasy Forge Custom Armor'} - Handcrafted for ${item.userDisplayName || 'Guild Member'}`} />
                            <meta itemProp="image" content={itemImageUrl} />
                            <meta itemProp="description" content={`${item.caption || 'Adventurer custom design showcase'} - Custom printed on ${baseProduct} with ${printFinish}`} />
                            <meta itemProp="sku" content={productSku} />
                            <meta itemProp="material" content={baseProduct} />
                            <div itemProp="brand" itemScope itemType="https://schema.org/Brand" className="hidden">
                              <meta itemProp="name" content="Fantasy Forge Creations" />
                            </div>
                            <div itemProp="offers" itemScope itemType="https://schema.org/Offer" className="hidden">
                              <meta itemProp="priceCurrency" content="USD" />
                              <meta itemProp="price" content={itemPrice} />
                              <meta itemProp="availability" content="https://schema.org/InStock" />
                              <meta itemProp="itemCondition" content="https://schema.org/NewCondition" />
                              <meta itemProp="url" content={itemUrl} />
                              <div itemProp="seller" itemScope itemType="https://schema.org/Organization">
                                <meta itemProp="name" content="Fantasy Forge Creations" />
                              </div>
                            </div>
                            <div itemProp="aggregateRating" itemScope itemType="https://schema.org/AggregateRating" className="hidden">
                              <meta itemProp="ratingValue" content="5.0" />
                              <meta itemProp="reviewCount" content="48" />
                              <meta itemProp="bestRating" content="5" />
                              <meta itemProp="worstRating" content="1" />
                            </div>

                            <div className="absolute top-3.5 left-3.5 z-20 flex flex-col items-start gap-1.5 pointer-events-none">
                              {item.featured && (
                                <div className="bg-amber-400 text-stone-950 px-2.5 py-1 rounded-full shadow-md flex items-center gap-1 text-[10px] font-black uppercase tracking-wider">
                                  <Star size={11} fill="currentColor" />
                                  <span>Featured</span>
                                </div>
                              )}
                              {(() => {
                                const finishBadge = getPrintFinishBadge(printFinish);
                                if (finishBadge.type === 'standard' || finishBadge.type === 'dtf' || finishBadge.shortLabel.toLowerCase().includes('dtf') || finishBadge.label.toLowerCase().includes('dtf')) {
                                  return null;
                                }
                                return (
                                  <div 
                                    className={cn(
                                      "px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider backdrop-blur-md border shadow-md flex items-center gap-1.5 transition-transform group-hover:scale-105",
                                      finishBadge.badgeClass
                                    )}
                                    title={finishBadge.description}
                                  >
                                    {finishBadge.icon === 'sparkles' && <Sparkles size={11} className="shrink-0 animate-pulse" />}
                                    {finishBadge.icon === 'zap' && <Zap size={11} className="shrink-0" />}
                                    {finishBadge.icon === 'shield' && <Shield size={11} className="shrink-0" />}
                                    {finishBadge.icon === 'flame' && <Flame size={11} className="shrink-0" />}
                                    <span>{finishBadge.shortLabel}</span>
                                  </div>
                                );
                              })()}
                            </div>

                            <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 z-20">
                              {verified && (
                                <div className="bg-stone-950/85 backdrop-blur-md text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full shadow-md flex items-center gap-1 text-[9px] font-black uppercase tracking-wider pointer-events-none">
                                  <ShieldCheck size={11} className="text-emerald-400" />
                                  <span>Verified Order</span>
                                </div>
                              )}
                              <button
                                id={`home-gallery-ig-btn-2-${i}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedInstagramItem(item);
                                }}
                                className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all cursor-pointer border border-white/30 backdrop-blur-sm group/ig"
                                title="Share to Instagram (Pre-filled caption generator)"
                                aria-label="Share this artifact to Instagram"
                              >
                                <Instagram size={13} className="group-hover/ig:rotate-6 transition-transform" />
                              </button>
                            </div>

                            <figure className="absolute inset-0 w-full h-full overflow-hidden m-0">
                              <div
                                className="w-full h-full"
                                style={{
                                  transformOrigin: `${framing.focalX}% ${framing.focalY}%`,
                                  transform: framing.zoom && framing.zoom !== 1 ? `scale(${framing.zoom})` : undefined
                                }}
                              >
                                {framing.objectFit === 'contain' && (
                                  <img
                                    src={item.url}
                                    className="w-full h-full object-cover blur-xl opacity-35 scale-110 pointer-events-none absolute inset-0"
                                    alt=""
                                    aria-hidden="true"
                                  />
                                )}
                                <img 
                                  src={item.url} 
                                  className={cn(
                                    "w-full h-full transition-transform duration-700 ease-out",
                                    framing.objectFit === 'contain' 
                                      ? "object-contain relative z-1" 
                                      : "object-cover group-hover:scale-105"
                                  )}
                                  style={{
                                    objectPosition: `${framing.focalX}% ${framing.focalY}%`
                                  }}
                                  alt={richAlt} 
                                  referrerPolicy="no-referrer" 
                                  itemProp="image"
                                />
                              </div>
                            </figure>

                            <figcaption className="relative z-10 p-4 sm:p-5 bg-gradient-to-t from-stone-950/95 via-stone-950/70 to-transparent text-white transition-opacity duration-300">
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  {item.userPhotoURL && (
                                    <img 
                                      src={item.userPhotoURL} 
                                      className="w-5 h-5 rounded-full border border-white/50 object-cover shrink-0" 
                                      alt={item.userDisplayName || 'Guild Hero'} 
                                    />
                                  )}
                                  <span className="text-white/90 text-[10px] font-black uppercase tracking-wider truncate">
                                    {item.userDisplayName || 'Guild Member'}
                                  </span>
                                </div>
                                <span className="text-[9px] font-bold text-emerald-400/90 flex items-center gap-1 shrink-0">
                                  <ShieldCheck size={10} />
                                  <span className="hidden sm:inline">Verified</span>
                                </span>
                              </div>

                              <div className="text-[10px] font-bold text-amber-300/95 flex items-center gap-1.5 truncate mb-1">
                                <span className="truncate">{item.name || 'Custom Forge Artifact'}</span>
                                <span className="text-white/30">•</span>
                                <span className="text-stone-300 font-medium text-[9px] truncate">{printFinish}</span>
                              </div>

                              <p className="text-stone-100 text-xs font-semibold italic line-clamp-2 leading-snug font-serif mb-2.5">
                                "{item.caption || item.name}"
                              </p>

                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-[11px]">
                                <span className="text-amber-300 font-bold flex items-center gap-1 group-hover:text-amber-200 transition-colors">
                                  <ZoomIn size={12} />
                                  Inspect Print
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenGalleryProduct(item);
                                  }}
                                  className="bg-amber-400 hover:bg-amber-300 text-stone-950 font-black px-2.5 py-1 rounded-lg text-[10px] uppercase tracking-wider shadow-sm flex items-center gap-1 transition-all cursor-pointer hover:scale-105 active:scale-95"
                                  title="Open customizer to forge this armor"
                                >
                                  <span>Shop Armor</span>
                                  <ArrowRight size={10} />
                                </button>
                              </div>
                            </figcaption>
                          </motion.article>
                        );
                      })}
                    </div>

                    {galleryItems.length > 8 && (
                      <div className="text-center mt-16">
                        <button
                          onClick={() => setView('gallery')}
                          className="inline-flex items-center gap-2 bg-gray-900 text-white hover:bg-brand-soft font-bold text-sm px-8 py-3.5 rounded-xl hover:scale-103 transition-transform shadow-lg shadow-gray-900/10 cursor-pointer"
                        >
                          <span>Explore Full Gallery ({galleryItems.length} Memories)</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 5. Guild FAQ Codex Section */}
                <div className="bg-stone-950 text-stone-100 py-16 px-4 border-t border-amber-500/20">
                  <div className="max-w-7xl mx-auto">
                    <GuildFaqCodex onNavigate={setView} />
                  </div>
                </div>

                {/* 6. Any Additional Custom Page Builder Widgets */}
                {(() => {
                  const homeLayout = allStorePages.find((p: any) => p.id === 'home');
                  const EXCLUDED_HOME_TYPES = [
                    'hero', 'bento', 'catalog', 'gallery', 'faq', 'codex', 'faq-codex'
                  ];
                  const customWidgets = (homeLayout?.sections || []).filter((s: any) => {
                    if (!s) return false;
                    const typeLower = String(s.type || '').toLowerCase().trim();
                    const idLower = String(s.id || '').toLowerCase().trim();
                    if (idLower.startsWith('home-')) return false;
                    return !EXCLUDED_HOME_TYPES.includes(typeLower);
                  });
                  if (customWidgets.length > 0) {
                    return renderBuilderWidgets(customWidgets);
                  }
                  return null;
                })()}
              </div>
            )}

            {(view === 'party-kit' || view === 'adventure-kit' || view === 'build-a-kit' || view === 'party-bundles' || view === 'customizer' || view === 'design') && (
              <div className="pt-24 min-h-screen bg-stone-950 text-stone-100">
                <PartyAdventureKitBuilder 
                  standalone={true}
                  products={liveProducts}
                  onAddToCart={addToCart}
                  onAddMultipleToCart={addMultipleToCart}
                  onSelectProduct={(id) => setWishlistProductId(id)}
                  onOpenCart={() => setIsCartOpen(true)}
                />
              </div>
            )}

            {(view === 'contact' || view === 'contact-us') && (
              <div
                className="pt-28 pb-20 min-h-screen bg-stone-950 text-stone-100"
                itemScope
                itemType="https://schema.org/ContactPage"
              >
                <script
                  type="application/ld+json"
                  dangerouslySetInnerHTML={{ __html: JSON.stringify(buildContactPageJsonLd('https://fantasyforge.pro')) }}
                />
                <div className="max-w-5xl mx-auto px-4 sm:px-6 mb-12">
                  <div className="text-center max-w-3xl mx-auto mb-10">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-widest mb-4">
                      <Mail size={14} />
                      <span>Guild Dispatch &amp; Customer Support</span>
                    </div>
                    <h1 itemProp="name" className="text-3xl sm:text-4xl md:text-5xl font-black font-heading tracking-tight text-white mb-4">
                      Contact Fantasy Forge Creations Guild Support
                    </h1>
                    <p itemProp="description" className="text-stone-300 text-sm sm:text-base leading-relaxed">
                      Have a question about your tabletop RPG apparel order, garment sizing measurements, custom Party Adventure Kits, or our 30-Day Guild Happiness Guarantee? Our guild support scribes respond to all adventurer inquiries within 24 hours, Monday through Friday (9:00 AM – 6:00 PM EST).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                    <div className="p-6 rounded-2xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-4">
                        <Mail size={20} />
                      </div>
                      <h2 className="text-lg font-bold font-heading text-white mb-2">
                        Order &amp; Sizing Support
                      </h2>
                      <p className="text-stone-400 text-xs leading-relaxed mb-4">
                        Need help choosing between unisex, relaxed, or youth sizes, updating a shipping address, or requesting a free size exchange under our 30-Day Guild Happiness Guarantee?
                      </p>
                      <a
                        href="mailto:support@fantasyforge.pro"
                        className="inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300 font-bold text-xs underline underline-offset-4"
                      >
                        support@fantasyforge.pro
                      </a>
                    </div>

                    <div className="p-6 rounded-2xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-4">
                        <ShieldCheck size={20} />
                      </div>
                      <h2 className="text-lg font-bold font-heading text-white mb-2">
                        Custom Campaign &amp; Wholesale Gear
                      </h2>
                      <p className="text-stone-400 text-xs leading-relaxed mb-4">
                        Outfitting an entire D&amp;D campaign group, game store, convention crew, or streaming guild? Reach out to our master smiths for bulk party kit pricing and custom crest options.
                      </p>
                      <a
                        href="mailto:guildmaster@fantasyforge.pro"
                        className="inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300 font-bold text-xs underline underline-offset-4"
                      >
                        guildmaster@fantasyforge.pro
                      </a>
                    </div>

                    <div className="p-6 rounded-2xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-4">
                        <Clock size={20} />
                      </div>
                      <h2 className="text-lg font-bold font-heading text-white mb-2">
                        Courier Tracking &amp; Dispatch Hours
                      </h2>
                      <p className="text-stone-400 text-xs leading-relaxed mb-4">
                        Orders are custom printed on 100% Airlume combed and ring-spun cotton and dispatched within 1–3 business days. Track active shipments or manage your Family Sizing Vault anytime.
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setView('shipping-dashboard')}
                          className="text-amber-400 hover:text-amber-300 font-bold text-xs underline underline-offset-4 cursor-pointer"
                        >
                          Track Your Order →
                        </button>
                        <button
                          type="button"
                          onClick={() => setView('account')}
                          className="text-stone-300 hover:text-white font-bold text-xs underline underline-offset-4 cursor-pointer"
                        >
                          Guild Account Portal →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <GuildFaqCodex
                  standalone={false}
                  onNavigate={setView}
                />
              </div>
            )}

            {(view === 'faq' || view === 'codex' || view === 'faq-codex' || view === 'help') && (
              <div className="pt-24 min-h-screen bg-stone-950 text-stone-100">
                <GuildFaqCodex 
                  standalone={true}
                  onNavigate={setView}
                />
              </div>
            )}
            
            {view === 'gallery' && (
              <GalleryPage 
                galleryItems={galleryItems} 
                availableProducts={liveProducts} 
                onBack={() => setView('home')} 
                onItemClick={handleOpenGalleryProduct}
                onUploadClick={() => setIsShareModalOpen(true)}
                onRefresh={refreshSubmissions}
              />
            )}

            {(view === 'seasonal' || view === 'themed' || view === 'themed_showcase' || view === 'halloween' || view === 'christmas' || view === 'thanksgiving') && (
              <ThemedShowcase 
                onAddToCart={addToCart} 
                onNavigateToShop={() => setView('catalog')}
                catalogProducts={liveProducts}
                initialThemeId={
                  view === 'halloween' ? 'halloween' : 
                  view === 'thanksgiving' ? 'thanksgiving' : 
                  view === 'christmas' ? 'christmas' : undefined
                }
              />
            )}

            {(view === 'secret_link' || view === 'secret-link' || view === 'secret' || view === 'secret-vault' || view === 'vip-vault') && (
              <SecretLinkShowcase 
                activeSecretLink={activeSecretLink}
                unlockedSecretLinks={unlockedSecretLinks}
                allProducts={liveProducts}
                onAddToCart={addToCart}
                onAddMultipleToCart={addMultipleToCart}
                onNavigateToShop={() => setView('catalog')}
                onLockLink={(tok) => handleLockSecretLink(tok)}
                onSelectSecretLink={(link) => setActiveSecretLink(link)}
              />
            )}

            {view === 'young-artists' && (
              <div className="pt-24">
                <React.Suspense fallback={<ViewLoadingFallback />}>
                  <YoungArtistsPage />
                </React.Suspense>
              </div>
            )}

            {view === 'catalog' && (
              <div className="pt-24">
                {(() => {
                  const shopLayout = allStorePages.find((p: any) => p.id === 'catalog');
                  const shopCatalogWidget = shopLayout?.sections?.find((s: any) => s.type === 'catalog');
                  const curatedIds = Array.isArray(shopCatalogWidget?.curatedProductIds)
                    ? shopCatalogWidget.curatedProductIds
                    : [];
                  const curationMode = shopCatalogWidget?.curationMode || (curatedIds.length > 0 ? 'curated' : 'all');

                  return (
                    <Catalog 
                      onAddToCart={addToCart} 
                      onAddMultipleToCart={addMultipleToCart} 
                      products={liveProducts} 
                      curatedProductIds={curatedIds}
                      curationMode={curationMode}
                      unlockedSecretLinks={unlockedSecretLinks} 
                    />
                  );
                })()}
              </div>
            )}

            {(view === 'signup' || view === 'register' || view === 'login' || view === 'signin') && (
              <SignupPage 
                initialMode={(view === 'login' || view === 'signin') ? 'login' : 'signup'} 
                onNavigate={setView} 
                onSuccess={() => setView('account')}
              />
            )}

            {view === 'account' && (
              <AccountPortal 
                onNavigate={setView}
                onSelectPost={(postId) => {
                  setSelectedBlogPostId(postId);
                  setView('blog-post');
                }}
              />
            )}

            {(view === 'shipping-dashboard' || view === 'shipping' || view === 'shipping_dashboard') && (
              <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 pt-24 sm:pt-28 md:pt-32 pb-16 sm:pb-20 text-stone-900 dark:text-stone-100 transition-colors duration-200">
                <ShippingDashboard 
                  onClose={() => setView('account')} 
                  onNavigate={setView} 
                />
              </div>
            )}

            {view === 'affiliate-landing' && affiliateLandingCode && (
              <React.Suspense fallback={<ViewLoadingFallback />}>
                <div className="pt-16 min-h-screen bg-[#110f0d]">
                  <AffiliateLandingPage
                    affiliateCode={affiliateLandingCode}
                    onAddToCart={addToCart}
                    liveProducts={liveProducts}
                    onNavigate={setView}
                    onOpenCodeModal={() => setIsAffiliateCodeModalOpen(true)}
                  />
                </div>
              </React.Suspense>
            )}

            {(view === 'affiliate' || view === 'affiliates') && (
              <React.Suspense fallback={<ViewLoadingFallback />}>
                <AffiliateDashboard 
                  onNavigate={setView}
                  liveProducts={liveProducts}
                />
              </React.Suspense>
            )}

            {view === 'admin' && (isAdmin || authLoading) && (
              <div className="pt-24 min-h-screen bg-brand-bg dark:bg-stone-950 text-stone-900 dark:text-stone-100 transition-colors duration-200">
                {!isAdmin && authLoading ? (
                  <ViewLoadingFallback />
                ) : (
                  <ModuleErrorBoundary fallbackTitle="Admin Console Module">
                    <React.Suspense fallback={<ViewLoadingFallback />}>
                      <AdminConsole 
                        submissions={submissions} 
                        onRefresh={refreshSubmissions} 
                        availableProducts={liveProducts} 
                        onRefreshProducts={refreshProducts}
                        gelatoError={gelatoSyncError}
                        printifyError={printifySyncError}
                        onNavigate={(v: string, params?: any) => {
                          if (params?.secretLink) {
                            setActiveSecretLink(params.secretLink);
                          }
                          if (params?.token) {
                            saveUnlockedSessionToken(params.token);
                            setUnlockedSecretTokens(getUnlockedSessionTokens());
                          }
                          setView(v);
                        }}
                        brandSettings={brandSettings}
                        onUpdateBranding={refreshBranding}
                        pageLayouts={pageLayouts}
                        initialTab={adminInitialTab}
                      />
                    </React.Suspense>
                  </ModuleErrorBoundary>
                )}
              </div>
            )}

            {(view === 'builder' || view === 'site-builder' || view === 'page-builder') && (
              <div className="pt-24 w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 pb-16">
                <div className="flex items-center justify-between mb-6 bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black shadow-sm">
                      ⚒️
                    </div>
                    <div>
                      <h2 className="text-xl font-black font-heading text-stone-900 dark:text-stone-100">Site & Page Builder</h2>
                      <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">Design storefront pages, theme styles, and draft blog chronicles</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setView('catalog')}
                      className="px-4 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      Storefront
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => setView('admin')}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm"
                      >
                        Admin Dashboard
                      </button>
                    )}
                  </div>
                </div>
                <PageBuilder 
                  initialBuilderMode={selectedBlogPostId ? 'posts' : 'pages'}
                  initialBlogPostId={selectedBlogPostId}
                  onNavigateToPost={(postId) => {
                    setSelectedBlogPostId(postId);
                    setView('blog-post');
                  }}
                  onNavigateHome={() => setView('catalog')}
                />
              </div>
            )}

            {view === 'blog' && (
              <BlogPage 
                initialCategory={blogCategoryFilter}
                initialTag={blogTagFilter}
                onCategoryChange={(cat) => setBlogCategoryFilter(cat)}
                onTagChange={(tag) => setBlogTagFilter(tag)}
                onNavigateHome={() => setView('catalog')}
                isAdmin={isAdmin}
                onSelectPost={(postId) => {
                  setSelectedBlogPostId(postId);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setView('blog-post');
                }}
                onEditPost={isAdmin ? (postId) => {
                  setSelectedBlogPostId(postId);
                  setView('builder');
                } : undefined}
              />
            )}

            {view === 'blog-post' && selectedBlogPostId && (
              <BlogPostViewWrapper 
                postId={selectedBlogPostId} 
                onBack={() => setView('blog')} 
                onEditPost={isAdmin ? (postId) => {
                  setSelectedBlogPostId(postId);
                  setView('builder');
                } : undefined}
                onSelectPost={(postId) => {
                  setSelectedBlogPostId(postId);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setView('blog-post');
                }}
                onNavigateToPath={(category, tag) => {
                  setBlogCategoryFilter(category);
                  setBlogTagFilter(tag || null);
                  setView('blog');
                }}
                onNavigateHome={() => setView('catalog')}
                renderWidgets={(sections) => renderBuilderWidgets(sections, true)} 
              />
            )}

            {view === 'checkout' && (
              <Checkout 
                cart={cart} 
                onBack={() => setView('catalog')} 
                onSuccess={(orderId) => {
                  setCart([]); // Clear cart
                  setAgentSessionInfo(null);
                  setView('account'); // Detailed order view in account
                }}
                agentSessionInfo={agentSessionInfo}
              />
            )}

            {view === 'privacy' && (
              <div className="pt-28 pb-16 max-w-4xl mx-auto px-4">
                <div className="bg-white dark:bg-stone-900 p-8 md:p-12 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm">
                  <h1 className="text-4xl font-heading font-black mb-6 text-gray-900 dark:text-stone-100">Privacy Policy</h1>
                  <p className="text-gray-500 dark:text-stone-400 mb-6 text-sm">Last Updated: June 10, 2026</p>
                  
                  <div className="prose prose-gray dark:prose-invert space-y-6">
                    <section>
                      <h2 className="text-2xl font-black mb-3 text-gray-800 dark:text-stone-200">1. Our Commitment</h2>
                      <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                        At Fantasy Forge Creations (and your Party Size Vault), we make clothing and equipment sizing effortless and personalized for your entire adventurer guild. Because we specialize in custom guild apparel, your trust and privacy are our top priorities. We will never sell, lease, or distribute your party's personal info or sizes to third parties.
                      </p>
                    </section>
                    
                    <section>
                      <h2 className="text-2xl font-black mb-3 text-gray-800 dark:text-stone-200">2. Sizing Vault & Security</h2>
                      <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                        All customized clothing profiles, sizes, and preferences are secured under industry-standard AES-256 Bit encryption. Sizing databases reside strictly in certified Firebase servers with fine-grained security policies.
                      </p>
                    </section>

                    <section>
                      <h2 className="text-2xl font-black mb-3 text-gray-800 dark:text-stone-200">3. Consent Details</h2>
                      <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                        We ask for explicit consent before utilizing your customized photos in public galleries or matching outfits lists. You have full access to remove, clean, or modify your saved records instantly under your account settings.
                      </p>
                    </section>
                  </div>
                  
                  <button 
                    onClick={() => setView('home')} 
                    className="mt-8 px-6 py-3 bg-brand-primary text-white rounded-xl font-bold hover:scale-105 transition-all text-sm shadow-md cursor-pointer"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            )}

            {view === 'terms' && (
              <div className="pt-28 pb-16 max-w-4xl mx-auto px-4">
                <div className="bg-white dark:bg-stone-900 p-8 md:p-12 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm">
                  <h1 className="text-4xl font-heading font-black mb-6 text-gray-900 dark:text-stone-100">Terms of Service</h1>
                  <p className="text-gray-500 dark:text-stone-400 mb-6 text-sm">Last Updated: June 10, 2026</p>
                  
                  <div className="prose prose-gray dark:prose-invert space-y-6">
                    <section>
                      <h2 className="text-2xl font-black mb-3 text-gray-800 dark:text-stone-200">1. Sizing Profiles & Vault</h2>
                      <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                        Our Family Sizing Vault and account portals are designed for legitimate household use to streamline coordinates and gifting. You agree to provide accurate estimates for top sizes, bottom sizes, pants lengths, and shoe sizes to optimize custom fit recommendations.
                      </p>
                    </section>
                    
                    <section>
                      <h2 className="text-2xl font-black mb-3 text-gray-800 dark:text-stone-200">2. Gallery & Intellectual Property</h2>
                      <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                        When uploading custom pictures to our Shared Smiles galleries, you represent that you own all rights or have parental clearance to post. We retain the right to moderate, hide, or delete photos that do not match our safe, cozy, family values.
                      </p>
                    </section>

                    <section>
                      <h2 className="text-2xl font-black mb-3 text-gray-800 dark:text-stone-200">3. Secure Payments</h2>
                      <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                        Saved payment methods are validated securely via custom token structures with Stripe. Surcharges or failed checkouts will be processed under standard merchant policies.
                      </p>
                    </section>
                  </div>
                  
                  <button 
                    onClick={() => setView('home')} 
                    className="mt-8 px-6 py-3 bg-brand-primary text-white rounded-xl font-bold hover:scale-105 transition-all text-sm shadow-md cursor-pointer"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            )}

            {view === 'story' && (
              <div className="pt-28 pb-16 max-w-4xl mx-auto px-4">
                <div className="bg-white dark:bg-stone-900 p-8 md:p-12 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm">
                  <h1 className="text-4xl font-heading font-black mb-6 text-gray-900 dark:text-stone-100">Our Story</h1>
                  
                  <div className="prose prose-gray dark:prose-invert space-y-6">
                    <p className="text-gray-600 dark:text-stone-300 leading-relaxed text-lg">
                      It first started as a silly debate around the breakfast table: <i>"Wait, did Tommy outgrow his pants already, or are those his older sister's leftovers?"</i>
                    </p>
                    
                    <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                      We realized that tracking sizing configurations for kids, toddlers, partners, and grandmas was a chaotic puzzle. Write-downs got lost, old text threads became obsolete, and online orders resulted in endless returns.
                    </p>

                    <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                      Thus, <strong>Fantasy Forge Creations</strong> was born! We set out not just to make custom guild-themed apparel, super-soft wizarding gears, and cozy winter adventure hoodies, but to construct the ultimate central vault for your legendary crew's matching sizes.
                    </p>

                    <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                      Today, we make party bonding epic, beautifully custom-printed, and absolutely simple. Lock in your party's sizes, share securely with other campaign members, and order custom-forged pieces in just two clicks. Thank you for inviting our crafts into your adventure!
                    </p>
                  </div>
                  
                  <button 
                    onClick={() => setView('home')} 
                    className="mt-8 px-6 py-3 bg-brand-primary text-white rounded-xl font-bold hover:scale-105 transition-all text-sm shadow-md cursor-pointer"
                  >
                    Go Shop Matches
                  </button>
                </div>
              </div>
            )}

            {(view === 'pitch' || view === 'artisan-pitch' || view === 'artisan') && (
              <ArtisanPitchPage onNavigate={setView} />
            )}

            {/* Guild Contact Page & Custom Storefront Pages */}
            {((view === 'contact' || view === 'contact-us' || view === 'pages/contact') || (!['home', 'gallery', 'catalog', 'seasonal', 'themed', 'themed_showcase', 'halloween', 'christmas', 'thanksgiving', 'blog', 'blog-post', 'account', 'admin', 'finance', 'affiliate', 'affiliates', 'affiliate-landing', 'checkout', 'shipping', 'shipping-dashboard', 'shipping_dashboard', 'signup', 'register', 'login', 'signin', 'customizer', 'design', 'party-kit', 'adventure-kit', 'build-a-kit', 'party-bundles', 'faq', 'codex', 'faq-codex', 'help', 'terms', 'privacy', 'story', 'pitch', 'artisan-pitch', 'artisan', 'builder', 'site-builder', 'page-builder', 'landing', 'secret_link', 'secret-link', 'secret', 'secret-vault', 'vip-vault', 'young-artists', '404'].includes(view) && allStorePages.some((p: any) => p.id === view || p.slug === view))) && (
              <div className="pt-24 min-h-screen">
                {(() => {
                  const targetPage = allStorePages.find((p: any) => p.id === view || p.slug === view || ((view === 'contact' || view === 'contact-us' || view === 'pages/contact') && p.id === 'contact'));
                  if (targetPage && isLaunchPageExpired(targetPage, launchClockMs)) {
                    return (
                      <div className="max-w-lg mx-auto px-4 py-12 text-center">
                        <div className="bg-white dark:bg-stone-900 p-8 rounded-[2rem] border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
                          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
                            <Clock size={28} />
                          </div>
                          <h2 className="text-xl font-heading font-black text-stone-900 dark:text-stone-100">This Launch Page Has Ended</h2>
                          <p className="text-stone-500 dark:text-stone-400 text-sm">
                            {targetPage.name} expired on {formatLaunchExpirationLabel(targetPage.launchExpiresAt || (targetPage as any).expiresAt)} and is no longer showing.
                          </p>
                          <button
                            onClick={() => {
                              try { window.history.pushState({}, '', '/'); } catch (_) {}
                              setView('home');
                            }}
                            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm cursor-pointer"
                          >
                            Return to Storefront Home
                          </button>
                        </div>
                      </div>
                    );
                  }
                  if (targetPage && targetPage.sections && targetPage.sections.length > 0) {
                    return renderBuilderWidgets(targetPage.sections, true);
                  }
                  return (
                    <div className="max-w-4xl mx-auto px-4 py-12">
                      <div className="bg-white dark:bg-stone-900 p-8 md:p-12 rounded-[40px] border border-stone-200 dark:border-stone-800 shadow-sm space-y-6">
                        <h1 className="text-3xl font-heading font-black text-stone-900 dark:text-stone-100">
                          {targetPage?.name || (targetPage as any)?.metaTitle || 'Contact Guild Support'}
                        </h1>
                        <p className="text-stone-600 dark:text-stone-300">
                          Need assistance with your armor order, custom guild batching, or sizing questions? Our support paladins respond in under 24 hours.
                        </p>
                        <div className="grid md:grid-cols-2 gap-6 pt-4">
                          <div className="bg-stone-50 dark:bg-stone-800/60 p-6 rounded-2xl border border-stone-200 dark:border-stone-700">
                            <h3 className="font-bold text-amber-500 mb-2">Guild Support Email</h3>
                            <p className="text-sm font-mono text-stone-800 dark:text-stone-200">support@fantasyforge.pro</p>
                          </div>
                          <div className="bg-stone-50 dark:bg-stone-800/60 p-6 rounded-2xl border border-stone-200 dark:border-stone-700">
                            <h3 className="font-bold text-amber-500 mb-2">Guild Support Hotline</h3>
                            <p className="text-sm font-mono text-stone-800 dark:text-stone-200">+1 (800) 555-FORGE</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Graceful Fallback if View is Unknown / Unmatched */}
            {!['home', 'gallery', 'catalog', 'seasonal', 'themed', 'themed_showcase', 'halloween', 'christmas', 'thanksgiving', 'blog', 'blog-post', 'account', 'admin', 'finance', 'affiliate', 'affiliates', 'affiliate-landing', 'checkout', 'shipping', 'shipping-dashboard', 'shipping_dashboard', 'signup', 'register', 'login', 'signin', 'customizer', 'design', 'party-kit', 'adventure-kit', 'build-a-kit', 'party-bundles', 'faq', 'codex', 'faq-codex', 'help', 'terms', 'privacy', 'story', 'pitch', 'artisan-pitch', 'artisan', 'builder', 'site-builder', 'page-builder', 'landing', 'contact', 'contact-us', 'pages/contact', 'secret_link', 'secret-link', 'secret', 'secret-vault', 'vip-vault', 'young-artists'].includes(view) && !allStorePages.some((p: any) => p.id === view || p.slug === view) && (
              <div className="pt-28 pb-16 max-w-xl mx-auto px-4 text-center">
                <div className="bg-white dark:bg-stone-900 p-8 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto text-xl font-bold">
                    ⚔️
                  </div>
                  <h2 className="text-xl font-heading font-black text-stone-900 dark:text-stone-100">Realm Chronicle Uncharted</h2>
                  <p className="text-stone-500 dark:text-stone-400 text-sm">The guild path you requested was not found. Returning you safely to the store.</p>
                  <button
                    onClick={() => {
                      window.history.pushState({}, '', '/');
                      setView('home');
                    }}
                    className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md"
                  >
                    Return to Storefront
                  </button>
                </div>
              </div>
            )}
          </React.Suspense>
          </ModuleErrorBoundary>
        )}
      </main>

      {/* Cart Drawer */}
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-[70] flex flex-col"
            >
              <div className="p-6 border-b flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="text-brand-primary" />
                    <h3 className="text-xl font-heading font-bold">Your Bag ({cart.length})</h3>
                  </div>
                  {user ? (
                    <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-medium mt-1">
                      <Cloud size={12} className={isCartSyncing ? "animate-pulse" : ""} />
                      <span>{isCartSyncing ? "Syncing bag..." : "Synced across your devices"}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-1">
                      <HardDrive size={12} />
                      <span>Saved on this device &bull; Sign in to sync everywhere</span>
                    </div>
                  )}
                </div>
                <button onClick={() => setIsCartOpen(false)} className="p-2 hover:bg-gray-100 rounded-full cursor-pointer">
                  <X />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {cart.length === 0 ? (
                  <div className="text-center py-20">
                    <p className="text-gray-500 mb-4">Your bag is empty!</p>
                    <button 
                      onClick={() => { setIsCartOpen(false); setView('catalog'); }}
                      className="text-brand-primary font-bold underline"
                    >
                      Browse the shop
                    </button>
                  </div>
                ) : (
                  cart.map((item, idx) => (
                    <div key={`${item.id}-${item.selectedVariant?.id || idx}`} className="flex gap-4">
                      <div className="w-20 h-20 bg-gray-100 rounded-xl overflow-hidden shrink-0 flex items-center justify-center">
                        {(item.selectedVariant?.image_url || item.thumbnail_url) ? (
                          <img 
                            src={item.selectedVariant?.image_url || item.thumbnail_url} 
                            alt={item.name} 
                            className="w-full h-full object-cover" 
                          />
                        ) : (
                          <ShoppingBag className="text-gray-300" size={24} />
                        )}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-gray-900">{item.name}</h4>
                        {item.selectedVariant && (
                          <p className="text-xs text-gray-500 font-medium">
                            {item.selectedVariant.size && `Size: ${item.selectedVariant.size}`}
                            {item.selectedVariant.size && item.selectedVariant.color && ' • '}
                            {item.selectedVariant.color && `Color: ${item.selectedVariant.color}`}
                          </p>
                        )}
                        <p className="text-brand-primary font-bold mt-1">{formatCurrency(Number(item.selectedVariant?.price) || 24.99)}</p>
                        <div className="flex items-center gap-3 mt-2">
                          <button 
                            onClick={() => updateQuantity(item.id, -1, item.selectedVariant?.id)}
                            className="w-8 h-8 rounded-lg border flex items-center justify-center hover:bg-gray-50"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="font-bold">{item.quantity}</span>
                          <button 
                            onClick={() => updateQuantity(item.id, 1, item.selectedVariant?.id)}
                            className="w-8 h-8 rounded-lg border flex items-center justify-center hover:bg-gray-50"
                          >
                            <Plus size={14} />
                          </button>
                          <button 
                            onClick={() => removeFromCart(item.id, item.selectedVariant?.id)}
                            className="ml-auto text-red-500 text-sm font-medium hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-6 border-t bg-gray-50 space-y-4">
                  {activeCustomerTagDiscount && (
                    <div className="bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-amber-500/15 border border-amber-400/40 p-3 rounded-2xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-amber-900">
                        <Sparkles size={14} className="text-amber-600 animate-pulse" />
                        <span>{activeCustomerTagDiscount.discountName}</span>
                      </div>
                      <span className="bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-black text-[10px] uppercase shadow-2xs">
                        {activeCustomerTagDiscount.discountPercent}% OFF
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-gray-600 font-medium">Subtotal</span>
                      {activeCustomerTagDiscount && (
                        <p className="text-[11px] text-emerald-600 font-bold">
                          Includes {activeCustomerTagDiscount.discountPercent}% customer tag discount!
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      {activeCustomerTagDiscount ? (
                        <div className="space-y-0.5">
                          <span className="text-sm text-gray-400 line-through mr-2 font-mono font-medium">
                            {formatCurrency(total)}
                          </span>
                          <span className="text-2xl font-heading font-black text-amber-600">
                            {formatCurrency(total * (1 - activeCustomerTagDiscount.discountPercent / 100))}
                          </span>
                        </div>
                      ) : (
                        <span className="text-2xl font-heading font-black">{formatCurrency(total)}</span>
                      )}
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      setIsCartOpen(false);
                      setView('checkout');
                    }}
                    className="w-full py-4 bg-brand-primary text-white rounded-2xl font-bold text-lg shadow-lg shadow-brand-primary/20 hover:scale-[1.02] transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    Checkout
                  </button>
                  <p className="text-center text-xs text-gray-400">
                    Shipping & taxes calculated at checkout
                  </p>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <WishlistDrawer 
        isOpen={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        onSelectProduct={(productId) => setWishlistProductId(productId)}
      />

      {wishlistProductId && (
        <ProductModal 
          productId={wishlistProductId}
          onClose={() => setWishlistProductId(null)}
          onAddToCart={addToCart}
          onAddMultipleToCart={addMultipleToCart}
        />
      )}

      {selectedGalleryProductId && (
        <ProductModal 
          productId={selectedGalleryProductId}
          onClose={() => {
            setSelectedGalleryProductId(null);
            setSelectedGalleryProductColor(null);
          }}
          onAddToCart={addToCart}
          onAddMultipleToCart={addMultipleToCart}
          initialColor={selectedGalleryProductColor || undefined}
        />
      )}

      {/* Secret Target Item Modal (Direct 1-Click Secret Link View) */}
      {secretTargetProductId && (
        <ProductModal 
          productId={secretTargetProductId}
          onClose={() => setSecretTargetProductId(null)}
          onAddToCart={addToCart}
          onAddMultipleToCart={addMultipleToCart}
          allProducts={liveProducts}
        />
      )}

      {/* Secret Passcode / Rune Key Entry Gate Modal */}
      <SecretRuneGateModal 
        isOpen={isSecretRuneGateOpen}
        onClose={() => setIsSecretRuneGateOpen(false)}
        allLinks={allSecretLinks}
        onUnlockSuccess={(link) => handleUnlockSecretLink(link)}
      />

      {/* Guild / Promoter Referral Code Finder & Entry Modal */}
      <AffiliateCodeModal 
        isOpen={isAffiliateCodeModalOpen}
        onClose={() => setIsAffiliateCodeModalOpen(false)}
        currentCode={storedAffiliateCode}
        onApplyCode={(code) => {
          setStoredAffiliateCode(code);
          if (code) {
            setAffiliateLandingCode(code);
            setView('affiliate-landing');
          }
        }}
      />

      <ShareSmileModal 
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        onSubmitSuccess={refreshSubmissions}
        availableProducts={liveProducts}
      />

      {/* Gallery Lightbox Zoom for Print Inspection */}
      <GalleryLightbox
        isOpen={galleryLightboxIndex !== null}
        items={galleryItems}
        initialIndex={galleryLightboxIndex !== null ? galleryLightboxIndex : 0}
        onClose={() => setGalleryLightboxIndex(null)}
        onSelectProduct={handleOpenGalleryProduct}
        onShareInstagram={(item) => setSelectedInstagramItem(item)}
      />

      {/* Instagram Pre-Filled Caption & Sharing Generator */}
      <InstagramCaptionModal
        isOpen={!!selectedInstagramItem}
        onClose={() => setSelectedInstagramItem(null)}
        item={selectedInstagramItem}
      />

      {/* Official Google Customer Reviews Dedicated Modal */}
      <GoogleReviewsModal
        isOpen={isGoogleReviewsModalOpen}
        onClose={() => setIsGoogleReviewsModalOpen(false)}
        reviews={googleReviews}
        settings={googleReviewsSettings}
      />

      {!isLandingHideFooter && (
        <footer 
          style={{
          backgroundColor: brandSettings?.footerBgColor || '#111827',
          color: brandSettings?.footerTextColor || '#f3f4f6'
        }}
        className="py-20 px-4 transition-colors"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-6 cursor-pointer" onClick={() => setView('home')}>
              {brandSettings?.logoUrl ? (
                <LogoImage 
                  src={brandSettings.logoUrl} 
                  alt={brandSettings.companyName || 'Fantasy Forge Creations'} 
                  className="h-10 object-contain"
                />
              ) : (
                <PlayfulLogo 
                  mode="horizontal" 
                  size={54} 
                  dark={!(brandSettings?.footerBgColor && ['#ffffff', '#faf8f0', '#f9fafb', '#f3f4f6'].includes(brandSettings.footerBgColor.toLowerCase()))} 
                />
              )}
            </div>
            <p className="opacity-70 max-w-sm mb-8 text-sm leading-relaxed font-sans font-medium">
              {brandSettings?.footerAboutText || "Legends forged, stories custom-tailored. High-quality heavy custom gears, epic apparel, and custom relics designed for adventurers."}
            </p>
            
            {/* Social Media Links */}
            {(() => {
              const threadsUrl = brandSettings?.footerSocialThreads !== undefined
                ? brandSettings.footerSocialThreads
                : 'https://www.threads.net/@fantasyforge.pro';
              const linkedinUrl = brandSettings?.footerSocialLinkedin !== undefined
                ? brandSettings.footerSocialLinkedin
                : 'https://www.linkedin.com/company/fantasy-forge-creations';
              const hasAnySocial = Boolean(
                brandSettings?.footerSocialFb ||
                brandSettings?.footerSocialInsta ||
                brandSettings?.footerSocialTwitter ||
                brandSettings?.footerSocialYoutube ||
                brandSettings?.footerSocialTiktok ||
                brandSettings?.footerSocialPinterest ||
                threadsUrl ||
                linkedinUrl
              );
              if (!hasAnySocial) return null;
              return (
                <div className="flex items-center gap-3.5 mt-6 flex-wrap">
                  {brandSettings?.footerSocialFb && (
                    <a 
                      href={brandSettings.footerSocialFb} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="Facebook Account"
                      title="Facebook"
                    >
                      <Facebook size={16} />
                    </a>
                  )}
                  {brandSettings?.footerSocialInsta && (
                    <a 
                      href={brandSettings.footerSocialInsta} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="Instagram Account"
                      title="Instagram"
                    >
                      <Instagram size={16} />
                    </a>
                  )}
                  {brandSettings?.footerSocialTwitter && (
                    <a 
                      href={brandSettings.footerSocialTwitter} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="Twitter Account"
                      title="X (Twitter)"
                    >
                      <Twitter size={16} />
                    </a>
                  )}
                  {brandSettings?.footerSocialYoutube && (
                    <a 
                      href={brandSettings.footerSocialYoutube} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="YouTube Channel"
                      title="YouTube"
                    >
                      <Youtube size={16} />
                    </a>
                  )}
                  {brandSettings?.footerSocialTiktok && (
                    <a 
                      href={brandSettings.footerSocialTiktok} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="TikTok Account"
                      title="TikTok"
                    >
                      <Music size={16} />
                    </a>
                  )}
                  {brandSettings?.footerSocialPinterest && (
                    <a 
                      href={brandSettings.footerSocialPinterest} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="Pinterest Account"
                      title="Pinterest"
                    >
                      <Share2 size={16} />
                    </a>
                  )}
                  {threadsUrl && (
                    <a 
                      href={threadsUrl} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="Threads Account"
                      title="Threads"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221Z" />
                      </svg>
                    </a>
                  )}
                  {linkedinUrl && (
                    <a 
                      href={linkedinUrl} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 transition-all hover:scale-110 active:scale-95 text-white"
                      aria-label="LinkedIn Page"
                      title="LinkedIn"
                    >
                      <Linkedin size={16} />
                    </a>
                  )}
                </div>
              );
            })()}
          </div>
          
          {/* Dynamic Customizable Footer Columns */}
          {(brandSettings?.footerColumns || [
            {
              title: 'Shop',
              links: [
                { label: 'New Arrivals', pageId: 'catalog' },
                { label: 'Party Adventure Kit (Mix & Match)', pageId: 'party-kit' },
                { label: 'Matching Sets', pageId: 'catalog' },
                { label: 'Kids Corner', pageId: 'catalog' }
              ]
            },
            {
              title: 'Artisans & Community',
              links: [
                { label: 'Join Guild (100 Free Embers)', pageId: 'signup' },
                { label: 'Artisan Co-Design Pitch', pageId: 'pitch' },
                { label: 'Creator Studio & Royalties', pageId: 'account' },
                { label: 'Affiliate Guild', pageId: 'affiliate' }
              ]
            },
            {
              title: 'Support',
              links: [
                { label: 'Contact Guild Support', pageId: 'contact' },
                { label: 'Google Customer Reviews (4.9 ★)', pageId: 'google-reviews' },
                { label: 'Guild FAQ & Codex', pageId: 'faq' },
                { label: 'Ask Scribe AI (Live Bot)', pageId: 'chat-ai' },
                { label: 'Privacy Policy', pageId: 'privacy' },
                { label: 'Terms of Service', pageId: 'terms' },
                { label: 'Our Story', pageId: 'story' } 
              ]
            }
          ]).map((col: any, cIdx: number) => (
            <div key={cIdx}>
              <h4 className="font-bold mb-6 text-base tracking-wide uppercase font-sans text-inherit opacity-95">{col.title}</h4>
              <ul className="space-y-4 opacity-75 text-sm">
                {(col.links || []).map((link: any, lIdx: number) => (
                  <li key={lIdx}>
                    <button 
                      onClick={() => {
                        if (link.pageId === 'google-reviews') {
                          setIsGoogleReviewsModalOpen(true);
                        } else if (link.pageId === 'chat-ai') {
                          window.dispatchEvent(new CustomEvent('open-forge-scribe-chat'));
                        } else {
                          setView(link.pageId);
                        }
                      }} 
                      className="hover:opacity-100 transition-opacity text-left text-inherit cursor-pointer"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="max-w-7xl mx-auto border-t border-white/10 mt-20 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="opacity-50 text-xs text-inherit">
            {brandSettings?.footerCopyright || `© ${new Date().getFullYear()} Fantasy Forge Creations. All rights reserved.`}
          </p>
          <div className="flex gap-6 opacity-60 text-xs text-inherit items-center">
            <button 
              className="hover:opacity-100 transition-opacity flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium cursor-pointer" 
              onClick={() => setIsSecretRuneGateOpen(true)}
              title="Unlock exclusive items and secret pages with a private rune key or passcode"
            >
              <Key size={12} className="text-amber-400" />
              <span>VIP Secret Access</span>
            </button>
            <button className="hover:opacity-100 transition-opacity cursor-pointer" onClick={() => setView('privacy')}>Privacy</button>
            <button className="hover:opacity-100 transition-opacity cursor-pointer" onClick={() => setView('terms')}>Terms</button>
          </div>
        </div>
      </footer>
      )}

      {/* Floating Global Toast Notification */}
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce">
          <div className="flex items-center gap-2.5 bg-stone-900 border border-amber-500/60 text-white px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold font-heading">
            <Flame size={16} className="text-amber-400 fill-amber-400 animate-pulse shrink-0" />
            <span>{toastNotification}</span>
            <button onClick={() => setToastNotification(null)} className="ml-2 text-stone-400 hover:text-white cursor-pointer">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* High-Converting Guild Lead Capture System (Exit-Intent, Timed Modal & Persistent Floating Perk Badge) */}
      <EmailCaptureSystem suppressed={isUserNewsletterDecisionRecorded} />

      {/* Floating, Movable & Dismissible AI Store Concierge Widget */}
      <React.Suspense fallback={null}>
        <AiChatWidget onNavigate={(pageId) => setView(pageId)} />
      </React.Suspense>
    </div>
  );
}
