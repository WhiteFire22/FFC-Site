import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  GripVertical,
  MoveUp, 
  MoveDown, 
  Save, 
  Settings, 
  Layout, 
  Maximize2, 
  Eye, 
  EyeOff,
  Upload,
  Award, 
  Image as ImageIcon, 
  Type, 
  FileText, 
  ChevronRight,
  Sparkles,
  ShoppingBag,
  Heart,
  Undo2,
  CheckCircle,
  HelpCircle,
  Paintbrush,
  Palette,
  Sliders,
  MessageSquare,
  Star,
  Facebook,
  Instagram,
  Twitter,
  Youtube,
  Music,
  Share2,
  BookOpen,
  Globe,
  Tag,
  AlertCircle,
  Info,
  Check,
  Shield,
  Search,
  Pencil,
  Mail,
  Gift,
  Zap,
  Loader2,
  CheckCircle2,
  Grid,
  List,
  Calendar,
  Clock,
  History,
  Rocket,
  Copy,
  ExternalLink,
  Link2,
  Moon,
  Sun,
  ChevronDown,
  ChevronUp,
  X,
  ClipboardPaste,
  Download,
  Map as MapIcon,
  Camera,
  Wand2,
  ArrowRight,
  Flame,
  Lock,
  Unlock,
  Users
} from 'lucide-react';
import LaunchEarlyAccessGate from './LaunchEarlyAccessGate';
import { isLaunchPageExpired, toDatetimeLocalInput, formatLaunchExpirationLabel } from '../lib/launchEarlyAccess';
import AdminAiPageArchitectModal from './AdminAiPageArchitectModal';
import { getLocalHiddenProductIds } from '../lib/catalogVisibility';
import { useTheme } from '../context/ThemeContext';
import { doc, getDoc, setDoc, collection, getDocs, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { useFirebase } from './FirebaseProvider';
import PlayfulLogo from './PlayfulLogo';
import LogoImage from './LogoImage';
import { cn } from '../lib/utils';
import { compressImage, compressLogoImage, compressFaviconImage } from '../utils/imageCompressor';
import { FAVICON_PRESETS } from '../data/faviconPresets';
import { sanitizePostForFirestore } from '../utils/postSanitizer';
import { Product, FormFieldConfig } from '../types';
import FormWidgetRenderer from './FormWidgetRenderer';
import { getAllEmailTemplates, EmailTemplateConfig } from '../lib/receiptEmailService';
import { DEFAULT_ONE_TIME_CAMPAIGNS, loadOneTimeCampaignsFromFirestore, OneTimeCodeCampaign } from '../lib/oneTimeDiscountCodes';
import { RichTextEditor } from './RichTextEditor';
import SeoAssistantWidget from './SeoAssistantWidget';
import CarouselImageAdjuster, { ImageFramingConfig } from './CarouselImageAdjuster';
import { formatScheduledDate, formatScheduledDateTime, toDatetimeLocalString, getArticleTimingStatus, syncDueScheduledPosts } from '../lib/articleUtils';
import { sanitizeHtml } from '../lib/sanitize';
import { SEED_POSTS } from '../data/seedPosts';
import UploadArticleModal from './UploadArticleModal';
import ChangeCoverImageModal, { CURATED_COVER_PRESETS } from './ChangeCoverImageModal';
import { uploadMediaAsset } from '../lib/mediaStorage';
import { parseAnyArticleInput } from '../utils/jsonArticleParser';
import { 
  loadAllUnifiedPosts, 
  savePostPermanently, 
  savePostsPermanently, 
  deletePostPermanently,
  scanAndRecoverLocalPosts, 
  PERMANENT_VAULT_KEY, 
  LEGACY_POSTS_KEY,
  isWebsitePageItem,
  isFamilyMemberItem,
  WEBSITE_PAGE_IDS
} from '../utils/blogStorage';
import { GoogleGIcon } from './GoogleReviewsModal';
import { 
  GoogleReview, 
  GoogleReviewsSettings, 
  DEFAULT_GOOGLE_REVIEWS_SETTINGS, 
  INITIAL_SEED_GOOGLE_REVIEWS, 
  subscribeGoogleReviews, 
  fetchGoogleReviewsSettings 
} from '../lib/googleReviews';

const DEFAULT_PAGE_OPTIONS = [
  { value: 'catalog', label: 'Shop Catalog (/catalog)' },
  { value: 'contact', label: 'Guild Support & Contact (/pages/contact)' },
  { value: 'young-artists', label: 'Young Artists Collection (/collections/young-artists)' },
  { value: 'party-kit', label: 'Party Adventure Kit Builder (/party-kit)' },
  { value: 'seasonal', label: 'Themed Vault (/seasonal)' },
  { value: 'gallery', label: 'Artifact Gallery (/gallery)' },
  { value: 'blogs', label: 'Guild Chronicles / Blog (/blogs)' },
  { value: 'faq', label: 'FAQ & Quest Codex (/faq)' },
  { value: 'story', label: 'Guild Story / About (/pages/about)' },
  { value: 'affiliate', label: 'Affiliate Program (/join)' },
  { value: 'account', label: 'Account Portal (/account)' },
  { value: 'checkout', label: 'Checkout (/checkout)' },
  { value: 'pitch', label: 'Artisan Wholesale (/pages/pitch)' },
  { value: 'custom', label: 'Custom Page URL or Path...' }
];

interface TargetLinkSelectorProps {
  label?: string;
  value: string;
  onChange: (newValue: string) => void;
  className?: string;
}

function TargetLinkSelector({ label = 'Button Target View / URL', value, onChange, className = '' }: TargetLinkSelectorProps) {
  const currentVal = value || 'catalog';
  const isPreset = DEFAULT_PAGE_OPTIONS.some(opt => opt.value === currentVal && opt.value !== 'custom');
  const [showCustomInput, setShowCustomInput] = useState(!isPreset);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider mb-1 font-mono">
        {label}
      </label>

      <div className="space-y-1.5">
        <select
          value={isPreset && !showCustomInput ? currentVal : 'custom'}
          onChange={(e) => {
            const val = e.target.value;
            if (val === 'custom') {
              setShowCustomInput(true);
              if (isPreset) onChange('/pages/custom');
            } else {
              setShowCustomInput(false);
              onChange(val);
            }
          }}
          className="w-full bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:border-indigo-500 text-stone-900 dark:text-stone-100"
        >
          {DEFAULT_PAGE_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        {(showCustomInput || !isPreset) && (
          <div className="space-y-1 bg-indigo-50/60 dark:bg-indigo-950/40 p-2 rounded-xl border border-indigo-200 dark:border-indigo-900/60">
            <span className="text-[9px] font-mono font-bold text-indigo-700 dark:text-indigo-300 block">
              Fillable Custom URL / Path:
            </span>
            <input
              type="text"
              value={value || ''}
              onChange={(e) => onChange(e.target.value)}
              placeholder="e.g. /products/my-item or https://..."
              className="w-full bg-white dark:bg-stone-900 border border-indigo-200 dark:border-indigo-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        )}
      </div>
    </div>
  );
}

// Widget Types
export interface Widget {
  id: string;
  type: 'hero' | 'gallery' | 'catalog' | 'bento' | 'text' | 'newsletter' | 'carousel' | 'testimonials' | 'faq' | 'stats' | 'showcase' | 'timeline' | 'blogs' | 'download' | 'google_reviews' | 'young_artists' | 'form' | 'launch_gate' | 'party_kit';
  title?: string;
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  imageUrl?: string;
  downloadUrl?: string;
  downloadFileName?: string;
  assetType?: 'battlemap' | 'map' | 'image' | 'handout' | 'artwork' | string;
  resolution?: string;
  fileSize?: string;
  licenseNote?: string;
  gridInfo?: string;
  content?: string;
  layoutStyle?: string;
  // Dynamic settings based on type
  backgroundColor?: string;
  textColor?: string;
  columns?: Array<{ title: string; subtitle: string; icon: string; bg: string }>;
  slides?: Array<{
    imageUrl: string;
    title?: string;
    subtitle?: string;
    buttonText?: string;
    buttonLink?: string;
    focalX?: number;
    focalY?: number;
    zoom?: number;
    objectFit?: 'cover' | 'contain';
    objectPosition?: string;
  }>;
  slideAdjustments?: Array<{
    focalX?: number;
    focalY?: number;
    zoom?: number;
    objectFit?: 'cover' | 'contain';
  }>;
  imageUrls?: string[];
  cycleInterval?: number;
  autoCycle?: boolean;
  reviews?: Array<{ quote: string; author: string; role?: string; rating?: number; avatarUrl?: string }>;
  faqs?: Array<{ question: string; answer: string; expanded?: boolean }>;
  stats?: Array<{ value: string; label: string; icon?: string }>;
  itemLevel?: number;
  durability?: string;
  rarity?: string;
  attributes?: string[];
  events?: Array<{ year: string; title: string; desc: string }>;
  fontFamily?: string;
  fontSize?: string;
  textAlign?: string;
  imagePosition?: string;
  imageAlt?: string;
  seoKeywords?: string;
  metaDescription?: string;
  targetPlacement?: 'all' | 'site_only' | 'blog_only';
  curationMode?: 'all' | 'curated';
  curatedProductIds?: number[];
  curatedPostIds?: string[];
  showcaseMode?: 'relic' | 'synced_product' | 'collection';
  productId?: number;
  collectionId?: string;
  showBuyButton?: boolean;
  showButton?: boolean;
  buyButtonText?: string;
  discountCode?: string;
  customBadge?: string;
  showVariants?: boolean;
  items?: Array<{
    name?: string;
    caption?: string;
    userDisplayName?: string;
    userPhotoURL?: string;
    url: string;
    featured?: boolean;
    focalX?: number;
    focalY?: number;
    zoom?: number;
    objectFit?: 'cover' | 'contain';
    baseProduct?: string;
    printFinish?: string;
    verified?: boolean;
  }>;
  itemAdjustments?: Array<{
    focalX?: number;
    focalY?: number;
    zoom?: number;
    objectFit?: 'cover' | 'contain';
  }>;
  limit?: number;
  googleReviewsLayout?: 'cards' | 'compact' | 'badge';
  showRatingSummary?: boolean;
  showReviewButton?: boolean;
  maxReviewsToShow?: number;
  filterFeaturedOnly?: boolean;
  badgeText?: string;
  cardBackgroundStyle?: 'card' | 'glass' | 'minimal';
  // Form Builder Widget Settings
  formPreset?: string;
  formFields?: FormFieldConfig[];
  formSteps?: string[];
  submitButtonText?: string;
  successMessage?: string;
  webhookUrl?: string;
  notificationEmail?: string;
  assignedEmailTemplateId?: string;
  issueOneTimeCode?: boolean;
  oneTimeCampaignId?: string;
  partnerBadge?: string;
  // Newsletter Widget Customization
  bulletPoints?: Array<{ id?: string; title?: string; text: string; icon?: string }>;
  emailPlaceholder?: string;
  secondaryButtonText?: string;
  secondaryButtonLink?: string;
  disclaimerText?: string;
  rewardBadgeText?: string;
  termsNote?: string;
  showDollarDiscount?: boolean;
  dollarDiscountText?: string;
  showEmbersExplainer?: boolean;
  embersExplainerText?: string;
  bonusPoints?: number;
  namePlaceholder?: string;
  showNameField?: boolean;
}

// Page Layout Type
export interface PageLayout {
  id: string;
  name: string;
  sections: Widget[];
  isCustom?: boolean;
  isHidden?: boolean;
  isLandingPage?: boolean;
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  hideNavbar?: boolean;
  hideFooter?: boolean;
  updatedAt?: string;

  // Launch Page & Early Access Gate
  isLaunchPage?: boolean;
  earlyAccessEnabled?: boolean;
  earlyAccessRewardEmbers?: number;
  launchDate?: string;
  launchExpirationEnabled?: boolean;
  launchExpiresAt?: string;
  earlyAccessHeadline?: string;
  earlyAccessSubtitle?: string;
  partnerBadge?: string;
}

// Brand Settings Type
export interface BrandSettings {
  logoUrl: string | null;
  faviconUrl?: string | null;
  companyName: string;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  contactEmail: string;
  // Header Customize
  headerAnnouncementText?: string;
  headerAnnouncementBg?: string;
  headerAnnouncementTextColor?: string;
  headerBgColor?: string;
  headerTextColor?: string;
  headerSticky?: boolean;
  headerShowReferralCodeButton?: boolean;
  // Footer Customize
  footerBgColor?: string;
  footerTextColor?: string;
  footerAboutText?: string;
  footerSocialFb?: string;
  footerSocialInsta?: string;
  footerSocialTwitter?: string;
  footerSocialYoutube?: string;
  footerSocialTiktok?: string;
  footerSocialPinterest?: string;
  footerSocialThreads?: string;
  footerSocialLinkedin?: string;
  footerCopyright?: string;
  footerColumns?: Array<{
    title: string;
    links: Array<{
      label: string;
      pageId: string;
    }>;
  }>;
  // Popup Customize
  popupEnabled?: boolean;
  popupType?: 'promo' | 'newsletter' | 'alert';
  popupTitle?: string;
  popupSubtitle?: string;
  popupPromoCode?: string;
  popupDelay?: number;
  popupBgColor?: string;
  popupTextColor?: string;
  popupBtnText?: string;
  popupImage?: string;
}

const DEFAULT_WIDGET_PRESETS: Record<string, () => Widget> = {
  hero: () => ({
    id: `hero-${Date.now()}`,
    type: 'hero',
    title: 'Fantasy Forge Creations',
    subtitle: 'High-quality, custom crafted dungeon gear and guild matching outfits designed for epic adventures.',
    buttonText: 'Examine Armory',
    buttonLink: 'catalog',
    imageUrl: 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=1200&auto=format&fit=crop&q=80',
    backgroundColor: '#FAF8F5',
    textColor: '#1C1917'
  }),
  catalog: () => ({
    id: `catalog-${Date.now()}`,
    type: 'catalog',
    title: 'Guild Armory Favorites',
    subtitle: 'Guild certified and dungeon ready. See our top trending custom equipment drops.'
  }),
  gallery: () => ({
    id: `gallery-${Date.now()}`,
    type: 'gallery',
    title: 'Legendary Artifact Gallery',
    subtitle: 'See how heroes across the realm style their customs. Share yours to get 20 gold credits!'
  }),
  bento: () => ({
    id: `bento-${Date.now()}`,
    type: 'bento',
    title: 'Why Guilds Choose the Forge',
    subtitle: 'Crafting premium custom-printed gears directly using masterwork blacksmith forging.',
    columns: [
      { title: "Dungeon Durable", subtitle: "Using high-grade thick textiles designed to withstand wild monster crawls.", icon: "🛡️", bg: "#D97706" },
      { title: "Party Sizing", subtitle: "Easily register and select sizes for full adventurer parties from newborn halflings to giants.", icon: "🧙‍♂️", bg: "#DC2626" },
      { title: "Fast Teleport Delivery", subtitle: "Ethically custom printed, packed, and delivered worldwide in record time.", icon: "⚡", bg: "#059669" }
    ]
  }),
  text: () => ({
    id: `text-${Date.now()}`,
    type: 'text',
    title: 'Our Story',
    subtitle: 'A legendary tale from the founders of the Forge.',
    content: 'We founded Fantasy Forge Creations because we believe dressing up your adventurer party should be an epic, custom-tailored journey. Every single artifact is custom forged on demand to minimize material waste and deliver legendary durability.',
    fontFamily: 'sans',
    fontSize: 'base',
    seoKeywords: 'fantasy forge, artisan gear, custom blacksmith, mythic armor',
    metaDescription: 'Read the story of how Fantasy Forge Creations was founded by campaign veterans.'
  }),
  newsletter: () => ({
    id: `newsletter-${Date.now()}`,
    type: 'newsletter',
    title: 'Join the Adventurer Guild',
    subtitle: 'Register your email to earn 100 Forge Credits instantly and enjoy exclusive guild-only equipment discounts.',
    backgroundColor: '#1C1917',
    textColor: '#FFFFFF'
  }),
  carousel: () => ({
    id: `carousel-${Date.now()}`,
    type: 'carousel',
    title: 'Trending Cute Match-Ups',
    subtitle: 'Swipe horizontally to explore our lovely seasonal selections & matching designs.',
    slides: [
      {
        imageUrl: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1200&auto=format&fit=crop&q=80',
        title: 'Matching Family PJs',
        subtitle: '100% cloud-soft organic cotton custom prints.',
        buttonText: 'Shop Pajamas',
        buttonLink: 'catalog'
      },
      {
        imageUrl: 'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=1200&auto=format&fit=crop&q=80',
        title: 'Sunny Playwear Sets',
        subtitle: 'Breathable, non-toxic colors perfect for park runs.',
        buttonText: 'Shop Best Sellers',
        buttonLink: 'catalog'
      },
      {
        imageUrl: 'https://images.unsplash.com/photo-1471286174574-e96277122141?w=1200&auto=format&fit=crop&q=80',
        title: 'Snuggle Hoodies Co.',
        subtitle: 'Warm layers to celebrate family milestones.',
        buttonText: 'View Outfits',
        buttonLink: 'catalog'
      }
    ]
  }),
  testimonials: () => ({
    id: `testimonials-${Date.now()}`,
    type: 'testimonials',
    title: 'Happy Families, Warm Reviews 🎈',
    subtitle: 'See why over 10,000 parents trust us with their custom print clothing.',
    reviews: [
      {
        quote: "The fabric is incredibly buttery and thick! My kids won't take their matching pajamas off. Customer service guided me beautifully.",
        author: "Sarah Jenkins",
        role: "Mom of three",
        rating: 5,
        avatarUrl: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&auto=format&fit=crop&q=80"
      },
      {
        quote: "Absolutely beautiful custom prints. Fast shipping, ethical manufacturing, and washes like a dream. Highly recommend for cozy matching snaps!",
        author: "Marcus Rodriguez",
        role: "Dad of two boys",
        rating: 5,
        avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80"
      },
      {
        quote: "So happy with the baby-safe non-toxic materials. Excellent support team when I had issues with sizing. Custom print request was flawless!",
        author: "Aisha Kim",
        role: "Newborn Mama",
        rating: 5,
        avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80"
      }
    ]
  }),
  google_reviews: () => ({
    id: `google-reviews-${Date.now()}`,
    type: 'google_reviews',
    title: 'Chronicled on Google',
    subtitle: 'Authentic 5-star reviews from tabletop adventurers, cosplayers, and guild members across the realm.',
    googleReviewsLayout: 'cards',
    showRatingSummary: true,
    showReviewButton: true,
    maxReviewsToShow: 6,
    filterFeaturedOnly: false,
    badgeText: 'Google Customer Reviews',
    cardBackgroundStyle: 'card'
  }),
  launch_gate: () => ({
    id: `launch-gate-${Date.now()}`,
    type: 'launch_gate',
    title: 'Unlock Early Access: The Limited Guild Founder Collection',
    subtitle: 'Enter your email below to unlock the limited launch collection before the general public, plus claim an instant one-time reward of $5.00 Store Credit ($5 off your order) automatically.',
    partnerBadge: 'Exclusive Guild Founder Release',
    bonusPoints: 50,
    backgroundColor: '#141210',
    textColor: '#FAF8F5'
  }),
  party_kit: () => ({
    id: `party-kit-${Date.now()}`,
    type: 'party_kit',
    title: 'Build Your Party Adventurer Set',
    subtitle: 'Curated bundle kits for your game master, campaign party, or family guild with instant 15% volume discounts.'
  }),
  young_artists: () => ({
    id: `young-artists-${Date.now()}`,
    type: 'young_artists',
    title: 'Little Forgers, Big Imaginations 🎨',
    subtitle: 'Explore custom gear forged from raw kid drawings! 100% of profits support young artist college & creative funds.'
  }),
  faq: () => ({
    id: `faq-${Date.now()}`,
    type: 'faq',
    title: 'Common Adventurer Inquiries',
    subtitle: 'Have questions about our custom forge or realm delivery? Find scroll scroll answers here.',
    faqs: [
      { question: "Is your steeled armor dragon-proof?", answer: "Our masterwork steeled plates withstand drake-fire up to 10 seconds, but full adult red dragons require additional runic enchantments." },
      { question: "Can I order matching outfits for my full guild party?", answer: "Absolutely! We offer tier-based gold discounts for custom crest matching on orders of 5 or more garments." },
      { question: "What is your teleport delivery speed?", answer: "Standard portal teleport takes 3-5 sun cycles depending on regional magical interference." }
    ]
  }),
  stats: () => ({
    id: `stats-${Date.now()}`,
    type: 'stats',
    title: 'Our Forged Accomplishments',
    subtitle: 'Dungeon verified stats from across the realm.',
    stats: [
      { value: "10,000+", label: "Squires Armored", icon: "🛡️" },
      { value: "150+", label: "Mythic Blueprints", icon: "📜" },
      { value: "4.9/5", label: "Guild Rating", icon: "⭐" }
    ]
  }),
  showcase: () => ({
    id: `showcase-${Date.now()}`,
    type: 'showcase',
    showcaseMode: 'synced_product',
    title: 'Featured Shop Item',
    subtitle: 'A high-quality gear synced directly from our workshop.',
    imageUrl: '',
    itemLevel: 85,
    durability: '150/150',
    rarity: 'Legendary',
    attributes: ['+25 Defense', '+12 Magic Resistance', '10% Shield Bash Damage'],
    showBuyButton: true,
    buyButtonText: 'Buy Now',
    showVariants: true,
    customBadge: 'Limited Stock',
    discountCode: ''
  }),
  timeline: () => ({
    id: `timeline-${Date.now()}`,
    type: 'timeline',
    title: 'Our Quest Chronology',
    subtitle: 'How we rose from a small cave forge to the premier supplier for the Guild Alliance.',
    events: [
      { year: "2024", title: "The Fantasy Forge Ignites", desc: "Our founder, Master Torvald, begins smelting in a small volcanic cave." },
      { year: "2025", title: "The Magic Thread Discovery", desc: "Formed a pact with elven tailors to fuse runic magic directly into armor lining." },
      { year: "2026", title: "Grand Realm Portal", desc: "Inaugurated portal shipping, delivering gear globally in under 4 sun cycles." }
    ]
  }),
  blogs: () => ({
    id: `blogs-${Date.now()}`,
    type: 'blogs',
    title: 'Featured Guild Chronicles',
    subtitle: 'Stay updated with custom blacksmithing logs, starlight sewing guides, and battle reports.',
    curationMode: 'all',
    curatedPostIds: []
  }),
  download: () => ({
    id: `download-${Date.now()}`,
    type: 'download',
    title: 'Free Campaign Battlemap: The Gilded Sphinx Sanctum',
    subtitle: 'Download our hand-crafted, predetermined tactical map for your next session. Compatible with Roll20, Foundry VTT, and tabletop print.',
    imageUrl: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&auto=format&fit=crop&q=80',
    downloadUrl: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&auto=format&fit=crop&q=80',
    downloadFileName: 'ancient-ruins-sanctum-battlemap.png',
    buttonText: 'Download Battlemap (Free PNG)',
    assetType: 'battlemap',
    resolution: '4096 × 4096 (4K UHD)',
    fileSize: '14.2 MB',
    licenseNote: 'Free for personal & TTRPG campaign use',
    gridInfo: '30 × 30 Square Grid (140px/sq)',
    backgroundColor: '#1E1B18',
    textColor: '#FFFFFF'
  }),
  form: () => ({
    id: `form-${Date.now()}`,
    type: 'form',
    formPreset: 'contact_support',
    title: 'Guild Support & Custom Inquiries',
    subtitle: 'Have a question or custom forging request? Send a scroll to our master craftsmen.',
    submitButtonText: 'Dispatch Message Scroll',
    successMessage: 'Your message scroll has been delivered to the Guild Overseer! We will reply within 1 sun cycle.',
    formSteps: ['Your Info', 'Inquiry Details'],
    formFields: [
      { id: 'f_name', label: 'Adventurer Name', type: 'text', placeholder: 'e.g. Master Torvald', required: true, stepIndex: 0 },
      { id: 'f_email', label: 'Email Address', type: 'email', placeholder: 'torvald@guild.realm', required: true, stepIndex: 0 },
      { id: 'f_phone', label: 'Phone / Scroll Carrier (Optional)', type: 'phone', placeholder: '+1 (555) 019-2834', required: false, stepIndex: 0 },
      { id: 'f_category', label: 'Inquiry Category', type: 'select', options: ['Order Status & Tracking', 'Custom Armor Commission', 'Artisan Wholesale', 'Product Return / Exchange', 'Guild Feedback'], required: true, stepIndex: 1 },
      { id: 'f_urgency', label: 'Urgency Level', type: 'radio', options: ['Normal Portal', 'High Priority', 'Emergency Quest'], defaultValue: 'Normal Portal', required: false, stepIndex: 1 },
      { id: 'f_message', label: 'Message / Quest Details', type: 'textarea', placeholder: 'Describe your request, order number, or custom specs in detail...', required: true, stepIndex: 1 },
      { id: 'f_rating', label: 'Overall Experience Rating', type: 'rating', helpText: 'Rate your experience with Fantasy Forge Creations so far', required: false, stepIndex: 1 },
      { id: 'f_attachment', label: 'Attach Sketch / Photo (Optional)', type: 'file', helpText: 'Upload image references or damaged item photos (PNG, WebP, JPG)', required: false, stepIndex: 1 }
    ]
  })
};

export const FORM_PRESETS: Record<string, {
  title: string;
  subtitle: string;
  submitButtonText: string;
  successMessage: string;
  formSteps: string[];
  formFields: FormFieldConfig[];
}> = {
  contact_support: {
    title: 'Guild Support & Contact',
    subtitle: 'Send a direct message scroll to our master craftsmen and support team.',
    submitButtonText: 'Send Message Scroll',
    successMessage: 'Your message scroll has been safely delivered! Our team will respond within 24 hours.',
    formSteps: ['Contact Details', 'Message Content'],
    formFields: [
      { id: 'name', label: 'Your Name', type: 'text', placeholder: 'e.g. Master Torvald', required: true, stepIndex: 0 },
      { id: 'email', label: 'Email Address', type: 'email', placeholder: 'torvald@guild.realm', required: true, stepIndex: 0 },
      { id: 'phone', label: 'Phone Number (Optional)', type: 'phone', placeholder: '+1 (555) 019-2834', required: false, stepIndex: 0 },
      { id: 'topic', label: 'Help Category', type: 'select', options: ['Order Status & Delivery', 'Product Sizing Help', 'Item Defect or Damage', 'General Inquiries'], required: true, stepIndex: 1 },
      { id: 'message', label: 'Detailed Message', type: 'textarea', placeholder: 'How can our craftsmen assist your quest today?', required: true, stepIndex: 1 },
      { id: 'attachment', label: 'Attach Photo / Document', type: 'file', helpText: 'Attach helpful images or receipts', required: false, stepIndex: 1 }
    ]
  },
  custom_order: {
    title: 'Custom Armor & Gear Commission',
    subtitle: 'Request a bespoke one-of-a-kind gear piece crafted to your exact party specs.',
    submitButtonText: 'Submit Commission Request',
    successMessage: 'Commission request submitted! A master artisan will review your specs and send a price quote.',
    formSteps: ['Adventurer Specs', 'Custom Gear Options', 'Reference Files'],
    formFields: [
      { id: 'character_name', label: 'Character / Guild Name', type: 'text', placeholder: 'e.g. Sir Gareth of Sunhold', required: true, stepIndex: 0 },
      { id: 'client_email', label: 'Contact Email', type: 'email', placeholder: 'gareth@paladins.org', required: true, stepIndex: 0 },
      { id: 'gear_type', label: 'Desired Gear Type', type: 'select', options: ['Custom Heavy Fleece Hoodie', 'Embroidered Guild Helm Cap', 'Organic Cotton Party T-Shirt', 'Custom Leather D20 Dice Bag', 'Full Party Outfit Set'], required: true, stepIndex: 1 },
      { id: 'primary_color', label: 'Primary Dye / Color', type: 'select', options: ['Obsidian Black', 'Ember Red', 'Royal Amethyst', 'Forest Emerald', 'Parchment Gold'], required: true, stepIndex: 1 },
      { id: 'need_custom_crest', label: 'Include Custom Guild Crest Print?', type: 'radio', options: ['Yes - I will upload artwork', 'No - Use standard runic text'], required: true, stepIndex: 1 },
      { id: 'crest_file', label: 'Guild Crest / Emblem File', type: 'file', helpText: 'Upload high-resolution vector or transparent PNG', required: false, stepIndex: 2, conditionalFieldId: 'need_custom_crest', conditionalValue: 'Yes - I will upload artwork' },
      { id: 'deadline', label: 'Target Event / Quest Date', type: 'date', required: false, stepIndex: 2 },
      { id: 'notes', label: 'Special Instructions & Sizing Notes', type: 'textarea', placeholder: 'Provide party member sizes, runic text quotes, or special requests...', required: true, stepIndex: 2 }
    ]
  },
  artisan_wholesale: {
    title: 'Artisan Wholesale & Merchant Pitch',
    subtitle: 'Partner with Fantasy Forge to stock custom artisan loot in your local tavern or tabletop shop.',
    submitButtonText: 'Submit Merchant Application',
    successMessage: 'Merchant application received! Our guild trade representative will contact you shortly.',
    formSteps: ['Shop Overview', 'Order Volume & Terms'],
    formFields: [
      { id: 'shop_name', label: 'Merchant / Shop Name', type: 'text', placeholder: 'e.g. Dragon’s Rest Games & Books', required: true, stepIndex: 0 },
      { id: 'contact_person', label: 'Primary Contact Person', type: 'text', placeholder: 'e.g. Lady Vance', required: true, stepIndex: 0 },
      { id: 'business_email', label: 'Business Email', type: 'email', placeholder: 'wholesale@dragonsrest.com', required: true, stepIndex: 0 },
      { id: 'website_url', label: 'Store Website or Social Link', type: 'text', placeholder: 'https://dragonsrest.com', required: false, stepIndex: 0 },
      { id: 'annual_volume', label: 'Estimated Monthly Garment Volume', type: 'select', options: ['25 - 50 items/month', '50 - 200 items/month', '200+ bulk items/month'], required: true, stepIndex: 1 },
      { id: 'target_categories', label: 'Categories Interested In', type: 'checkbox', options: ['Heavy Hoodies', 'Graphic T-Shirts', 'Canvas Totes', 'Ceramic Steins', 'Kid & Baby Gear'], required: true, stepIndex: 1 },
      { id: 'store_photos', label: 'Storefront or Display Photos', type: 'file', helpText: 'Upload photos of your retail shop interior', required: false, stepIndex: 1 }
    ]
  },
  guild_feedback: {
    title: 'Guild Feedback & Experience Survey',
    subtitle: 'Help us improve the Forge! Tell us about your recent gear delivery and quest experience.',
    submitButtonText: 'Submit Guild Survey',
    successMessage: 'Thank you for your feedback! 20 bonus Forge Embers have been added to your guild account balance.',
    formSteps: ['Satisfaction Rating', 'Detailed Feedback'],
    formFields: [
      { id: 'overall_rating', label: 'Overall Guild Satisfaction', type: 'rating', helpText: 'Rate your overall experience with Fantasy Forge Creations', required: true, stepIndex: 0 },
      { id: 'print_quality', label: 'Gear & Print Craftsmanship Quality', type: 'rating', helpText: 'Rate the texture, fabric thickness, and color vibrancy', required: true, stepIndex: 0 },
      { id: 'shipping_speed', label: 'Teleport Portal Shipping Speed', type: 'rating', required: false, stepIndex: 0 },
      { id: 'what_loved', label: 'What did you love most about your order?', type: 'textarea', placeholder: 'Tell us what made your experience epic...', required: false, stepIndex: 1 },
      { id: 'improvements', label: 'How can we forge better experiences in the future?', type: 'textarea', placeholder: 'Any missing item ideas, feature requests, or suggestions?', required: false, stepIndex: 1 },
      { id: 'recommend', label: 'Would you recommend Fantasy Forge to fellow party members?', type: 'radio', options: ['Definitely!', 'Maybe', 'Needs Improvement'], required: true, stepIndex: 1 }
    ]
  },
  event_rsvp: {
    title: 'Guild Quest & Event RSVP',
    subtitle: 'Reserve your spot at the upcoming Fantasy Forge Tabletop & Cosplay Meetup.',
    submitButtonText: 'Confirm RSVP Attendance',
    successMessage: 'RSVP Confirmed! Check your email for your entrance pass scroll and quest schedule.',
    formSteps: ['Attendee Info', 'Event Preferences'],
    formFields: [
      { id: 'guest_name', label: 'Full Name', type: 'text', placeholder: 'e.g. Elena Moonshadow', required: true, stepIndex: 0 },
      { id: 'guest_email', label: 'Email Address', type: 'email', placeholder: 'elena@guild.org', required: true, stepIndex: 0 },
      { id: 'party_count', label: 'Number of Adventurers in Party', type: 'select', options: ['1 (Solo Hero)', '2 Adventurers', '3 - 5 Guild Party', '6+ Raid Guild'], required: true, stepIndex: 0 },
      { id: 'game_system', label: 'Preferred Tabletop Gaming System', type: 'select', options: ['D&D 5e', 'Pathfinder 2e', 'Daggerheart', 'Warhammer 40K', 'Cosplay Showcase Only'], required: false, stepIndex: 1 },
      { id: 'dietary_needs', label: 'Tavern Feast Dietary Requirements', type: 'checkbox', options: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Nut Allergy'], required: false, stepIndex: 1 }
    ]
  },
  return_claim: {
    title: 'Product Return or Replacement Claim',
    subtitle: 'Encountered a damaged shipment or incorrect sizing? File a claim for swift replacement.',
    submitButtonText: 'File Replacement Claim',
    successMessage: 'Claim filed successfully! A replacement order will be dispatched upon review.',
    formSteps: ['Order Identification', 'Damage Details & Proof'],
    formFields: [
      { id: 'order_number', label: 'Order Confirmation Number', type: 'text', placeholder: 'e.g. FF-94821', required: true, stepIndex: 0 },
      { id: 'customer_email', label: 'Order Email Address', type: 'email', placeholder: 'buyer@realm.com', required: true, stepIndex: 0 },
      { id: 'claim_type', label: 'Reason for Claim', type: 'select', options: ['Damaged in Transit / Portal', 'Defective Print / Flaw', 'Received Incorrect Size/Item', 'Package Lost'], required: true, stepIndex: 1 },
      { id: 'defect_photo', label: 'Photo Proof of Damage / Defect', type: 'file', helpText: 'Upload clear photos showing the damaged package or misprinted area', required: true, stepIndex: 1 },
      { id: 'resolution_preference', label: 'Preferred Resolution', type: 'radio', options: ['Ship Replacement Item Immediately', 'Full Store Credit Refund', 'Original Payment Method Refund'], required: true, stepIndex: 1 }
    ]
  },
  contest_entry: {
    title: 'Adventurer Character & Art Contest Entry',
    subtitle: 'Submit your original character artwork or costume photo for a chance to win $500 in Forge Loot!',
    submitButtonText: 'Submit Contest Entry',
    successMessage: 'Contest entry submitted! Public voting begins next Monday on the Guild Chronicles blog.',
    formSteps: ['Creator Info', 'Submission & Media'],
    formFields: [
      { id: 'creator_handle', label: 'Artist / Adventurer Handle', type: 'text', placeholder: 'e.g. @DragonArtisan', required: true, stepIndex: 0 },
      { id: 'creator_email', label: 'Contact Email', type: 'email', placeholder: 'artisan@realm.com', required: true, stepIndex: 0 },
      { id: 'character_lore', label: 'Character Name & Backstory Brief', type: 'textarea', placeholder: 'Name of your character and their legendary backstory...', required: true, stepIndex: 1 },
      { id: 'artwork_file', label: 'Character Art / Costume Photo', type: 'file', helpText: 'Upload high resolution PNG or JPG file (Up to 10MB)', required: true, stepIndex: 1 },
      { id: 'terms_agreed', label: 'Contest Terms & Artwork Rights Agreement', type: 'checkbox', options: ['I confirm this artwork is original and grant Fantasy Forge rights to display it for voting.'], required: true, stepIndex: 1 }
    ]
  }
};

import { DEFAULT_PAGES } from '../data/defaultPages';
export { DEFAULT_PAGES };

const DEFAULT_FOOTER_COLUMNS = [
  {
    title: 'Explore',
    links: [
      { label: 'Home Page', pageId: 'home' },
      { label: 'Shop Armory', pageId: 'catalog' },
      { label: 'Artifact Gallery', pageId: 'gallery' }
    ]
  },
  {
    title: 'Support',
    links: [
      { label: 'Contact Guild Support', pageId: 'contact' },
      { label: 'Guild FAQ & Codex', pageId: 'faq' },
      { label: 'Privacy Policy', pageId: 'privacy' },
      { label: 'Terms of Service', pageId: 'terms' }
    ]
  }
];

export const FOOTER_COLUMN_PRESETS = [
  {
    id: 'explore',
    title: 'Explore Armory',
    icon: '🧭',
    description: 'Home, Shop catalog, & gallery',
    links: [
      { label: 'Home Page', pageId: 'home' },
      { label: 'Shop Armory', pageId: 'catalog' },
      { label: 'Artifact Gallery', pageId: 'gallery' }
    ]
  },
  {
    id: 'community',
    title: 'Guild & Artisans',
    icon: '🛡️',
    description: 'Community, lore, & rewards',
    links: [
      { label: 'Join Guild & Rewards', pageId: 'account' },
      { label: 'Guild Chronicles & Blog', pageId: 'blog' },
      { label: 'Party Adventure Kit', pageId: 'party-kit' }
    ]
  },
  {
    id: 'support',
    title: 'Adventurer Support',
    icon: '⚔️',
    description: 'Help, FAQ, & inquiries',
    links: [
      { label: 'Guild FAQ & Codex', pageId: 'catalog' },
      { label: 'Track Custom Orders', pageId: 'account' },
      { label: 'Ask Scribe AI Bot', pageId: 'chat-ai' }
    ]
  },
  {
    id: 'legal',
    title: 'Guild Decrees',
    icon: '📜',
    description: 'Privacy, terms, & policies',
    links: [
      { label: 'Privacy Policy', pageId: 'privacy' },
      { label: 'Terms of Service', pageId: 'terms' }
    ]
  },
  {
    id: 'blank',
    title: 'Custom Column',
    icon: '✨',
    description: 'Empty starter column',
    links: [
      { label: 'New Custom Link', pageId: 'home' }
    ]
  }
];

const DEFAULT_BRAND: BrandSettings = {
  logoUrl: null,
  faviconUrl: null,
  companyName: 'Fantasy Forge Creations',
  primaryColor: '#B24900',
  secondaryColor: '#DC2626',
  fontFamily: 'MedievalSharp',
  contactEmail: 'forge@fantasyforge.pro',
  headerAnnouncementText: '⚒️ Grand Opening! Save 15% on all custom matching guild gears with code FORGE15',
  headerAnnouncementBg: '#B24900',
  headerAnnouncementTextColor: '#FFFFFF',
  headerBgColor: '#FAF8F5',
  headerTextColor: '#1C1917',
  headerSticky: true,
  headerShowReferralCodeButton: true,
  footerBgColor: '#1A1817',
  footerTextColor: '#A8A29E',
  footerAboutText: 'Legends forged, stories custom-tailored. High-quality heavy custom gears, epic apparel, and custom relics designed for adventurers.',
  footerSocialFb: 'https://facebook.com/fantasyforge',
  footerSocialInsta: 'https://instagram.com/fantasyforge',
  footerSocialTwitter: 'https://twitter.com/fantasyforge',
  footerSocialYoutube: '',
  footerSocialTiktok: '',
  footerSocialPinterest: '',
  footerSocialThreads: 'https://www.threads.net/@fantasyforge.pro',
  footerSocialLinkedin: 'https://www.linkedin.com/company/fantasy-forge-creations',
  footerCopyright: '© 2026 Fantasy Forge Creations. All rights reserved.',
  footerColumns: DEFAULT_FOOTER_COLUMNS,
  popupEnabled: false,
  popupType: 'promo',
  popupTitle: '🎁 Unlock 10% Off Cozy Apparel!',
  popupSubtitle: 'Join the club today & get an exclusive discount on your first order of kid-safe matching styles.',
  popupPromoCode: 'COZYWELCOME',
  popupDelay: 3,
  popupBgColor: '#FAF8F0',
  popupTextColor: '#254152',
  popupBtnText: 'Get Discount!',
  popupImage: 'https://images.unsplash.com/photo-1543269865-cbf427effbad?w=600&auto=format&fit=crop&q=80'
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('resourceexhausted')) {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('firestore_quota_exceeded', 'true');
        window.dispatchEvent(new CustomEvent('firestore-quota-exceeded'));
      } catch (_) {}
    }
    console.warn(`[Firestore Quota Notice] Quota exceeded on ${operationType} ${path}. Operating with cached state.`);
    return;
  }

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// SEO Utility: Keyword extractor
function extractContentKeywords(title: string, excerpt: string, content: string = ''): string[] {
  const text = `${title} ${excerpt} ${content}`.toLowerCase();
  
  // Custom dictionary of fantasy/rpg/guild/blacksmithing-themed terms matching the app style
  const relevantWords = [
    'armor', 'weapon', 'steel', 'iron', 'gold', 'forge', 'smithy', 'shield', 'sword', 'helmet', 
    'potion', 'elixir', 'enchantment', 'spell', 'magic', 'guild', 'quest', 'tavern', 'dragon', 
    'adventure', 'apparel', 'gear', 'scroll', 'rune', 'leather', 'boots', 'ring', 'amulet', 
    'cloak', 'squire', 'knight', 'dungeon', 'loot', 'crafting', 'mercenary', 'castle'
  ];
  
  const found = relevantWords.filter(word => text.includes(word));
  
  // If we don't have enough, extract common words longer than 4 chars that are not standard stop words
  if (found.length < 5) {
    const stopwords = new Set([
      'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'arent', 
      'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 
      'cant', 'cannot', 'could', 'couldnt', 'did', 'didnt', 'do', 'does', 'doesnt', 'doing', 'dont', 
      'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'hadnt', 'has', 'hasnt', 'have', 
      'havent', 'having', 'he', 'hed', 'hell', 'hes', 'her', 'here', 'heres', 'hers', 'herself', 'him', 
      'himself', 'his', 'how', 'hows', 'i', 'id', 'ill', 'im', 'ive', 'if', 'in', 'into', 'is', 'isnt', 
      'it', 'its', 'itself', 'lets', 'me', 'more', 'most', 'mustnt', 'my', 'myself', 'no', 'nor', 'not', 
      'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out', 'over', 
      'own', 'same', 'shant', 'she', 'shed', 'shell', 'shes', 'should', 'shouldnt', 'so', 'some', 'such', 
      'than', 'that', 'thats', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'theres', 
      'these', 'they', 'theyd', 'theyll', 'theyes', 'theyve', 'this', 'those', 'through', 'to', 'too', 
      'under', 'until', 'up', 'very', 'was', 'wasnt', 'we', 'wed', 'well', 'were', 'weve', 'werent', 
      'what', 'whats', 'when', 'whens', 'where', 'wheres', 'which', 'while', 'who', 'whos', 'whom', 
      'why', 'whys', 'with', 'wont', 'would', 'wouldnt', 'you', 'youd', 'youll', 'youre', 'youve', 
      'your', 'yours', 'yourself', 'yourselves'
    ]);
    
    const words = text.match(/\b[a-z]{4,15}\b/g) || [];
    const counts: { [key: string]: number } = {};
    for (const w of words) {
      if (!stopwords.has(w) && !relevantWords.includes(w)) {
        counts[w] = (counts[w] || 0) + 1;
      }
    }
    const sorted = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    found.push(...sorted.slice(0, 8 - found.length));
  }
  
  return Array.from(new Set(found)).slice(0, 10);
}

// SEO Utility: Slugifier
function suggestUrlHandle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // remove non-alphanumeric chars
    .trim()
    .replace(/\s+/g, '-');        // replace spaces with hyphens
}

export interface PageBuilderProps {
  initialBuilderMode?: 'pages' | 'posts';
  initialBlogPostId?: string | null;
  onNavigateToPost?: (postId: string) => void;
  onNavigateHome?: () => void;
}

export default function PageBuilder({
  initialBuilderMode = 'pages',
  initialBlogPostId = null,
  onNavigateToPost,
  onNavigateHome
}: PageBuilderProps = {}) {
  let fbCtx: any = null;
  try {
    fbCtx = useFirebase();
  } catch {
    fbCtx = null;
  }
  const user = fbCtx?.user;
  const profile = fbCtx?.profile;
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

  const [pages, setPages] = useState<PageLayout[]>(DEFAULT_PAGES);
  const [selectedPageId, setSelectedPageId] = useState<string>(() => {
    try {
      return sessionStorage.getItem('fantasy_forge_builder_page_id') || 'home';
    } catch (_) {
      return 'home';
    }
  });
  const [brand, setBrand] = useState<BrandSettings>(DEFAULT_BRAND);
  let themeCtx: ReturnType<typeof useTheme> | null = null;
  try {
    themeCtx = useTheme();
  } catch {
    themeCtx = null;
  }
  const [activeTab, setActiveTab] = useState<'layout' | 'brand' | 'header' | 'footer' | 'popup'>(() => {
    try {
      const saved = sessionStorage.getItem('fantasy_forge_builder_tab');
      if (saved) return saved as any;
    } catch (_) {}
    return 'layout';
  });
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewGateMode, setPreviewGateMode] = useState<boolean>(false);
  const [blockCategoryFilter, setBlockCategoryFilter] = useState<'all' | 'ecommerce' | 'editorial' | 'interactive'>('all');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [revertingOriginal, setRevertingOriginal] = useState(false);
  const [revertSuccess, setRevertSuccess] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupInput, setBackupInput] = useState('');
  const [backupStatus, setBackupStatus] = useState<'' | 'success' | 'error'>('');
  const [backupMsg, setBackupMsg] = useState('');

  // Google Reviews Integration in PageBuilder
  const [builderGoogleReviews, setBuilderGoogleReviews] = useState<GoogleReview[]>(INITIAL_SEED_GOOGLE_REVIEWS);
  const [builderGoogleReviewsSettings, setBuilderGoogleReviewsSettings] = useState<GoogleReviewsSettings>(DEFAULT_GOOGLE_REVIEWS_SETTINGS);
  const [availableEmailTemplates, setAvailableEmailTemplates] = useState<EmailTemplateConfig[]>([]);
  const [availableOneTimeCampaigns, setAvailableOneTimeCampaigns] = useState<OneTimeCodeCampaign[]>(DEFAULT_ONE_TIME_CAMPAIGNS);

  useEffect(() => {
    getAllEmailTemplates().then(tpls => {
      if (Array.isArray(tpls) && tpls.length > 0) {
        setAvailableEmailTemplates(tpls);
      }
    }).catch(err => console.warn("Notice loading email templates in PageBuilder:", err));

    loadOneTimeCampaignsFromFirestore().then(camps => {
      if (Array.isArray(camps) && camps.length > 0) {
        setAvailableOneTimeCampaigns(camps);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    try {
      unsub = subscribeGoogleReviews((reviews) => {
        if (reviews && reviews.length > 0) {
          setBuilderGoogleReviews(reviews);
        }
      });
      fetchGoogleReviewsSettings().then((settings) => {
        if (settings) {
          setBuilderGoogleReviewsSettings(settings);
        }
      });
    } catch (err) {
      console.warn("Could not subscribe to Google Reviews in PageBuilder:", err);
    }
    return () => {
      if (unsub) unsub();
    };
  }, []);

  // Blog Posts builder configuration states
  const [builderMode, setBuilderMode] = useState<'pages' | 'posts'>(() => {
    if (initialBlogPostId) return 'posts';
    try {
      const saved = sessionStorage.getItem('fantasy_forge_builder_mode');
      if (saved === 'pages' || saved === 'posts') return saved;
    } catch (_) {}
    return initialBuilderMode;
  });
  const [blogPosts, setBlogPosts] = useState<any[]>([]);
  const [shopProducts, setShopProducts] = useState<Product[]>([]);
  const [combinations, setCombinations] = useState<any[]>([]);
  const [selectedBlogPostId, setSelectedBlogPostId] = useState<string | null>(() => {
    if (initialBlogPostId) return initialBlogPostId;
    try {
      return sessionStorage.getItem('fantasy_forge_builder_post_id') || null;
    } catch (_) {
      return null;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('fantasy_forge_builder_page_id', selectedPageId);
      sessionStorage.setItem('fantasy_forge_builder_tab', activeTab);
      sessionStorage.setItem('fantasy_forge_builder_mode', builderMode);
      if (selectedBlogPostId) {
        sessionStorage.setItem('fantasy_forge_builder_post_id', selectedBlogPostId);
      } else {
        sessionStorage.removeItem('fantasy_forge_builder_post_id');
      }
    } catch (_) {}
  }, [selectedPageId, activeTab, builderMode, selectedBlogPostId]);

  useEffect(() => {
    if (initialBlogPostId) {
      setSelectedBlogPostId(initialBlogPostId);
      setBuilderMode('posts');
    }
  }, [initialBlogPostId]);

  // New Blog Post creation inputs
  const [postTitle, setPostTitle] = useState('');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postAuthor, setPostAuthor] = useState('');
  const [postCategory, setPostCategory] = useState('Blacksmithing');
  const [postCoverImage, setPostCoverImage] = useState('https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800');
  const [postScheduledAt, setPostScheduledAt] = useState<string>('');
  const [postPublishMode, setPostPublishMode] = useState<'published' | 'scheduled' | 'draft'>('published');

  // SEO & Category / Tag states
  const [tagInput, setTagInput] = useState('');
  const [availableCategories, setAvailableCategories] = useState<string[]>([
    'Blacksmithing',
    'Guild Guides',
    'Tavern Life',
    'Enchantments'
  ]);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showAddCategoryInline, setShowAddCategoryInline] = useState(false);
  const [newCategoryModalInput, setNewCategoryModalInput] = useState('');
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);

  // Gemini Spark AI Draft Generator states
  const [sparkTopic, setSparkTopic] = useState('');
  const [sparkCategory, setSparkCategory] = useState('Guild Guides');
  const [sparkGenerating, setSparkGenerating] = useState(false);
  const [sparkSuccessMsg, setSparkSuccessMsg] = useState<string | null>(null);
  const [showPasteJsonModal, setShowPasteJsonModal] = useState(false);
  const [pastedJsonText, setPastedJsonText] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showPostCoverModal, setShowPostCoverModal] = useState(false);
  const [uploadModalInitialTab, setUploadModalInitialTab] = useState<'file' | 'gdoc' | 'paste'>('file');

  // AI Page Architect Generator states
  const [showAiArchitectModal, setShowAiArchitectModal] = useState(false);
  const [quickAiPrompt, setQuickAiPrompt] = useState('');
  const [aiNoticeMsg, setAiNoticeMsg] = useState<string | null>(null);

  const handleApplyGeneratedPage = (generatedPage: PageLayout, targetMode: 'new_landing' | 'new_page' | 'replace' | 'append') => {
    if (targetMode === 'replace' && activePage) {
      setPages(prev => prev.map(p => {
        if (p.id === activePage.id) {
          return {
            ...p,
            sections: generatedPage.sections,
            metaTitle: generatedPage.metaTitle || p.metaTitle,
            metaDescription: generatedPage.metaDescription || p.metaDescription,
            updatedAt: new Date().toISOString()
          };
        }
        return p;
      }));
      if (generatedPage.sections && generatedPage.sections.length > 0) {
        setSelectedWidgetId(generatedPage.sections[0].id);
      }
      setAiNoticeMsg(`✨ Replaced sections on "${activePage.name}" with ${generatedPage.sections?.length || 0} AI-forged widgets!`);
    } else if (targetMode === 'append' && activePage) {
      setPages(prev => prev.map(p => {
        if (p.id === activePage.id) {
          return {
            ...p,
            sections: [...p.sections, ...(generatedPage.sections || [])],
            updatedAt: new Date().toISOString()
          };
        }
        return p;
      }));
      if (generatedPage.sections && generatedPage.sections.length > 0) {
        setSelectedWidgetId(generatedPage.sections[0].id);
      }
      setAiNoticeMsg(`✨ Appended ${generatedPage.sections?.length || 0} AI-forged widgets to "${activePage.name}"!`);
    } else {
      // Create new page or landing page
      let pageId = generatedPage.id;
      let slug = generatedPage.slug || generatedPage.id.replace(/^(landing-|page-)/, '');
      
      // Ensure unique ID & slug
      if (pages.some(p => p.id === pageId || p.slug === slug)) {
        const uniqueSuffix = Date.now().toString(36).slice(-4);
        pageId = `${pageId}-${uniqueSuffix}`;
        slug = `${slug}-${uniqueSuffix}`;
      }

      const newPage: PageLayout = {
        ...generatedPage,
        id: pageId,
        slug,
        isCustom: true,
        isLandingPage: targetMode === 'new_landing' || Boolean(generatedPage.isLandingPage),
        updatedAt: new Date().toISOString()
      };

      setPages(prev => [...prev, newPage]);
      setSelectedPageId(pageId);
      if (newPage.sections && newPage.sections.length > 0) {
        setSelectedWidgetId(newPage.sections[0].id);
      }
      setAiNoticeMsg(`✨ Forged new page "${newPage.name}" with ${newPage.sections?.length || 0} verified widgets!`);
    }

    setTimeout(() => setAiNoticeMsg(null), 6000);
  };

  // Master Article Library Manager states
  const [showArticleLibraryModal, setShowArticleLibraryModal] = useState(false);
  const [managerSearchTerm, setManagerSearchTerm] = useState('');
  const [managerCategoryFilter, setManagerCategoryFilter] = useState('all');
  const [managerStatusFilter, setManagerStatusFilter] = useState<'all' | 'published' | 'draft' | 'scheduled' | 'backdated'>('all');
  const [managerSortOrder, setManagerSortOrder] = useState<'newest' | 'oldest' | 'title-asc' | 'title-desc'>('newest');
  const [managerViewMode, setManagerViewMode] = useState<'grid' | 'table'>('grid');

  const handleGenerateSparkDraft = async (customTopic?: string) => {
    setSparkGenerating(true);
    setSparkSuccessMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/gemini/generate-blog-draft", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(idToken ? { "Authorization": `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          topic: customTopic !== undefined ? customTopic : sparkTopic,
          category: sparkCategory,
          tone: "Atmospheric, captivating, informative, and epic"
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.details || "Failed to generate draft with Gemini Spark");
      }

      const newDraft = data.draft;
      setBlogPosts(prev => [newDraft, ...prev.filter(p => p.id !== newDraft.id)]);
      setSelectedBlogPostId(newDraft.id);
      setSparkSuccessMsg(`⚡ Draft "${newDraft.title}" generated and saved!`);
      setSparkTopic('');
      setTimeout(() => setSparkSuccessMsg(null), 6000);
    } catch (err: any) {
      setSparkSuccessMsg("Notice: " + (err.message || String(err)));
      setTimeout(() => setSparkSuccessMsg(null), 5000);
    } finally {
      setSparkGenerating(false);
    }
  };

  const resolveThematicImageUrl = (url?: string, contextText?: string): string => {
    if (url && typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/') || url.startsWith('data:image/')) && !url.includes('YOUR_') && !url.includes('_HERE') && !url.includes('PLACEHOLDER') && url !== '#') {
      return url.trim();
    }
    const lower = ((contextText || '') + ' ' + (url || '')).toLowerCase();
    if (lower.includes('dune') || lower.includes('desert') || lower.includes('sand') || lower.includes('wastes') || lower.includes('scene1')) {
      return 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('font') || lower.includes('water') || lower.includes('pool') || lower.includes('oasis') || lower.includes('colonnade') || lower.includes('aquifer')) {
      return 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('prism') || lower.includes('sun') || lower.includes('solar') || lower.includes('horizon') || lower.includes('light')) {
      return 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('battlemap') || lower.includes('sphinx') || lower.includes('sanctum') || lower.includes('throne') || lower.includes('gilded') || lower.includes('ttrpg')) {
      return 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1200&auto=format&fit=crop&q=80';
    }
    return 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&auto=format&fit=crop&q=80';
  };

  const formatMarkdownToHtml = (text: string): string => {
    if (!text) return '';

    let html = text;

    // 1. Fenced Code Blocks (Preserve monospace ASCII battle maps and stat blocks)
    html = html.replace(/```([a-z0-9_-]*)\r?\n([\s\S]*?)```/gim, (_match, _lang, code) => {
      const cleanCode = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<pre class="my-6 p-4 bg-stone-950 text-amber-300 font-mono text-xs rounded-2xl border border-stone-800 overflow-x-auto leading-relaxed shadow-inner"><code>${cleanCode}</code></pre>`;
    });

    // 2. Markdown Tables
    const tableRegex = /((?:^[ \t]*\|[^\n]+\|[ \t]*\r?\n)(?:^[ \t]*\|[-: |]+[ \t]*\r?\n)(?:^[ \t]*\|[^\n]+\|[ \t]*\r?\n?)+)/gm;
    html = html.replace(tableRegex, (tableMatch) => {
      const lines = tableMatch.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length < 3) return tableMatch;
      
      const parseRow = (line: string) => line.split('|').map(c => c.trim()).filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
      const headers = parseRow(lines[0]);
      const dataRows = lines.slice(2).map(parseRow);

      const thead = `<thead class="bg-amber-100/90 text-stone-900 font-bold border-b border-amber-300"><tr>${headers.map(h => `<th class="px-4 py-2.5 text-left text-xs uppercase tracking-wider font-mono">${h}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody class="divide-y divide-stone-200 text-xs">${dataRows.map(row => `<tr class="hover:bg-amber-50/50 transition-colors">${row.map(cell => `<td class="px-4 py-2.5 text-stone-800">${cell}</td>`).join('')}</tr>`).join('')}</tbody>`;

      return `<div class="overflow-x-auto my-6 rounded-2xl border border-amber-200 shadow-sm bg-white"><table class="w-full border-collapse">${thead}${tbody}</table></div>`;
    });

    // 3. Headings
    html = html.replace(/^### (.*$)/gim, '<h3 class="text-xl font-black text-stone-900 mt-6 mb-2">$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2 class="text-2xl font-black text-stone-900 mt-8 mb-3">$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1 class="text-3xl font-black text-stone-900 mt-10 mb-4">$1</h1>');

    // 4. Blockquotes
    html = html.replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-amber-500 pl-4 py-2 my-4 italic text-stone-700 bg-amber-50/60 rounded-r-xl font-serif">$1</blockquote>');

    // 5. Images with smart thematic placeholder resolution
    html = html.replace(/!\[(.*?)\]\((.*?)\)/g, (_match, alt, url) => {
      const resolvedUrl = resolveThematicImageUrl(url.trim(), alt);
      return `<div class="my-6"><img src="${resolvedUrl}" alt="${alt}" class="w-full max-h-[500px] object-cover rounded-2xl border border-stone-200 shadow-md"/><p class="text-center text-xs text-stone-400 mt-1.5 italic font-mono">${alt}</p></div>`;
    });

    // 6. Links
    html = html.replace(/\[(.*?)\]\(((?:https?:\/\/|\/)[^\s'")]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-amber-600 underline font-medium hover:text-amber-700">$1</a>');

    // 7. Bold & Italics
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-stone-900">$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em class="italic">$1</em>');

    // 8. Bullet Lists
    html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="ml-4 list-disc text-stone-700 my-1">$1</li>');

    // 9. Paragraphs
    const parts = html.split(/\n\s*\n/);
    const formatted = parts.map(p => {
      const trimmed = p.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('<h') || trimmed.startsWith('<blockquote') || trimmed.startsWith('<div') || trimmed.startsWith('<li') || trimmed.startsWith('<ul') || trimmed.startsWith('<ol') || trimmed.startsWith('<pre') || trimmed.startsWith('<table')) {
        return trimmed;
      }
      return `<p class="my-3 text-stone-700 leading-relaxed">${trimmed.replace(/\n/g, '<br/>')}</p>`;
    }).join('');

    return sanitizeHtml(formatted);
  };

  const handleArticleUploaded = async (importedArticle: any) => {
    try {
      const sanitizedDraft = await sanitizePostForFirestore(importedArticle);
      savePostPermanently(sanitizedDraft, pages);
      if (isAdmin) {
        await setDoc(doc(db, 'posts', sanitizedDraft.id), sanitizedDraft, { merge: true }).catch(() => {});
      }

      setBlogPosts(prev => [sanitizedDraft, ...prev.filter(p => p.id !== sanitizedDraft.id)]);
      setSelectedBlogPostId(sanitizedDraft.id);
      setBuilderMode('posts');
      setShowUploadModal(false);
      setSparkSuccessMsg(`⚡ Article "${sanitizedDraft.title}" uploaded & imported successfully with full article styling!`);
      setTimeout(() => setSparkSuccessMsg(null), 6000);
    } catch (err: any) {
      console.error("Error saving uploaded article:", err);
      setSparkSuccessMsg("Notice: " + (err.message || String(err)));
      setTimeout(() => setSparkSuccessMsg(null), 5000);
    }
  };

  const handleImportSparkJson = async () => {
    if (!pastedJsonText.trim()) return;
    try {
      const parsedDraft = parseAnyArticleInput(pastedJsonText, "Guild Guides");
      const sanitizedDraft = await sanitizePostForFirestore(parsedDraft);
      savePostPermanently(sanitizedDraft, pages);
      if (isAdmin) {
        await setDoc(doc(db, 'posts', sanitizedDraft.id), sanitizedDraft, { merge: true }).catch(() => {});
      }

      setBlogPosts(prev => [sanitizedDraft, ...prev.filter(p => p.id !== sanitizedDraft.id)]);
      setSelectedBlogPostId(sanitizedDraft.id);
      setShowPasteJsonModal(false);
      setPastedJsonText('');
      setSparkSuccessMsg(`⚡ Article "${sanitizedDraft.title}" imported successfully with full article styling!`);
      setTimeout(() => setSparkSuccessMsg(null), 6000);
    } catch (err: any) {
      console.error("Import error:", err);
      setSparkSuccessMsg("Notice: Could not import article: " + (err.message || String(err)));
      setTimeout(() => setSparkSuccessMsg(null), 5000);
    }
  };

  // Blog Sidebar search and filters
  const [postSearchTerm, setPostSearchTerm] = useState('');
  const [postStatusFilter, setPostStatusFilter] = useState<'all' | 'published' | 'draft' | 'scheduled' | 'backdated'>('all');
  const [postCategoryFilter, setPostCategoryFilter] = useState('all');

  // Page renaming states
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingPageName, setEditingPageName] = useState<string>('');

  // Carousel Image Framing / Focal Point Adjustment State
  const [adjustingSlide, setAdjustingSlide] = useState<{
    widgetId: string;
    slideIndex: number;
    isHeroGallery?: boolean;
    isGalleryWidget?: boolean;
  } | null>(null);

  // Landing Page Management States
  const [landingPageName, setLandingPageName] = useState('');
  const [landingPageSlug, setLandingPageSlug] = useState('');
  const [landingPageTemplate, setLandingPageTemplate] = useState<'promo' | 'lead' | 'launch' | 'blank'>('launch');
  const [landingExpiresAt, setLandingExpiresAt] = useState('');
  const [landingHideNavbar, setLandingHideNavbar] = useState(false);
  const [landingHideFooter, setLandingHideFooter] = useState(false);
  const [copiedLandingSlug, setCopiedLandingSlug] = useState<string | null>(null);

  const copyLandingUrl = (slugOrId: string) => {
    const cleanSlug = (slugOrId || '').replace(/^landing-/, '');
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const fullUrl = `${origin}/landing/${cleanSlug}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullUrl);
      setCopiedLandingSlug(slugOrId);
      setTimeout(() => setCopiedLandingSlug(null), 2500);
    }
  };

  // Footer Column Drag & Drop Reordering & Addition State
  const [draggedFooterColIdx, setDraggedFooterColIdx] = useState<number | null>(null);
  const [dragOverFooterColIdx, setDragOverFooterColIdx] = useState<number | null>(null);
  const [draggedPresetColumn, setDraggedPresetColumn] = useState<typeof FOOTER_COLUMN_PRESETS[0] | null>(null);
  const [collapsedFooterCols, setCollapsedFooterCols] = useState<Record<number, boolean>>({});

  // Custom Inline Overlay States
  const [builderModal, setBuilderModal] = useState<{
    type: 'add-page' | 'add-landing-page' | 'add-post' | 'delete-post' | 'reset-confirm' | 'delete-section' | 'delete-page' | 'alert' | null;
    meta?: {
      id?: string;
      message?: string;
      sectionId?: string;
      title?: string;
    };
  }>({ type: null });
  const [modalInputVal, setModalInputVal] = useState('');

  const handleExportConfig = () => {
    const config = { brand, pages };
    const jsonStr = JSON.stringify(config, null, 2);
    setBackupInput(jsonStr);
    setShowBackupModal(true);
    setBackupStatus('');
    setBackupMsg('Copy your custom layouts JSON block to back up or share your store styles!');
  };

  const handleImportConfig = () => {
    try {
      if (!backupInput.trim()) {
        setBackupStatus('error');
        setBackupMsg('Error: Please paste a valid JSON string.');
        return;
      }
      const parsed = JSON.parse(backupInput);
      if (!parsed.brand || !parsed.pages) {
        throw new Error('Missing brand or pages configuration.');
      }
      setBrand(parsed.brand);
      setPages(parsed.pages);
      setBackupStatus('success');
      setBackupMsg('Excellent! Layout and brand colors successfully updated. Close this modal & hit "Publish Live Layout" to save to database!');
    } catch (err: any) {
      setBackupStatus('error');
      setBackupMsg(`Invalid structure: ${err.message || 'JSON parse failed'}`);
    }
  };

  // Load from Firestore
  useEffect(() => {
    async function loadSettings() {
      try {
        const brandSnap = await getDoc(doc(db, 'settings', 'brand'));
        if (brandSnap.exists()) {
          const loadedBrand = brandSnap.data().value as BrandSettings;
          setBrand({ ...DEFAULT_BRAND, ...loadedBrand });
        }
        
        const pagesSnap = await getDoc(doc(db, 'settings', 'pages'));
        if (pagesSnap.exists()) {
          const loadedPages = pagesSnap.data().value as PageLayout[];
          if (Array.isArray(loadedPages) && loadedPages.length > 0) {
            if (!loadedPages.some(p => p.id === 'blog')) {
              const defaultBlogPage: PageLayout = {
                id: 'blog',
                name: 'Blog Page',
                isHidden: true,
                sections: [
                  {
                    id: 'blog-feed',
                    type: 'blogs',
                    title: 'Featured Blog Posts',
                    subtitle: 'Secrets of custom blacksmith printing, magical fabric enchantments, and survival guides written directly by legendary quest veterans.'
                  }
                ]
              };
              setPages([...loadedPages, defaultBlogPage]);
            } else {
              setPages(loadedPages);
            }
          }
        }

        // Known website page IDs from Website Pages menu
        const sitePageIds = new Set<string>();
        DEFAULT_PAGES.forEach(p => sitePageIds.add(p.id.toLowerCase()));
        if (pagesSnap.exists()) {
          const lPages = pagesSnap.data().value as PageLayout[];
          if (Array.isArray(lPages)) {
            lPages.forEach(p => sitePageIds.add(p.id.toLowerCase()));
          }
        }
        WEBSITE_PAGE_IDS.forEach(id => sitePageIds.add(id.toLowerCase()));

        // Fetch blog posts
        let postsList: any[] = [];
        try {
          const postsSnap = await getDocs(collection(db, 'posts'));
          postsSnap.forEach(d => {
            const data = d.data();
            const docId = d.id.toLowerCase();
            if (sitePageIds.has(docId) || isWebsitePageItem({ id: d.id, ...data })) {
              // Attempt to remove stray website page doc from posts collection
              deleteDoc(doc(db, 'posts', d.id)).catch(() => {});
            } else {
              postsList.push({ id: d.id, ...data });
            }
          });
        } catch (snapErr) {
          console.warn("Could not load posts from Firestore in PageBuilder:", snapErr);
        }

        // Unify with permanent vault, local storage scanner, server storage, and seeds
        const { allPosts } = await loadAllUnifiedPosts(postsList);
        postsList = allPosts.filter(p => !sitePageIds.has(p.id.toLowerCase()) && !isWebsitePageItem(p));

        // Sort by date
        postsList.sort((a, b) => {
          const dateA = new Date(a.date || a.createdAt || '').getTime();
          const dateB = new Date(b.date || b.createdAt || '').getTime();
          return dateB - dateA;
        });
        const syncedPosts = await syncDueScheduledPosts(postsList, true);
        const cleanSyncedPosts = syncedPosts.filter(p => !sitePageIds.has(p.id.toLowerCase()) && !isWebsitePageItem(p));
        setBlogPosts(cleanSyncedPosts);
        if (cleanSyncedPosts.length > 0) {
          setSelectedBlogPostId(prev => {
            if (prev && !sitePageIds.has(prev.toLowerCase()) && cleanSyncedPosts.some(p => p.id === prev)) return prev;
            if (initialBlogPostId && !sitePageIds.has(initialBlogPostId.toLowerCase()) && cleanSyncedPosts.some(p => p.id === initialBlogPostId)) return initialBlogPostId;
            return cleanSyncedPosts[0].id;
          });
        }

        // Extract any categories from loaded blog posts
        const loadedCategories = postsList.map(p => p.category).filter(Boolean);
        if (loadedCategories.length > 0) {
          setAvailableCategories(prev => {
            const combined = Array.from(new Set([...prev, ...loadedCategories]));
            return combined;
          });
        }
      } catch (err) {
        console.error("Error loading builder settings:", err);
        handleFirestoreError(err, OperationType.GET, 'settings/brand');
      }
    }
    loadSettings();
  }, []);

  // Fetch real shop products and combinations on mount to allow curation selection
  useEffect(() => {
    async function fetchProductsAndCombinations() {
      try {
        const res = await fetch('/api/products');
        if (res.ok) {
          const data = await res.json();
          if (data && data.result && Array.isArray(data.result)) {
            setShopProducts(data.result);
          }
        }
      } catch (err) {
        console.warn("Could not fetch shop products in PageBuilder:", err);
      }

      try {
        const qSnap = await getDocs(collection(db, 'combinations'));
        const list = qSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setCombinations(list);
      } catch (err) {
        console.error("Error loading combinations in PageBuilder:", err);
      }
    }
    fetchProductsAndCombinations();
  }, []);

  const curatableItems = React.useMemo(() => {
    const productsList = shopProducts.map(p => ({
      id: String(p.id),
      name: p.name,
      thumbnail_url: p.thumbnail_url,
      isCombination: false
    }));

    const combinationsList = combinations.map(c => ({
      id: String(c.id),
      name: c.name,
      thumbnail_url: c.thumbnailUrl,
      isCombination: true
    }));

    return [...combinationsList, ...productsList];
  }, [shopProducts, combinations]);

  const handlePostMetadataImgUpload = async (postId: string, file: File) => {
    try {
      let finalUrl = '';
      try {
        const targetPost = blogPosts.find(p => p.id === postId);
        const item = await uploadMediaAsset(file, {
          category: 'blog_covers',
          tags: ['blog-cover'],
          title: targetPost ? `${targetPost.title} - Cover` : file.name.replace(/\.[^/.]+$/, ''),
          postId
        });
        if (item && item.url) {
          finalUrl = item.url;
        }
      } catch (uploadErr) {
        console.warn('Media storage upload fallback:', uploadErr);
        finalUrl = await compressImage(file, 1600, 1600, 0.9);
      }

      setBlogPosts(prev => {
        const updated = prev.map(p => {
          if (p.id !== postId) return p;
          const updatedSections = Array.isArray(p.sections)
            ? p.sections.map((s, idx) => (s.type === 'hero' || (idx === 0 && !s.type) ? { ...s, imageUrl: finalUrl } : s))
            : p.sections;
          const updatedPost = { 
            ...p, 
            coverImage: finalUrl, 
            imageUrl: finalUrl,
            image: finalUrl,
            thumbnail: finalUrl,
            sections: updatedSections,
            updatedAt: new Date().toISOString()
          };
          savePostPermanently(updatedPost, pages);
          if (isAdmin) {
            sanitizePostForFirestore(updatedPost).then(sanitized => {
              setDoc(doc(db, 'posts', p.id), sanitized, { merge: true }).catch(() => {});
            });
          }
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('fantasy-forge-post-updated', { detail: updatedPost }));
          }
          return updatedPost;
        });
        return updated;
      });
    } catch (err) {
      console.error("Error compressing post cover:", err);
    }
  };

  // Set of all website page IDs that belong to the Website Pages menu
  const websitePageIds = React.useMemo(() => {
    const ids = new Set<string>();
    (pages || []).forEach(p => ids.add(p.id.toLowerCase()));
    DEFAULT_PAGES.forEach(p => ids.add(p.id.toLowerCase()));
    WEBSITE_PAGE_IDS.forEach(id => ids.add(id));
    return ids;
  }, [pages]);

  const activePost = blogPosts.find(p => p.id === selectedBlogPostId && !websitePageIds.has(p.id.toLowerCase()) && !isWebsitePageItem(p) && !isFamilyMemberItem(p)) ||
    blogPosts.find(p => !websitePageIds.has(p.id.toLowerCase()) && !isWebsitePageItem(p) && !isFamilyMemberItem(p)) ||
    null;

  const filteredBlogPostsForSidebar = blogPosts.filter(post => {
    // Exclude pages that are in the Website Pages menu or family member items
    if (websitePageIds.has(post.id.toLowerCase()) || isWebsitePageItem(post) || isFamilyMemberItem(post)) return false;

    const term = (postSearchTerm || '').toLowerCase().trim();
    const matchesSearch = !term ||
                          (post.title || '').toLowerCase().includes(term) || 
                          (post.author || '').toLowerCase().includes(term);
    
    const timing = getArticleTimingStatus(post);
    let matchesStatus = postStatusFilter === 'all';
    if (postStatusFilter === 'published') {
      matchesStatus = timing.type === 'published' || timing.type === 'backdated';
    } else if (postStatusFilter === 'draft') {
      matchesStatus = timing.type === 'draft';
    } else if (postStatusFilter === 'scheduled') {
      matchesStatus = timing.type === 'scheduled';
    } else if (postStatusFilter === 'backdated') {
      matchesStatus = timing.type === 'backdated';
    }

    const matchesCategory = postCategoryFilter === 'all' || post.category === postCategoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const managerFilteredBlogPosts = React.useMemo(() => {
    return blogPosts
      .filter(post => {
        // Exclude pages that are in the Website Pages menu
        if (websitePageIds.has(post.id.toLowerCase()) || isWebsitePageItem(post)) return false;

        const term = (managerSearchTerm || '').toLowerCase().trim();
        const matchesSearch = !term ||
          (post.title || '').toLowerCase().includes(term) ||
          (post.author || '').toLowerCase().includes(term) ||
          (post.excerpt || '').toLowerCase().includes(term) ||
          (post.category || '').toLowerCase().includes(term) ||
          (Array.isArray(post.tags) && post.tags.some(t => (t || '').toLowerCase().includes(term)));
        
        const timing = getArticleTimingStatus(post);
        let matchesStatus = managerStatusFilter === 'all';
        if (managerStatusFilter === 'published') {
          matchesStatus = timing.type === 'published' || timing.type === 'backdated';
        } else if (managerStatusFilter === 'draft') {
          matchesStatus = timing.type === 'draft';
        } else if (managerStatusFilter === 'scheduled') {
          matchesStatus = timing.type === 'scheduled';
        } else if (managerStatusFilter === 'backdated') {
          matchesStatus = timing.type === 'backdated';
        }

        const matchesCategory = managerCategoryFilter === 'all' || post.category === managerCategoryFilter;
        return matchesSearch && matchesStatus && matchesCategory;
      })
      .sort((a, b) => {
        if (managerSortOrder === 'newest') {
          const timeA = a.scheduledAt ? new Date(a.scheduledAt).getTime() : new Date(a.date || a.createdAt || 0).getTime();
          const timeB = b.scheduledAt ? new Date(b.scheduledAt).getTime() : new Date(b.date || b.createdAt || 0).getTime();
          return timeB - timeA;
        }
        if (managerSortOrder === 'oldest') {
          const timeA = a.scheduledAt ? new Date(a.scheduledAt).getTime() : new Date(a.date || a.createdAt || 0).getTime();
          const timeB = b.scheduledAt ? new Date(b.scheduledAt).getTime() : new Date(b.date || b.createdAt || 0).getTime();
          return timeA - timeB;
        }
        if (managerSortOrder === 'title-asc') {
          return a.title.localeCompare(b.title);
        }
        if (managerSortOrder === 'title-desc') {
          return b.title.localeCompare(a.title);
        }
        return 0;
      });
  }, [blogPosts, managerSearchTerm, managerStatusFilter, managerCategoryFilter, managerSortOrder]);
  const activePage: PageLayout = (builderMode === 'posts'
    ? (activePost ? { id: activePost.id, name: activePost.title || 'Untitled Chronicle', sections: activePost.sections || [], isCustom: true } : { id: '', name: 'No Post Selected', sections: [] })
    : (pages.find(p => p.id === selectedPageId) || pages[0])) || DEFAULT_PAGES[0];

  // Save Config to Firebase
  const handlePublish = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await setDoc(doc(db, 'settings', 'brand'), {
        id: 'brand',
        value: brand,
        updatedAt: new Date().toISOString()
      });
      await setDoc(doc(db, 'settings', 'pages'), {
        id: 'pages',
        value: pages,
        updatedAt: new Date().toISOString()
      });

      // Synchronize immediately to local storage so live pages reflect changes with zero delay
      try {
        localStorage.setItem('fantasy_forge_brand_settings', JSON.stringify(brand));
        localStorage.setItem('fantasy_forge_page_layouts', JSON.stringify(pages));
      } catch (storageErr) {
        console.warn("Local storage sync notice:", storageErr);
      }

      // ALSO publish and sync blog posts safely
      if (blogPosts && blogPosts.length > 0) {
        savePostsPermanently(blogPosts, pages);
        // Only write to Firestore posts collection if in posts mode or active post was edited,
        // and only if user is authorized admin to avoid write stream rejections
        if (isAdmin && builderMode === 'posts' && activePost && activePost.id && !isWebsitePageItem(activePost, pages)) {
          try {
            const sanitized = await sanitizePostForFirestore(activePost);
            await setDoc(doc(db, 'posts', activePost.id), {
              ...sanitized,
              updatedAt: new Date().toISOString()
            });
          } catch (postErr) {
            console.error(`Notice syncing active post ${activePost.id}:`, postErr);
          }
        }
      }
      
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.error("Failed to save and publish layout:", err);
      handleFirestoreError(err, OperationType.WRITE, 'settings/brand');
    } finally {
      setIsSaving(false);
    }
  };

  // Revert live site to original classic storefront banners, customer gallery & theme
  const handleRevertToOriginalStorefront = async () => {
    const confirmed = window.confirm(
      "Restore the original storefront banners, full customer gallery, and classic theme?\n\nThis will clear the custom page layout override so your live site displays the original classic storefront."
    );
    if (!confirmed) return;

    setRevertingOriginal(true);
    try {
      try {
        await deleteDoc(doc(db, 'settings', 'pages'));
      } catch (err) {
        console.warn("Notice deleting settings/pages doc:", err);
      }
      try {
        localStorage.removeItem('fantasy_forge_page_layouts');
      } catch (storageErr) {}

      setPages(DEFAULT_PAGES);
      setRevertSuccess(true);
      setTimeout(() => setRevertSuccess(false), 4000);
      if (onNavigateHome) {
        onNavigateHome();
      }
    } catch (err) {
      console.error("Failed to revert layout:", err);
    } finally {
      setRevertingOriginal(false);
    }
  };

  const handleResetToDefaults = () => {
    setBuilderModal({ type: 'reset-confirm' });
  };

  const confirmResetToDefaults = () => {
    setBrand(DEFAULT_BRAND);
    setPages(DEFAULT_PAGES);
    setSelectedPageId('home');
    setSelectedWidgetId(null);
    setBuilderModal({ type: null });
  };

  // Reorder Sections Helper
  const reorderSections = (sourceId: string, targetId: string) => {
    if (!sourceId || !targetId || sourceId === targetId) return;

    const sections = [...activePage.sections];
    const draggedIdx = sections.findIndex(s => s.id === sourceId);
    const targetIdx = sections.findIndex(s => s.id === targetId);

    if (draggedIdx !== -1 && targetIdx !== -1) {
      const item = sections.splice(draggedIdx, 1)[0];
      sections.splice(targetIdx, 0, item);
      
      if (builderMode === 'posts') {
        const targetPostId = activePost?.id;
        if (targetPostId) {
          setBlogPosts(prev => prev.map(p => p.id === targetPostId ? { ...p, sections } : p));
        }
      } else {
        setPages(prev => prev.map(p => p.id === selectedPageId ? { ...p, sections } : p));
      }
    }
  };

  // Drag and Drop Logic (HTML5 Mouse Events)
  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedWidgetId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (draggedWidgetId && draggedWidgetId !== targetId) {
      reorderSections(draggedWidgetId, targetId);
    }
  };

  const handleDragEnd = () => {
    setDraggedWidgetId(null);
  };

  // Footer Column Drag & Drop Reordering & Mutation Logic
  const handleFooterColDragStart = (e: React.DragEvent, idx: number) => {
    setDraggedFooterColIdx(idx);
    setDraggedPresetColumn(null);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `footer-col-${idx}`);
  };

  const handleFooterColDragOver = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedFooterColIdx !== null && draggedFooterColIdx !== targetIdx) {
      const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
      const [movedItem] = cols.splice(draggedFooterColIdx, 1);
      cols.splice(targetIdx, 0, movedItem);
      setDraggedFooterColIdx(targetIdx);
      setBrand(prev => ({ ...prev, footerColumns: cols }));
    } else if (draggedPresetColumn) {
      setDragOverFooterColIdx(targetIdx);
    }
  };

  const handleFooterColDrop = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    if (draggedPresetColumn) {
      const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
      const newCol = {
        title: draggedPresetColumn.title,
        links: draggedPresetColumn.links.map(l => ({ ...l }))
      };
      if (targetIdx >= cols.length) {
        cols.push(newCol);
      } else {
        cols.splice(targetIdx, 0, newCol);
      }
      setBrand(prev => ({ ...prev, footerColumns: cols }));
      setDraggedPresetColumn(null);
      setDragOverFooterColIdx(null);
    }
    setDraggedFooterColIdx(null);
    setDragOverFooterColIdx(null);
  };

  const handleFooterColDragEnd = () => {
    setDraggedFooterColIdx(null);
    setDragOverFooterColIdx(null);
    setDraggedPresetColumn(null);
  };

  const handlePresetDragStart = (e: React.DragEvent, preset: typeof FOOTER_COLUMN_PRESETS[0]) => {
    setDraggedPresetColumn(preset);
    setDraggedFooterColIdx(null);
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('text/plain', `preset-${preset.id}`);
  };

  const handleAddFooterColumn = (preset?: typeof FOOTER_COLUMN_PRESETS[0]) => {
    const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
    const newCol = preset 
      ? { title: preset.title, links: preset.links.map(l => ({ ...l })) }
      : { title: `Custom Column ${cols.length + 1}`, links: [{ label: 'New Link', pageId: 'home' }] };
    setBrand(prev => ({ ...prev, footerColumns: [...cols, newCol] }));
  };

  const moveFooterColumn = (fromIdx: number, direction: 'up' | 'down') => {
    const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
    const targetIdx = direction === 'up' ? fromIdx - 1 : fromIdx + 1;
    if (targetIdx < 0 || targetIdx >= cols.length) return;
    const [item] = cols.splice(fromIdx, 1);
    cols.splice(targetIdx, 0, item);
    setBrand(prev => ({ ...prev, footerColumns: cols }));
  };

  const duplicateFooterColumn = (idx: number) => {
    const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
    const target = cols[idx];
    if (!target) return;
    const cloned = {
      title: `${target.title} (Copy)`,
      links: (target.links || []).map((l: any) => ({ ...l }))
    };
    cols.splice(idx + 1, 0, cloned);
    setBrand(prev => ({ ...prev, footerColumns: cols }));
  };

  const moveColumnLink = (colIdx: number, linkIdx: number, direction: 'up' | 'down') => {
    const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
    const targetLinkIdx = direction === 'up' ? linkIdx - 1 : linkIdx + 1;
    if (targetLinkIdx < 0 || targetLinkIdx >= cols[colIdx].links.length) return;
    const [movedLink] = cols[colIdx].links.splice(linkIdx, 1);
    cols[colIdx].links.splice(targetLinkIdx, 0, movedLink);
    setBrand(prev => ({ ...prev, footerColumns: cols }));
  };

  // Touch Drag & Drop Logic for Mobile & Touchscreens
  const touchActiveIdRef = React.useRef<string | null>(null);

  const handleTouchStart = (e: React.TouchEvent, id: string) => {
    touchActiveIdRef.current = id;
    setDraggedWidgetId(id);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchActiveIdRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;

    const element = document.elementFromPoint(touch.clientX, touch.clientY);
    if (!element) return;

    const sectionCard = element.closest('[data-section-id]');
    if (sectionCard) {
      const targetId = sectionCard.getAttribute('data-section-id');
      if (targetId && targetId !== touchActiveIdRef.current) {
        reorderSections(touchActiveIdRef.current, targetId);
      }
    }
  };

  const handleTouchEnd = () => {
    touchActiveIdRef.current = null;
    setDraggedWidgetId(null);
  };

  // Widget Actions
  const handleAddWidget = (type: string) => {
    const factory = DEFAULT_WIDGET_PRESETS[type];
    if (!factory) return;
    const newWidget = factory();
    
    if (builderMode === 'posts') {
      const targetPostId = activePost?.id;
      if (targetPostId) {
        setBlogPosts(prev => prev.map(p => {
          if (p.id === targetPostId) {
            return {
              ...p,
              sections: [...(p.sections || []), newWidget]
            };
          }
          return p;
        }));
      }
    } else {
      setPages(prev => prev.map(p => {
        if (p.id === selectedPageId) {
          return {
            ...p,
            sections: [...p.sections, newWidget]
          };
        }
        return p;
      }));
    }
    setSelectedWidgetId(newWidget.id);
  };

  const handleRemoveWidget = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setBuilderModal({ type: 'delete-section', meta: { sectionId: id } });
  };

  const confirmRemoveWidget = (id: string) => {
    if (builderMode === 'posts') {
      const targetPostId = activePost?.id;
      if (targetPostId) {
        setBlogPosts(prev => prev.map(p => {
          if (p.id === targetPostId) {
            return {
              ...p,
              sections: (p.sections || []).filter(s => s.id !== id)
            };
          }
          return p;
        }));
      }
    } else {
      setPages(prev => prev.map(p => {
        if (p.id === selectedPageId) {
          return {
            ...p,
            sections: p.sections.filter(s => s.id !== id)
          };
        }
        return p;
      }));
    }
    if (selectedWidgetId === id) setSelectedWidgetId(null);
    setBuilderModal({ type: null });
  };

  const handleMoveWidget = (id: string, direction: 'up' | 'down') => {
    const sections = [...activePage.sections];
    const idx = sections.findIndex(s => s.id === id);
    if (idx === -1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sections.length) return;

    const temp = sections[idx];
    sections[idx] = sections[targetIdx];
    sections[targetIdx] = temp;

    if (builderMode === 'posts') {
      const targetPostId = activePost?.id;
      if (targetPostId) {
        setBlogPosts(prev => prev.map(p => p.id === targetPostId ? { ...p, sections } : p));
      }
    } else {
      setPages(prev => prev.map(p => p.id === selectedPageId ? { ...p, sections } : p));
    }
  };

  const handleDuplicateWidget = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const sections = [...activePage.sections];
    const targetIdx = sections.findIndex(s => s.id === id);
    if (targetIdx === -1) return;
    const original = sections[targetIdx];
    const duplicated: Widget = {
      ...JSON.parse(JSON.stringify(original)),
      id: `${original.type}-${Date.now()}`
    };
    sections.splice(targetIdx + 1, 0, duplicated);

    if (builderMode === 'posts') {
      const targetPostId = activePost?.id;
      if (targetPostId) {
        setBlogPosts(prev => prev.map(p => p.id === targetPostId ? { ...p, sections } : p));
      }
    } else {
      setPages(prev => prev.map(p => p.id === selectedPageId ? { ...p, sections } : p));
    }
    setSelectedWidgetId(duplicated.id);
  };

  const updateWidgetProp = (widgetId: string, prop: string, val: any) => {
    if (builderMode === 'posts') {
      const targetPostId = activePost?.id;
      if (targetPostId) {
        setBlogPosts(prev => prev.map(p => {
          if (p.id === targetPostId) {
            return {
              ...p,
              sections: (p.sections || []).map(s => s.id === widgetId ? { ...s, [prop]: val } : s)
            };
          }
          return p;
        }));
      }
    } else {
      setPages(prev => prev.map(p => {
        if (p.id === selectedPageId) {
          return {
            ...p,
            sections: p.sections.map(s => s.id === widgetId ? { ...s, [prop]: val } : s)
          };
        }
        return p;
      }));
    }
  };

  // Base64 file uploader logic for custom designs/logos with browser compression (supports PNG, SVG, JPEG)
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoImage(file);
      setBrand(prev => ({ ...prev, logoUrl: compressed }));
    } catch (err) {
      console.error("Error compressing and uploading logo:", err);
    }
  };

  const handleLogoDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoImage(file);
      setBrand(prev => ({ ...prev, logoUrl: compressed }));
    } catch (err) {
      console.error("Error compressing and uploading logo:", err);
    }
  };

  // Base64 file uploader logic for custom favicons (supports ICO, PNG, SVG, JPEG)
  const handleFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressFaviconImage(file);
      setBrand(prev => ({ ...prev, faviconUrl: compressed }));
    } catch (err) {
      console.error("Error compressing and uploading favicon:", err);
    }
  };

  const handleFaviconDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressFaviconImage(file);
      setBrand(prev => ({ ...prev, faviconUrl: compressed }));
    } catch (err) {
      console.error("Error compressing and uploading favicon:", err);
    }
  };

  const handleWidgetImageUpload = async (widgetId: string, file: File) => {
    try {
      let finalUrl = '';
      try {
        const item = await uploadMediaAsset(file, {
          category: builderMode === 'posts' ? 'blog_covers' : 'heroes',
          tags: [builderMode === 'posts' ? 'blog-section' : 'page-widget'],
          title: activePost ? `${activePost.title} - Section Image` : file.name.replace(/\.[^/.]+$/, ''),
          postId: builderMode === 'posts' && activePost ? activePost.id : undefined
        });
        if (item && item.url) {
          finalUrl = item.url;
        }
      } catch (uploadErr) {
        console.warn('Server widget image upload fallback:', uploadErr);
        finalUrl = await compressImage(file, 1600, 1600, 0.9);
      }

      updateWidgetProp(widgetId, 'imageUrl', finalUrl);

      // If editing a blog post, immediately persist the updated sections and coverImage
      if (builderMode === 'posts' && activePost) {
        const isFirstHero = activePost.sections?.[0]?.id === widgetId;
        const isDefault = (u?: string) => !u || u.includes('photo-1548345680-f5475ea5df84');
        const updatedSections = (activePost.sections || []).map((s: any) => s.id === widgetId ? { ...s, imageUrl: finalUrl } : s);
        const updatedPost = { 
          ...activePost, 
          coverImage: (isFirstHero || isDefault(activePost.coverImage)) ? finalUrl : activePost.coverImage,
          sections: updatedSections,
          updatedAt: new Date().toISOString()
        };
        setBlogPosts(prev => prev.map(p => p.id === activePost.id ? updatedPost : p));
        savePostPermanently(updatedPost, pages);
        if (isAdmin) {
          sanitizePostForFirestore(updatedPost).then(sanitized => {
            setDoc(doc(db, 'posts', activePost.id), sanitized, { merge: true }).catch(() => {});
          });
        }
      }
    } catch (err) {
      console.error("Error compressing widget image:", err);
    }
  };

  const handleSlideImageUpload = async (widgetId: string, slideIndex: number, file: File) => {
    try {
      const compressed = await compressImage(file, 1600, 1600, 0.9);
      const currentWidget = activePage.sections.find(s => s.id === widgetId);
      if (currentWidget && currentWidget.slides) {
        const slides = [...currentWidget.slides];
        slides[slideIndex] = { ...slides[slideIndex], imageUrl: compressed };
        updateWidgetProp(widgetId, 'slides', slides);
      }
    } catch (err) {
      console.error("Error compressing slide image:", err);
    }
  };

  const handleReviewAvatarUpload = async (widgetId: string, reviewIndex: number, file: File) => {
    try {
      const compressed = await compressImage(file, 600, 600, 0.9);
      const currentWidget = activePage.sections.find(s => s.id === widgetId);
      if (currentWidget && currentWidget.reviews) {
        const reviews = [...currentWidget.reviews];
        reviews[reviewIndex] = { ...reviews[reviewIndex], avatarUrl: compressed };
        updateWidgetProp(widgetId, 'reviews', reviews);
      }
    } catch (err) {
      console.error("Error compressing review avatar:", err);
    }
  };

  // Add a brand new page
  const handleAddNewPage = () => {
    setModalInputVal('');
    setBuilderModal({ type: 'add-page' });
  };

  const confirmAddNewPage = (name: string) => {
    if (!name.trim()) return;
    const id = name.trim().toLowerCase().replace(/[^a-z0-9]/g, '-');
    
    if (pages.some(p => p.id === id)) {
      setBuilderModal({ type: 'alert', meta: { message: "A page with this name or identifier already exists!" } });
      return;
    }

    const newPage: PageLayout = {
      id,
      name: name.trim(),
      sections: [
        {
          id: `text-${Date.now()}`,
          type: 'text',
          title: name.trim(),
          subtitle: 'Welcome to our custom page!',
          content: 'Add widgets to your custom layouts here.'
        }
      ],
      isCustom: true
    };

    setPages(prev => [...prev, newPage]);
    setSelectedPageId(id);
    setSelectedWidgetId(newPage.sections[0].id);
    setBuilderModal({ type: null });
    setModalInputVal('');
  };

  // Add a dedicated landing page with unique slug
  const handleAddNewLandingPage = () => {
    setLandingPageName('');
    setLandingPageSlug('');
    setLandingPageTemplate('launch');
    setLandingExpiresAt('');
    setLandingHideNavbar(false);
    setLandingHideFooter(false);
    setBuilderModal({ type: 'add-landing-page' });
  };

  const confirmAddNewLandingPage = () => {
    const name = landingPageName.trim() || 'Exclusive Campaign';
    let rawSlug = landingPageSlug.trim() || name.toLowerCase();
    const cleanSlug = rawSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `lp-${Date.now()}`;
    const id = `landing-${cleanSlug}`;

    if (pages.some(p => p.id === id || p.slug === cleanSlug)) {
      setBuilderModal({ type: 'alert', meta: { message: `A page or landing page with slug "${cleanSlug}" already exists! Please choose a unique slug.` } });
      return;
    }

    let initialSections: Widget[] = [];
    if (landingPageTemplate === 'promo') {
      initialSections = [
        {
          id: `hero-${Date.now()}`,
          type: 'hero',
          title: name,
          subtitle: 'Limited-Time Exclusive Loot Drop — Handcrafted for True Adventurers',
          buttonText: 'Claim Your Gear',
          buttonLink: 'catalog',
          imageUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80',
          backgroundColor: '#1E1B18',
          textColor: '#FAF8F5'
        },
        {
          id: `bento-${Date.now() + 1}`,
          type: 'bento',
          title: 'Why Adventurers Choose Fantasy Forge',
          subtitle: 'Built for intense dungeon crawls and everyday heroics.',
          columns: [
            { title: "Gothic Quality", subtitle: "Heavyweight 100% cotton with reinforced seams.", icon: "⚔️", bg: "#B45309" },
            { title: "Teleport Shipping", subtitle: "Fast, tracked worldwide shipping on all campaign bundles.", icon: "⚡", bg: "#047857" },
            { title: "Guild Warranty", subtitle: "Satisfaction guaranteed or full ember refund.", icon: "🛡️", bg: "#4338CA" }
          ]
        },
        {
          id: `catalog-${Date.now() + 2}`,
          type: 'catalog',
          title: 'Featured Campaign Artifacts',
          subtitle: 'Choose from our most celebrated guild apparel.'
        },
        {
          id: `testimonials-${Date.now() + 3}`,
          type: 'testimonials',
          title: 'Adventurer Guild Praise',
          subtitle: 'Verified feedback from master blacksmiths and high mages.',
          reviews: [
            { author: "Master Rowan", quote: "The heavy dragon hoodie survived our hardest winter campaign. Worth every gold piece!", rating: 5 },
            { author: "Archmage Lyra", quote: "Stunning craftsmanship and the print quality is beyond sorcery.", rating: 5 }
          ]
        }
      ];
    } else if (landingPageTemplate === 'lead') {
      initialSections = [
        {
          id: `hero-${Date.now()}`,
          type: 'hero',
          title: name,
          subtitle: 'Join the High Guild VIP Circle for First-Look Armory Drops & 25% Off',
          buttonText: 'Join the Guild',
          buttonLink: '#guild-signup',
          imageUrl: 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=1200&auto=format&fit=crop&q=80',
          backgroundColor: '#1C1917',
          textColor: '#F5EFE6'
        },
        {
          id: `newsletter-${Date.now() + 1}`,
          type: 'newsletter',
          title: 'Become a Recognized Guild Master',
          subtitle: 'Subscribe to receive secret discount scrolls and early access to artisan drops.'
        },
        {
          id: `bento-${Date.now() + 2}`,
          type: 'bento',
          title: 'VIP Guild Privileges',
          subtitle: 'Reserved for registered guild heroes.',
          columns: [
            { title: "Exclusive Drops", subtitle: "Access limited small-batch print releases.", icon: "💎", bg: "#B45309" },
            { title: "Member Pricing", subtitle: "Save up to 25% on every forge order.", icon: "🪙", bg: "#047857" },
            { title: "Free Teleportation", subtitle: "Priority dispatch on all standard deliveries.", icon: "🚀", bg: "#4338CA" }
          ]
        }
      ];
    } else if (landingPageTemplate === 'launch') {
      initialSections = [
        {
          id: `hero-${Date.now()}`,
          type: 'hero',
          title: `${name} Founder Run`,
          subtitle: 'Engineered using the 7-Figure Launch Formula. Premium heavyweight medieval apparel and dice-tower armor handcrafted for legendary founders.',
          buttonText: 'Equip Founder Gear',
          buttonLink: 'catalog',
          imageUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80',
          backgroundColor: '#141210',
          textColor: '#FAF8F5'
        },
        {
          id: `bento-${Date.now() + 1}`,
          type: 'bento',
          title: 'The 3 Pillars of the Founder Launch',
          subtitle: 'Every piece in this limited run is manufactured to heirloom-grade tabletop battle standards.',
          columns: [
            { title: "Founder-Grade Cotton", subtitle: "Heavyweight 320 GSM combed battle-tested cotton with reinforced seams.", icon: "👑", bg: "#B45309" },
            { title: "Teleport Dispatch", subtitle: "First-run priority tracked courier shipping across the entire realm.", icon: "⚡", bg: "#047857" },
            { title: "+50 Embers & VIP Code", subtitle: "Early access unlock + 50 Forge Embers ($5) credited to your account!", icon: "🔥", bg: "#9333EA" }
          ]
        },
        {
          id: `catalog-${Date.now() + 2}`,
          type: 'catalog',
          title: 'Founder Edition Artifacts',
          subtitle: 'Limited batch releases reserved for early access VIPs.'
        },
        {
          id: `faq-${Date.now() + 3}`,
          type: 'faq',
          title: 'Launch & Early Access FAQ',
          subtitle: 'Frequently asked questions about early access and 50 Embers rewards.'
        }
      ];
    } else {
      initialSections = [
        {
          id: `hero-${Date.now()}`,
          type: 'hero',
          title: name,
          subtitle: 'Craft your custom landing page message here.',
          buttonText: 'Explore Collection',
          buttonLink: 'catalog',
          backgroundColor: '#FAF8F5',
          textColor: '#1C1917'
        }
      ];
    }

    const newLandingPage: PageLayout = {
      id,
      name,
      slug: cleanSlug,
      isCustom: true,
      isHidden: true,
      isLandingPage: true,
      isLaunchPage: landingPageTemplate === 'launch',
      earlyAccessEnabled: landingPageTemplate === 'launch',
      earlyAccessRewardEmbers: 50,
      launchDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      launchExpirationEnabled: Boolean(landingExpiresAt),
      launchExpiresAt: landingExpiresAt ? new Date(landingExpiresAt).toISOString() : '',
      partnerBadge: 'Exclusive Physical Brand Launch',
      earlyAccessHeadline: `Unlock Early Access: The ${name} Collection`,
      earlyAccessSubtitle: 'Enter your email below to unlock the limited launch collection before the general public, plus claim an instant one-time reward of 50 Forge Embers ($5 in store credits) automatically.',
      hideNavbar: landingHideNavbar,
      hideFooter: landingHideFooter,
      metaTitle: `${name} | Fantasy Forge Creations`,
      metaDescription: `Exclusive landing page for ${name} at Fantasy Forge Creations.`,
      sections: initialSections,
      updatedAt: new Date().toISOString()
    };

    setPages(prev => [...prev, newLandingPage]);
    setSelectedPageId(id);
    setSelectedWidgetId(newLandingPage.sections[0].id);
    setBuilderModal({ type: null });
  };

  // Remove a custom page
  const handleRemovePage = (id: string) => {
    if (id === 'home' || id === 'catalog' || id === 'gallery') {
      setBuilderModal({ type: 'alert', meta: { message: "You cannot remove basic core pages!" } });
      return;
    }
    setBuilderModal({ type: 'delete-page', meta: { id, title: pages.find(p => p.id === id)?.name } });
  };

  const confirmRemovePage = (id: string) => {
    setPages(prev => prev.filter(p => p.id !== id));
    if (selectedPageId === id) {
      setSelectedPageId('home');
      setSelectedWidgetId(null);
    }
    setBuilderModal({ type: null });
  };

  const confirmAddNewPost = () => {
    if (!postTitle.trim()) return;
    const id = postTitle.trim().toLowerCase().replace(/[^a-z0-9]/g, '-');
    
    if (blogPosts.some(p => p.id === id)) {
      setBuilderModal({ type: 'alert', meta: { message: "A blog post with this title or identifier already exists!" } });
      return;
    }

    const scheduledDateObj = postScheduledAt ? new Date(postScheduledAt) : new Date();
    const isFuture = scheduledDateObj.getTime() > Date.now();
    const isoScheduled = scheduledDateObj.toISOString();
    const formattedDate = formatScheduledDate(isoScheduled);

    let status = postPublishMode;
    if (isFuture && status === 'published') {
      status = 'scheduled';
    }

    const newPost = {
      id,
      title: postTitle.trim(),
      excerpt: postExcerpt.trim() || 'A newly forged chronicle of events.',
      coverImage: postCoverImage || 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800',
      author: postAuthor.trim() || 'Guild Scribe',
      category: postCategory || 'Blacksmithing',
      date: formattedDate || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      readTime: '5 min read',
      status,
      scheduledAt: isoScheduled,
      sections: [
        {
          id: `post-hero-${Date.now()}`,
          type: 'hero',
          title: postTitle.trim(),
          subtitle: postExcerpt.trim() || 'A brand new forged article.',
          imageUrl: postCoverImage || 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800',
          backgroundColor: '#1E1B18',
          textColor: '#FFFFFF'
        },
        {
          id: `post-text-${Date.now()}`,
          type: 'text',
          title: 'The Meat of the Lore',
          subtitle: 'Detailed analysis of this quest\'s findings.',
          content: 'This is the body content of your majestic new blog post. Use the sections editor on the right or add new sections (such as Bento grids, Testimonials, or Carousels) to make it look breathtaking!'
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setBlogPosts(prev => [newPost, ...prev]);
    setSelectedBlogPostId(id);
    setBuilderModal({ type: null });

    // Immediately save to permanent local vault and server storage
    savePostPermanently(newPost);
    if (isAdmin) {
      sanitizePostForFirestore(newPost).then(sanitized => {
        setDoc(doc(db, 'posts', id), sanitized, { merge: true }).catch(() => {});
      });
    }

    // Reset inputs
    setPostTitle('');
    setPostExcerpt('');
    setPostAuthor('');
    setPostCoverImage('');
    setPostScheduledAt('');
    setPostPublishMode('published');
  };

  const confirmRemovePost = async (id: string) => {
    try {
      setBlogPosts(prev => prev.filter(p => p.id !== id));
      if (selectedBlogPostId === id) {
        setSelectedBlogPostId(null);
      }
      await deletePostPermanently(id);
      setBuilderModal({ type: null });
    } catch (err) {
      console.error("Failed to delete post:", err);
      setBuilderModal({ type: 'alert', meta: { message: "Failed to delete post: " + String(err) } });
    }
  };

  const handleMovePage = (id: string, direction: 'up' | 'down') => {
    const idx = pages.findIndex(p => p.id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= pages.length) return;
    
    const newPages = [...pages];
    const [removed] = newPages.splice(idx, 1);
    newPages.splice(targetIdx, 0, removed);
    setPages(newPages);
  };

  const handleTogglePageHidden = (id: string) => {
    setPages(prev => prev.map(p => {
      if (p.id === id) {
        return { ...p, isHidden: !p.isHidden };
      }
      return p;
    }));
  };

  const handleRenamePage = (id: string, newName: string) => {
    if (!newName.trim()) return;
    setPages(prev => prev.map(p => {
      if (p.id === id) {
        return { ...p, name: newName.trim() };
      }
      return p;
    }));
    setEditingPageId(null);
  };

  return (
    <div id="site_builder_view" className="bg-gray-50 dark:bg-stone-900 rounded-[32px] border border-gray-100 dark:border-stone-800 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 min-h-[720px] max-w-7xl mx-auto">
      
      {/* Top Action & Publishing Bar spanning all columns */}
      <div className="lg:col-span-12 bg-white dark:bg-stone-900 px-6 py-3.5 border-b border-gray-100 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 rounded-xl">
            <Layout size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-gray-900 dark:text-stone-100 font-heading">
                Store Layout & Page Studio
              </h2>
              <span className="text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300/40 dark:border-amber-800/50 px-2 py-0.5 rounded-full">
                {builderMode === 'posts' ? 'Chronicles / Blog Mode' : `Page: ${activePage?.name || 'Home'}`}
              </span>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-stone-400">
              Drag sections, customize theme branding, and publish updates live to your storefront.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleRevertToOriginalStorefront}
            disabled={revertingOriginal}
            className="text-xs font-bold text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-200 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 px-3.5 py-2 rounded-xl border border-amber-200 dark:border-amber-800/70 transition-colors cursor-pointer flex items-center gap-1.5"
            title="Restore original banners, full customer gallery, and classic theme"
          >
            <Undo2 size={13} className={revertingOriginal ? "animate-spin" : ""} />
            <span>{revertingOriginal ? "Restoring..." : revertSuccess ? "Restored!" : "Restore Classic Storefront"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAiArchitectModal(true)}
            className="text-xs font-black text-amber-950 dark:text-amber-100 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-500 hover:to-amber-700 px-3.5 py-2 rounded-xl shadow-md shadow-amber-500/20 border border-amber-300 dark:border-amber-500 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
            title="Generate custom pages, looks, and functions from natural language prompts using verified widgets"
          >
            <Sparkles size={14} className="text-amber-950 dark:text-amber-100 animate-spin-slow" />
            <span>✨ AI Page Architect</span>
          </button>

          {onNavigateHome && (
            <button
              onClick={onNavigateHome}
              className="text-xs font-bold text-gray-600 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100 bg-gray-50 dark:bg-stone-800 hover:bg-gray-100 dark:hover:bg-stone-700 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-stone-700 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Eye size={13} />
              <span>View Live Store</span>
            </button>
          )}

          {themeCtx && (
            <button
              type="button"
              onClick={themeCtx.toggleTheme}
              className="text-xs font-bold text-gray-600 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100 bg-gray-50 dark:bg-stone-800 hover:bg-gray-100 dark:hover:bg-stone-700 px-3 py-2 rounded-xl border border-gray-200 dark:border-stone-700 transition-colors cursor-pointer flex items-center gap-1.5"
              title={themeCtx.isDark ? "Switch to Parchment (Light) Mode" : "Switch to Obsidian Forge (Dark) Mode"}
            >
              {themeCtx.isDark ? (
                <>
                  <Sun size={13} className="text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon size={13} className="text-stone-500" />
                  <span>Dark</span>
                </>
              )}
            </button>
          )}

          <button
            id="top_right_publish_button"
            onClick={handlePublish}
            disabled={isSaving || (builderMode === 'posts' && !isAdmin)}
            className={cn(
              "text-xs font-black px-4 py-2.5 rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed",
              saveSuccess
                ? "bg-emerald-600 text-white shadow-emerald-500/20 ring-2 ring-emerald-500/40"
                : (builderMode === 'posts' && !isAdmin)
                  ? "bg-stone-500 text-stone-200"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20"
            )}
            title={builderMode === 'posts' && !isAdmin ? "Read-Only: Admin role required to publish" : "Publish layout, brand style, and articles to the live store"}
          >
            {isSaving ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Publishing to Live...</span>
              </>
            ) : saveSuccess ? (
              <>
                <CheckCircle2 size={14} />
                <span>Published to Live Store!</span>
              </>
            ) : (
              <>
                <Sparkles size={14} />
                <span>Publish Live Layout</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Read-Only mode banner for non-admins in blog / chronicles mode */}
      {builderMode === 'posts' && !isAdmin && (
        <div className="lg:col-span-12 bg-amber-500/10 border-b border-amber-500/25 px-6 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>Read-Only Mode:</strong> Only authenticated administrators with the 'admin' role in their Firestore profile can edit or publish articles.
            </span>
          </div>
          <span className="text-[10px] font-mono uppercase bg-amber-500/20 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded font-bold">
            Read-Only
          </span>
        </div>
      )}

      {/* Sidebar - Property Editors & Controls */}
      <div className="lg:col-span-4 border-r border-gray-100 dark:border-stone-800 bg-white dark:bg-stone-900 flex flex-col min-h-[720px]">
        {/* Header Tabs Button Grid */}
        <div className="grid grid-cols-5 border-b border-gray-100 dark:border-stone-800 p-1.5 gap-1 bg-gray-50/50 dark:bg-stone-950/50">
          <button
            onClick={() => setActiveTab('layout')}
            className={cn(
              "flex flex-col items-center justify-center p-1.5 rounded-lg font-bold text-[9px] cursor-pointer transition-all",
              activeTab === 'layout' 
                ? "bg-white dark:bg-stone-800 text-gray-900 dark:text-stone-100 border border-gray-100 dark:border-stone-700 shadow-sm" 
                : "text-gray-400 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
            )}
            title="Layout sections"
          >
            <Layout size={12} className="text-teal-500 mb-0.5" />
            <span>Layout</span>
          </button>
          <button
            onClick={() => setActiveTab('brand')}
            className={cn(
              "flex flex-col items-center justify-center p-1.5 rounded-lg font-bold text-[9px] cursor-pointer transition-all",
              activeTab === 'brand' 
                ? "bg-white dark:bg-stone-800 text-gray-900 dark:text-stone-100 border border-gray-100 dark:border-stone-700 shadow-sm" 
                : "text-gray-400 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
            )}
            title="General Style"
          >
            <Paintbrush size={12} className="text-orange-500 mb-0.5" />
            <span>Brand</span>
          </button>
          <button
            onClick={() => setActiveTab('header')}
            className={cn(
              "flex flex-col items-center justify-center p-1.5 rounded-lg font-bold text-[9px] cursor-pointer transition-all",
              activeTab === 'header' 
                ? "bg-white dark:bg-stone-800 text-gray-900 dark:text-stone-100 border border-gray-100 dark:border-stone-700 shadow-sm" 
                : "text-gray-400 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
            )}
            title="Header Options"
          >
            <Layout size={12} className="text-blue-500 mb-0.5 rotate-180" />
            <span>Header</span>
          </button>
          <button
            onClick={() => setActiveTab('footer')}
            className={cn(
              "flex flex-col items-center justify-center p-1.5 rounded-lg font-bold text-[9px] cursor-pointer transition-all",
              activeTab === 'footer' 
                ? "bg-white dark:bg-stone-800 text-gray-900 dark:text-stone-100 border border-gray-100 dark:border-stone-700 shadow-sm" 
                : "text-gray-400 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
            )}
            title="Footer Options"
          >
            <Settings size={12} className="text-emerald-500 mb-0.5" />
            <span>Footer</span>
          </button>
          <button
            onClick={() => setActiveTab('popup')}
            className={cn(
              "flex flex-col items-center justify-center p-1.5 rounded-lg font-bold text-[9px] cursor-pointer transition-all",
              activeTab === 'popup' 
                ? "bg-white dark:bg-stone-800 text-gray-900 dark:text-stone-100 border border-gray-100 dark:border-stone-700 shadow-sm" 
                : "text-gray-400 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
            )}
            title="Popups Customization"
          >
            <Sparkles size={12} className="text-purple-500 mb-0.5" />
            <span>Popups</span>
          </button>
        </div>

        {/* Content Panel */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-6">
          {activeTab === 'layout' && (
            <>
              {/* Builder Mode Selector */}
              <div className="flex rounded-xl bg-gray-150 dark:bg-stone-800 p-1">
                <button
                  onClick={() => { setBuilderMode('pages'); setSelectedWidgetId(null); }}
                  className={cn(
                    "flex-1 py-1.5 text-center text-xs font-bold rounded-lg cursor-pointer transition-all",
                    builderMode === 'pages' 
                      ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-sm" 
                      : "text-gray-500 dark:text-stone-400 hover:text-gray-950 dark:hover:text-stone-200"
                  )}
                >
                  Website Pages
                </button>
                <button
                  onClick={() => { 
                    setBuilderMode('posts'); 
                    setSelectedWidgetId(null); 
                    if (blogPosts.length > 0 && !selectedBlogPostId) {
                      setSelectedBlogPostId(blogPosts[0].id); 
                    }
                  }}
                  className={cn(
                    "flex-1 py-1.5 text-center text-xs font-bold rounded-lg cursor-pointer transition-all flex items-center justify-center gap-1.5",
                    builderMode === 'posts' 
                      ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-sm" 
                      : "text-gray-500 dark:text-stone-400 hover:text-gray-950 dark:hover:text-stone-200"
                  )}
                >
                  <BookOpen size={11} className={builderMode === 'posts' ? "text-amber-500" : ""} />
                  Blog Posts
                </button>
              </div>

              {builderMode === 'pages' ? (
                /* Pages Directory */
                <div>
                  <div className="flex justify-between items-center mb-2.5">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 font-mono">Pages & Landings</h4>
                    <div className="flex items-center gap-1.5">
                      <button 
                        onClick={() => setShowAiArchitectModal(true)}
                        className="text-[10px] font-black text-amber-900 dark:text-amber-200 bg-gradient-to-r from-amber-100 to-amber-200 dark:from-amber-950/80 dark:to-amber-900/80 hover:from-amber-200 hover:to-amber-300 dark:hover:from-amber-900 dark:hover:to-amber-800 border border-amber-300 dark:border-amber-700/80 px-2 py-1 rounded-lg cursor-pointer flex items-center gap-1 transition-all shadow-2xs active:scale-95"
                        title="Prompt AI to generate a page using verified widgets"
                      >
                        <Sparkles size={10} className="text-amber-600 dark:text-amber-400" /> ✨ AI Page
                      </button>
                      <button 
                        onClick={handleAddNewLandingPage}
                        className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200/70 dark:border-indigo-800/60 px-2 py-1 rounded-lg cursor-pointer flex items-center gap-1 transition-colors shadow-2xs"
                        title="Create a dedicated landing page with unique URL"
                      >
                        <Rocket size={10} className="text-indigo-600 dark:text-indigo-400" /> + Landing Page
                      </button>
                      <button 
                        onClick={handleAddNewPage}
                        className="text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/50 border border-teal-200/70 dark:border-teal-800/60 px-2 py-1 rounded-lg cursor-pointer flex items-center gap-1 transition-colors"
                        title="Add a custom tab page"
                      >
                        <Plus size={10} /> + Page
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {pages.map(page => (
                      <div 
                        key={page.id} 
                        onClick={() => { setSelectedPageId(page.id); setSelectedWidgetId(null); }}
                        className={cn(
                          "group flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all",
                          selectedPageId === page.id 
                            ? page.isLandingPage
                              ? "bg-indigo-50/30 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-200 font-bold shadow-2xs"
                              : "bg-teal-50/20 dark:bg-teal-950/40 border-teal-100 dark:border-teal-800 text-teal-950 dark:text-teal-200 font-bold shadow-2xs" 
                            : "bg-white dark:bg-stone-850 border-gray-150 dark:border-stone-800 text-gray-700 dark:text-stone-300 hover:bg-gray-50 dark:hover:bg-stone-800"
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {page.isLaunchPage ? (
                            <Flame size={14} className={selectedPageId === page.id ? "text-amber-500 fill-amber-500 animate-pulse" : "text-amber-500"} />
                          ) : page.isLandingPage ? (
                            <Rocket size={14} className={selectedPageId === page.id ? "text-indigo-600 dark:text-indigo-400 animate-pulse" : "text-indigo-500"} />
                          ) : (
                            <FileText size={14} className={selectedPageId === page.id ? "text-teal-600 dark:text-teal-400 animate-pulse" : "text-gray-400 dark:text-stone-500"} />
                          )}
                          {editingPageId === page.id ? (
                            <input
                              type="text"
                              value={editingPageName}
                              onChange={(e) => setEditingPageName(e.target.value)}
                              onBlur={() => handleRenamePage(page.id, editingPageName)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenamePage(page.id, editingPageName);
                                if (e.key === 'Escape') setEditingPageId(null);
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs px-1.5 py-0.5 border border-teal-300 dark:border-teal-600 rounded focus:outline-none focus:border-teal-500 font-normal bg-white dark:bg-stone-800 text-gray-900 dark:text-stone-100 w-full max-w-[140px]"
                              autoFocus
                            />
                          ) : (
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs truncate">{page.name}</span>
                              {(page.isLandingPage || page.isLaunchPage) && (
                                <span className="text-[9px] font-mono text-indigo-600 dark:text-indigo-400 font-semibold truncate">
                                  {page.id === 'capitalism-launch' ? '/capitalism-launch' : `/landing/${page.slug || page.id}`}
                                </span>
                              )}
                            </div>
                          )}
                          {page.isLaunchPage && (
                            <span className="text-[8px] font-mono px-1.5 py-0.5 bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 rounded font-bold shrink-0">LAUNCH</span>
                          )}
                          {isLaunchPageExpired(page) && (
                            <span
                              className="text-[8px] font-mono px-1.5 py-0.5 bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 rounded font-bold shrink-0"
                              title={`Expired on ${formatLaunchExpirationLabel(page.launchExpiresAt)}`}
                            >
                              EXPIRED
                            </span>
                          )}
                          {!isLaunchPageExpired(page) && page.launchExpirationEnabled !== false && page.launchExpiresAt && (
                            <span
                              className="text-[8px] font-mono px-1.5 py-0.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded font-bold shrink-0"
                              title={`Stops showing on ${formatLaunchExpirationLabel(page.launchExpiresAt)}`}
                            >
                              ⏳ Scheduled End
                            </span>
                          )}
                          {page.isLandingPage && !page.isLaunchPage && (
                            <span className="text-[8px] font-mono px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 rounded font-bold shrink-0">LP</span>
                          )}
                          {page.isCustom && !page.isLandingPage && (
                            <span className="text-[8px] font-mono px-1 bg-gray-100 dark:bg-stone-800 text-gray-500 dark:text-stone-400 rounded font-normal shrink-0">custom</span>
                          )}
                          {page.isHidden && !page.isLandingPage && (
                            <span className="text-[8px] font-mono px-1.5 py-0.5 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900/60 rounded-md font-bold shrink-0">hidden</span>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          {page.isLandingPage && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copyLandingUrl(page.slug || page.id);
                              }}
                              className="p-1 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 rounded text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 cursor-pointer"
                              title="Copy Dedicated Landing Page URL"
                            >
                              {copiedLandingSlug === (page.slug || page.id) ? (
                                <Check size={11} className="text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy size={11} />
                              )}
                            </button>
                          )}
                          {page.isLandingPage && (
                            <a
                              href={`/landing/${page.slug || page.id}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="p-1 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 rounded text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 cursor-pointer"
                              title="Open Live Landing Page in new tab"
                            >
                              <ExternalLink size={11} />
                            </a>
                          )}
                          <button
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              setEditingPageId(page.id); 
                              setEditingPageName(page.name); 
                            }}
                            className="p-1 hover:bg-gray-100 dark:hover:bg-stone-700 rounded text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200 cursor-pointer"
                            title="Rename Page"
                          >
                            <Pencil size={11} />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleMovePage(page.id, 'up'); }}
                            className="p-1 hover:bg-gray-100 dark:hover:bg-stone-700 rounded text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200 cursor-pointer"
                            title="Move Tab Left/Up"
                          >
                            <MoveUp size={11} />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleMovePage(page.id, 'down'); }}
                            className="p-1 hover:bg-gray-100 dark:hover:bg-stone-700 rounded text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200 cursor-pointer"
                            title="Move Tab Right/Down"
                          >
                            <MoveDown size={11} />
                          </button>
                          {!page.isLandingPage && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleTogglePageHidden(page.id); }}
                              className={cn(
                                "p-1 rounded cursor-pointer",
                                page.isHidden 
                                  ? "text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/50" 
                                  : "text-slate-400 hover:bg-slate-100 dark:hover:bg-stone-700"
                              )}
                              title={page.isHidden ? "Hidden Page (External Landing Only)" : "Public Menu Tab"}
                            >
                              {page.isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
                            </button>
                          )}
                          {page.isCustom ? (
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleRemovePage(page.id); }}
                              className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                              title="Delete page"
                            >
                              <Trash2 size={11} />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* Blog Posts Directory */
                <div className="space-y-4">
                  {/* Top Publish Live Layout Button */}
                  <div className="bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/40 p-2.5 rounded-2xl flex items-center justify-between gap-2 shadow-2xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg shrink-0">
                        <Sparkles size={14} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-black text-amber-950 dark:text-amber-200 truncate leading-tight">Publish Blog & Layout</div>
                        <div className="text-[9px] text-amber-700 dark:text-amber-400 font-medium truncate">Sync live articles to website</div>
                      </div>
                    </div>
                    <button
                      onClick={handlePublish}
                      disabled={isSaving}
                      className={cn(
                        "px-3 py-1.5 rounded-xl font-black text-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0 shadow-xs",
                        saveSuccess 
                          ? "bg-emerald-600 text-white" 
                          : "bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950"
                      )}
                    >
                      {isSaving ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          <span>Publishing...</span>
                        </>
                      ) : saveSuccess ? (
                        <>
                          <CheckCircle2 size={12} />
                          <span>Published!</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={12} />
                          <span>Publish Live</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2.5">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400 font-mono">Blog Posts</h4>
                      <button 
                        onClick={() => {
                          setPostTitle('');
                          setPostExcerpt('');
                          setPostAuthor('');
                          setPostCoverImage('');
                          setBuilderModal({ type: 'add-post' });
                        }}
                        className="text-[10px] font-bold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200/50 dark:border-amber-800/60 px-2 py-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/60 cursor-pointer flex items-center gap-1"
                      >
                        <Plus size={10} /> Write Article
                      </button>
                    </div>

                    {/* ⚡ Gemini Spark Automatic Draft Generator Panel */}
                    <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-900 text-amber-50 rounded-2xl p-3.5 border border-amber-600/30 shadow-lg mb-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Sparkles size={14} className="text-amber-400 animate-spin" style={{ animationDuration: '4s' }} />
                          <span className="text-xs font-black tracking-wide text-amber-200">Gemini Spark AI Writer</span>
                        </div>
                        <span className="text-[8px] font-mono px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold uppercase">
                          Hands-Free AI
                        </span>
                      </div>

                      <p className="text-[9.5px] text-stone-300 leading-snug">
                        Auto-generate complete, formatted blog article drafts directly into your store library using Gemini 3.6.
                      </p>

                      {sparkSuccessMsg && (
                        <div className="bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 p-2 rounded-xl text-[10px] font-bold flex items-center gap-1.5 animate-fadeIn">
                          <CheckCircle2 size={12} className="shrink-0 text-emerald-400" />
                          <span>{sparkSuccessMsg}</span>
                        </div>
                      )}

                      <div className="space-y-2">
                        <input
                          type="text"
                          placeholder="Topic: e.g. 5 Secrets for Oiling Leather Armor..."
                          value={sparkTopic}
                          onChange={(e) => setSparkTopic(e.target.value)}
                          disabled={sparkGenerating}
                          className="w-full bg-stone-950/80 border border-amber-700/40 rounded-xl px-2.5 py-1.5 text-[10px] text-amber-100 placeholder-stone-500 focus:outline-none focus:border-amber-400 font-medium"
                        />

                        <div className="flex items-center gap-1.5">
                          <select
                            value={sparkCategory}
                            onChange={(e) => setSparkCategory(e.target.value)}
                            disabled={sparkGenerating}
                            className="bg-stone-950 border border-amber-700/40 text-amber-200 rounded-xl px-2 py-1.5 text-[9px] font-bold focus:outline-none focus:border-amber-400 flex-1"
                          >
                            {availableCategories.map(cat => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>

                          <button
                            onClick={() => handleGenerateSparkDraft()}
                            disabled={sparkGenerating}
                            className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-[10px] px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-md flex items-center gap-1 disabled:opacity-50 shrink-0"
                          >
                            {sparkGenerating ? (
                              <>
                                <Loader2 size={11} className="animate-spin" />
                                <span>Drafting...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles size={11} />
                                <span>Spark Draft</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setUploadModalInitialTab('file');
                              setShowUploadModal(true);
                            }}
                            className="flex-1 bg-amber-500 hover:bg-amber-400 text-stone-950 font-black rounded-xl py-1 text-[9px] cursor-pointer transition-all flex items-center justify-center gap-1 shadow-sm"
                            title="Upload article (.json, .pdf, Google Docs, Word file)"
                          >
                            <Upload size={10} className="text-stone-950" />
                            <span>Upload Article</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setUploadModalInitialTab('paste');
                              setShowUploadModal(true);
                            }}
                            className="flex-1 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl py-1 text-[9px] font-extrabold cursor-pointer transition-all flex items-center justify-center gap-1"
                            title="Copy and paste JSON code"
                          >
                            <ClipboardPaste size={10} className="text-amber-400" />
                            <span>📋 Paste JSON</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Master Article Manager Trigger Banner */}
                    <button
                      type="button"
                      onClick={() => setShowArticleLibraryModal(true)}
                      className="w-full mb-3 bg-gradient-to-r from-stone-900 via-amber-950 to-stone-900 text-amber-200 hover:text-amber-100 border border-amber-500/40 hover:border-amber-400 rounded-xl py-2 px-3 text-[10px] font-black cursor-pointer transition-all shadow-md flex items-center justify-between group"
                    >
                      <span className="flex items-center gap-2">
                        <BookOpen size={14} className="text-amber-400" />
                        <span>Master Article Library ({blogPosts.length})</span>
                      </span>
                      <span className="bg-amber-500 text-stone-950 text-[9px] px-2 py-0.5 rounded-lg font-mono font-black group-hover:scale-105 transition-transform flex items-center gap-1 shadow">
                        <span>Grid / Table View</span>
                        <Maximize2 size={10} />
                      </span>
                    </button>

                    {/* Compact Filter & Search Panel */}
                    <div className="bg-amber-50/10 dark:bg-stone-900/40 border border-amber-100/50 dark:border-stone-800 rounded-xl p-2.5 mb-3 space-y-2">
                      <div className="relative">
                        <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" />
                        <input
                          type="text"
                          placeholder="Search title / author..."
                          value={postSearchTerm}
                          onChange={(e) => setPostSearchTerm(e.target.value)}
                          className="w-full pl-7 pr-2 py-1 bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-750 rounded-lg text-[10px] font-medium focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500"
                        />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={postCategoryFilter}
                          onChange={(e) => setPostCategoryFilter(e.target.value)}
                          className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-750 rounded-lg p-1 text-[9px] font-bold focus:outline-none focus:border-amber-500 text-gray-700 dark:text-stone-200"
                        >
                          <option value="all">All Categories</option>
                          {availableCategories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                        
                        <select
                          value={postStatusFilter}
                          onChange={(e) => setPostStatusFilter(e.target.value as any)}
                          className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-750 rounded-lg p-1 text-[9px] font-bold focus:outline-none focus:border-amber-500 text-gray-700 dark:text-stone-200"
                        >
                          <option value="all">All Statuses</option>
                          <option value="published">Live Only</option>
                          <option value="draft">Drafts Only</option>
                        </select>
                      </div>
                    </div>

                    {filteredBlogPostsForSidebar.length === 0 ? (
                      <div className="border border-dashed border-gray-200 dark:border-stone-800 rounded-xl p-5 text-center text-[10px] text-gray-400 dark:text-stone-500 bg-gray-50/50 dark:bg-stone-900/30">
                        No articles match filters. Draft a new one or clear search terms!
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto pr-1">
                        {filteredBlogPostsForSidebar.map(post => {
                          const isSelected = selectedBlogPostId === post.id;
                          const isLive = post.status === 'published';
                          return (
                            <div 
                              key={post.id} 
                              onClick={() => { setSelectedBlogPostId(post.id); setSelectedWidgetId(null); }}
                              className={cn(
                                "group flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all",
                                isSelected 
                                  ? "bg-amber-50/30 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-stone-900 dark:text-stone-100 font-bold shadow-xs ring-1 ring-amber-400/20" 
                                  : "bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800/60"
                              )}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <BookOpen size={13} className={isSelected ? "text-amber-600 dark:text-amber-400 animate-pulse shrink-0" : "text-stone-400 dark:text-stone-500 shrink-0"} />
                                <div className="flex flex-col min-w-0 flex-1">
                                  <span className="text-[11px] truncate font-bold leading-tight text-stone-900 dark:text-stone-100">{post.title}</span>
                                  <span className="text-[8.5px] text-stone-400 dark:text-stone-500 truncate leading-none mt-0.5">{post.author || 'Guild Scribe'} &bull; {post.category || 'Guild Guides'}</span>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                {/* Always-visible status badge button */}
                                {(() => {
                                  const timing = getArticleTimingStatus(post);
                                  return (
                                    <span
                                      className={cn(
                                        "px-2 py-0.5 rounded-full text-[8px] font-mono font-black border transition-all flex items-center gap-1 shadow-2xs shrink-0",
                                        timing.badgeClass
                                      )}
                                      title={timing.description}
                                    >
                                      {timing.label === 'Scheduled' && '⏰ SCHED'}
                                      {timing.label === 'Backdated' && '📜 BACK'}
                                      {timing.label === 'Live' && '🟢 LIVE'}
                                      {timing.label === 'Draft' && '🟡 DRAFT'}
                                    </span>
                                  );
                                })()}

                                <button 
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); setBuilderModal({ type: 'delete-post', meta: { id: post.id, title: post.title } }); }}
                                  className="text-stone-400 hover:text-red-600 dark:hover:text-red-400 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer transition-colors"
                                  title="Delete article"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Metadata Editor Area */}
                  {activePost && (
                    <div className="bg-amber-50/20 dark:bg-stone-900/60 border border-amber-100/50 dark:border-stone-800 rounded-2xl p-4 space-y-3">
                      {(() => {
                        const timing = getArticleTimingStatus(activePost);
                        const currentDatetimeLocal = toDatetimeLocalString(activePost.scheduledAt || activePost.date || activePost.createdAt);

                        const updateArticleDate = (newIsoStr: string) => {
                          const d = new Date(newIsoStr);
                          if (isNaN(d.getTime())) return;
                          const formatted = formatScheduledDate(newIsoStr);
                          const isFuture = d.getTime() > Date.now();

                          setBlogPosts(prev => prev.map(p => {
                            if (p.id === activePost.id) {
                              const updatedPost = {
                                ...p,
                                scheduledAt: newIsoStr,
                                date: formatted || p.date,
                                status: isFuture ? 'scheduled' : (p.status === 'scheduled' ? 'published' : p.status),
                                updatedAt: new Date().toISOString()
                              };
                              savePostPermanently(updatedPost, pages);
                              if (isAdmin) {
                                sanitizePostForFirestore(updatedPost).then(sanitized => {
                                  setDoc(doc(db, 'posts', updatedPost.id), sanitized, { merge: true }).catch(() => {});
                                });
                              }
                              return updatedPost;
                            }
                            return p;
                          }));
                        };

                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <h4 className="text-[9px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400 font-mono">Article Properties</h4>
                              <span className={cn(
                                "text-[9px] font-mono font-black px-2 py-0.5 rounded-full border",
                                timing.badgeClass
                              )}>
                                {timing.label === 'Scheduled' && `⏰ SCHEDULED`}
                                {timing.label === 'Backdated' && `📜 BACKDATED`}
                                {timing.label === 'Live' && `🟢 LIVE`}
                                {timing.label === 'Draft' && `🟡 DRAFT`}
                              </span>
                            </div>

                            {/* Publishing Status Segmented Toggle */}
                            <div className="space-y-1">
                              <label className="block text-[8px] font-black uppercase text-stone-400 dark:text-stone-400 font-mono">Publishing Status</label>
                              <div className="grid grid-cols-3 gap-1 bg-white dark:bg-stone-950 p-1 rounded-xl border border-stone-200 dark:border-stone-800 shadow-2xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBlogPosts(prev => prev.map(p => {
                                      if (p.id === activePost.id) {
                                        const nowIso = new Date().toISOString();
                                        const updatedPost = { 
                                          ...p, 
                                          status: 'published' as const,
                                          scheduledAt: nowIso,
                                          date: formatScheduledDate(nowIso),
                                          updatedAt: nowIso
                                        };
                                        savePostPermanently(updatedPost, pages);
                                        if (isAdmin) {
                                          sanitizePostForFirestore(updatedPost).then(sanitized => {
                                            setDoc(doc(db, 'posts', updatedPost.id), sanitized, { merge: true }).catch(() => {});
                                          });
                                        }
                                        return updatedPost;
                                      }
                                      return p;
                                    }));
                                  }}
                                  className={cn(
                                    "py-1.5 px-1 rounded-lg text-[9px] font-black flex items-center justify-center gap-1 transition-all cursor-pointer",
                                    activePost.status === 'published' && timing.type !== 'scheduled'
                                      ? "bg-emerald-600 text-white shadow-xs"
                                      : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-900"
                                  )}
                                >
                                  <span>🟢 Live</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setBlogPosts(prev => prev.map(p => {
                                      if (p.id === activePost.id) {
                                        const futureTime = activePost.scheduledAt && new Date(activePost.scheduledAt).getTime() > Date.now() 
                                          ? activePost.scheduledAt 
                                          : new Date(Date.now() + 86400000).toISOString();
                                        const updatedPost = { 
                                          ...p, 
                                          status: 'scheduled' as const,
                                          scheduledAt: futureTime,
                                          date: formatScheduledDate(futureTime),
                                          updatedAt: new Date().toISOString()
                                        };
                                        savePostPermanently(updatedPost, pages);
                                        if (isAdmin) {
                                          sanitizePostForFirestore(updatedPost).then(sanitized => {
                                            setDoc(doc(db, 'posts', updatedPost.id), sanitized, { merge: true }).catch(() => {});
                                          });
                                        }
                                        return updatedPost;
                                      }
                                      return p;
                                    }));
                                  }}
                                  className={cn(
                                    "py-1.5 px-1 rounded-lg text-[9px] font-black flex items-center justify-center gap-1 transition-all cursor-pointer",
                                    timing.type === 'scheduled'
                                      ? "bg-indigo-600 text-white shadow-xs"
                                      : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-900"
                                  )}
                                >
                                  <span>⏰ Scheduled</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setBlogPosts(prev => prev.map(p => {
                                      if (p.id === activePost.id) {
                                        const updatedPost = {
                                          ...p,
                                          status: 'draft' as const,
                                          updatedAt: new Date().toISOString()
                                        };
                                        savePostPermanently(updatedPost, pages);
                                        if (isAdmin) {
                                          sanitizePostForFirestore(updatedPost).then(sanitized => {
                                            setDoc(doc(db, 'posts', updatedPost.id), sanitized, { merge: true }).catch(() => {});
                                          });
                                        }
                                        return updatedPost;
                                      }
                                      return p;
                                    }));
                                  }}
                                  className={cn(
                                    "py-1.5 px-1 rounded-lg text-[9px] font-black flex items-center justify-center gap-1 transition-all cursor-pointer",
                                    activePost.status === 'draft'
                                      ? "bg-amber-600 text-white shadow-xs"
                                      : "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-900"
                                  )}
                                >
                                  <span>🟡 Draft</span>
                                </button>
                              </div>
                            </div>

                            {/* Publish Date & Time Control */}
                            <div className="space-y-1 bg-white dark:bg-stone-950 p-2.5 rounded-xl border border-stone-200 dark:border-stone-800">
                              <div className="flex items-center justify-between">
                                <label className="block text-[8px] font-black uppercase text-stone-500 dark:text-stone-400 font-mono flex items-center gap-1">
                                  <Calendar size={10} className="text-amber-600 dark:text-amber-400" />
                                  <span>Publish Date & Time</span>
                                </label>
                                <span className="text-[8px] font-mono text-stone-400 dark:text-stone-500">{activePost.date}</span>
                              </div>
                              <input
                                type="datetime-local"
                                value={currentDatetimeLocal}
                                onChange={(e) => updateArticleDate(e.target.value)}
                                className="w-full bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-750 rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-stone-800 dark:text-stone-100 focus:outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-stone-850"
                              />

                              {/* Quick Presets */}
                              <div className="flex flex-wrap gap-1 pt-1">
                                <button
                                  type="button"
                                  onClick={() => updateArticleDate(new Date().toISOString())}
                                  className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 cursor-pointer"
                                  title="Set to current date & time"
                                >
                                  ⚡ Now
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateArticleDate(new Date(Date.now() + 86400000).toISOString())}
                                  className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 cursor-pointer"
                                  title="Schedule for tomorrow (+24h)"
                                >
                                  ⏰ +1 Day
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateArticleDate(new Date(Date.now() + 7 * 86400000).toISOString())}
                                  className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 cursor-pointer"
                                  title="Schedule for next week (+7 days)"
                                >
                                  ⏰ +1 Week
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateArticleDate(new Date(Date.now() - 30 * 86400000).toISOString())}
                                  className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-800 dark:text-purple-300 cursor-pointer"
                                  title="Backdate 30 days ago"
                                >
                                  📜 -1 Month
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateArticleDate(new Date(Date.now() - 365 * 86400000).toISOString())}
                                  className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-800 dark:text-purple-300 cursor-pointer"
                                  title="Backdate 1 year ago"
                                >
                                  📜 -1 Year
                                </button>
                              </div>

                              {/* Timing Status Message */}
                              <div className="text-[9px] font-mono p-1.5 rounded-lg bg-stone-100 dark:bg-stone-900 text-stone-600 dark:text-stone-300 mt-1 border border-stone-200/50 dark:border-stone-800">
                                {timing.type === 'scheduled' && (
                                  <span className="text-indigo-800 dark:text-indigo-300 font-bold flex items-center gap-1">
                                    <Clock size={10} />
                                    <span>Scheduled for {timing.scheduledText}. Will publish automatically.</span>
                                  </span>
                                )}
                                {timing.type === 'backdated' && (
                                  <span className="text-purple-800 dark:text-purple-300 font-bold flex items-center gap-1">
                                    <History size={10} />
                                    <span>Backdated to {timing.dateText}. Appears chronologically in past archives.</span>
                                  </span>
                                )}
                                {timing.type === 'published' && (
                                  <span className="text-emerald-800 dark:text-emerald-300 font-bold flex items-center gap-1">
                                    <CheckCircle size={10} />
                                    <span>Live article published immediately.</span>
                                  </span>
                                )}
                                {timing.type === 'draft' && (
                                  <span className="text-amber-800 dark:text-amber-300 font-bold flex items-center gap-1">
                                    <Info size={10} />
                                    <span>Private draft. Invisible to public readers.</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                      
                      <div className="space-y-1">
                        <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Title</label>
                        <input
                          type="text"
                          value={activePost.title || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, title: val } : p));
                          }}
                          className="w-full bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Excerpt / Short Summary</label>
                        <textarea
                          value={activePost.excerpt || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, excerpt: val } : p));
                          }}
                          rows={2}
                          className="w-full bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100 resize-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Author</label>
                          <input
                            type="text"
                            value={activePost.author || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, author: val } : p));
                            }}
                            className="w-full bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono flex items-center justify-between">
                            <span>Category</span>
                            <button
                              type="button"
                              onClick={() => setShowAddCategoryInline(!showAddCategoryInline)}
                              className="text-[8px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-wider hover:underline"
                            >
                              {showAddCategoryInline ? "[Cancel]" : "+ Add Custom"}
                            </button>
                          </label>
                          {showAddCategoryInline ? (
                            <div className="flex gap-1 bg-white dark:bg-stone-950 p-1 rounded-xl border border-amber-100 dark:border-stone-800">
                              <input
                                type="text"
                                placeholder="New category name"
                                value={newCategoryInput}
                                onChange={(e) => setNewCategoryInput(e.target.value)}
                                className="flex-1 bg-gray-50 dark:bg-stone-900 rounded-lg px-2 py-1 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const val = newCategoryInput.trim();
                                  if (val) {
                                    if (!availableCategories.includes(val)) {
                                      setAvailableCategories(prev => [...prev, val]);
                                    }
                                    setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, category: val } : p));
                                    setNewCategoryInput('');
                                    setShowAddCategoryInline(false);
                                  }
                                }}
                                className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold"
                              >
                                Add
                              </button>
                            </div>
                          ) : (
                            <select
                              value={activePost.category || 'Blacksmithing'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, category: val } : p));
                              }}
                              className="w-full bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2 py-1.5 text-xs font-bold focus:outline-none focus:border-amber-500 text-gray-800 dark:text-stone-200"
                            >
                              {availableCategories.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Cover Image</label>
                          <button
                            type="button"
                            onClick={() => setShowPostCoverModal(true)}
                            className="text-[9px] font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 flex items-center gap-1 cursor-pointer transition-colors"
                            title="Open Cover Image library, presets & upload modal"
                          >
                            <Camera size={11} />
                            <span>Change Cover...</span>
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={activePost.coverImage || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setBlogPosts(prev => prev.map(p => {
                                if (p.id !== activePost.id) return p;
                                const updatedSections = Array.isArray(p.sections)
                                  ? p.sections.map((s, idx) => (s.type === 'hero' || (idx === 0 && !s.type) ? { ...s, imageUrl: val } : s))
                                  : p.sections;
                                const updatedPost = { 
                                  ...p, 
                                  coverImage: val, 
                                  imageUrl: val,
                                  image: val,
                                  thumbnail: val,
                                  sections: updatedSections,
                                  updatedAt: new Date().toISOString()
                                };
                                savePostPermanently(updatedPost, pages);
                                if (isAdmin) {
                                  sanitizePostForFirestore(updatedPost).then(sanitized => {
                                    setDoc(doc(db, 'posts', p.id), sanitized, { merge: true }).catch(() => {});
                                  });
                                }
                                if (typeof window !== 'undefined') {
                                  window.dispatchEvent(new CustomEvent('fantasy-forge-post-updated', { detail: updatedPost }));
                                }
                                return updatedPost;
                              }));
                            }}
                            placeholder="Cover Image URL"
                            className="flex-1 bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100 font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPostCoverModal(true)}
                            className="p-1.5 rounded-xl border border-amber-300/60 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 cursor-pointer flex items-center justify-center shrink-0 shadow-2xs"
                            title="Open Cover Image Library"
                          >
                            <Camera size={14} />
                          </button>
                          <label className="p-1.5 rounded-xl border border-gray-200 dark:border-stone-800 bg-white dark:bg-stone-950 hover:bg-gray-50 dark:hover:bg-stone-900 cursor-pointer flex items-center justify-center shrink-0" title="Upload cover image file">
                            <Upload size={14} className="text-gray-500 dark:text-stone-400" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file && activePost?.id) {
                                  handlePostMetadataImgUpload(activePost.id, file);
                                }
                              }}
                            />
                          </label>
                        </div>

                        {/* Quick Preset Selector Chips */}
                        <div className="flex flex-wrap gap-1 pt-1">
                          {CURATED_COVER_PRESETS.slice(0, 4).map(preset => (
                            <button
                              type="button"
                              key={preset.id}
                              onClick={() => {
                                const val = preset.url;
                                setBlogPosts(prev => prev.map(p => {
                                  if (p.id !== activePost.id) return p;
                                  const updatedSections = Array.isArray(p.sections)
                                    ? p.sections.map((s, idx) => (s.type === 'hero' || (idx === 0 && !s.type) ? { ...s, imageUrl: val } : s))
                                    : p.sections;
                                  const updatedPost = { 
                                    ...p, 
                                    coverImage: val, 
                                    imageUrl: val,
                                    image: val,
                                    thumbnail: val,
                                    sections: updatedSections,
                                    updatedAt: new Date().toISOString()
                                  };
                                  savePostPermanently(updatedPost, pages);
                                  if (isAdmin) {
                                    sanitizePostForFirestore(updatedPost).then(sanitized => {
                                      setDoc(doc(db, 'posts', p.id), sanitized, { merge: true }).catch(() => {});
                                    });
                                  }
                                  if (typeof window !== 'undefined') {
                                    window.dispatchEvent(new CustomEvent('fantasy-forge-post-updated', { detail: updatedPost }));
                                  }
                                  return updatedPost;
                                }));
                              }}
                              className={cn(
                                "text-[9px] font-mono px-2 py-0.5 rounded-md border transition-all cursor-pointer truncate max-w-[120px]",
                                activePost.coverImage === preset.url
                                  ? "bg-amber-600 text-white border-amber-600 font-bold"
                                  : "bg-stone-100 dark:bg-stone-850 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-amber-400"
                              )}
                              title={preset.label}
                            >
                              {preset.label.split(' ')[0]} {preset.label.split(' ')[1]}
                            </button>
                          ))}
                        </div>

                        {activePost.coverImage && (
                          <div 
                            onClick={() => setShowPostCoverModal(true)}
                            className="relative mt-1.5 rounded-xl overflow-hidden border border-stone-200 dark:border-stone-800 h-24 bg-stone-100 dark:bg-stone-900 group cursor-pointer"
                            title="Click to change cover image"
                          >
                            <img src={activePost.coverImage} alt="Cover preview" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-bold">
                              <Camera size={14} />
                              <span>Change Cover</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Dynamic Tags and Auto-tagging suggestions */}
                      <div className="space-y-1.5 border-t border-amber-100/30 dark:border-stone-800 pt-3">
                        <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Tags</label>
                        <div className="flex flex-wrap gap-1">
                          {(activePost.tags || []).map((tag: string) => (
                            <span key={tag} className="inline-flex items-center gap-1 bg-amber-600/10 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-600/20 dark:border-amber-700/50 px-2 py-0.5 rounded-full text-[9px] font-semibold animate-fade-in">
                              #{tag}
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = (activePost.tags || []).filter((t: string) => t !== tag);
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, tags: updated } : p));
                                }}
                                className="hover:text-red-650 font-bold ml-0.5"
                              >
                                &times;
                              </button>
                            </span>
                          ))}
                          {(activePost.tags || []).length === 0 && (
                            <span className="text-[9px] text-gray-400 dark:text-stone-500 italic">No tags added yet.</span>
                          )}
                        </div>
                        <div className="flex gap-1 mt-1">
                          <input
                            type="text"
                            placeholder="Add tag (e.g. steel, quest)"
                            value={tagInput}
                            onChange={(e) => setTagInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = tagInput.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
                                if (val) {
                                  const currentTags = activePost.tags || [];
                                  if (!currentTags.includes(val)) {
                                    setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, tags: [...currentTags, val] } : p));
                                  }
                                  setTagInput('');
                                }
                              }
                            }}
                            className="flex-1 bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = tagInput.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
                              if (val) {
                                  const currentTags = activePost.tags || [];
                                if (!currentTags.includes(val)) {
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, tags: [...currentTags, val] } : p));
                                }
                                setTagInput('');
                              }
                            }}
                            className="px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                          >
                            Add
                          </button>
                        </div>

                        {/* Auto-tagging suggestions based on content */}
                        {(() => {
                          const sectionsContent = (activePost.sections || []).map((s: any) => `${s.title || ''} ${s.subtitle || ''} ${s.content || ''}`).join(' ');
                          const generatedSuggs = extractContentKeywords(activePost.title || '', activePost.excerpt || '', sectionsContent)
                            .filter((t: string) => !(activePost.tags || []).includes(t));
                          
                          if (generatedSuggs.length === 0) return null;
                          return (
                            <div className="bg-amber-500/5 dark:bg-amber-950/20 rounded-xl p-2.5 border border-amber-600/10 dark:border-amber-800/30 space-y-1.5 mt-2">
                              <div className="flex items-center gap-1 text-[8.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 font-mono">
                                <Sparkles size={10} className="text-amber-550 animate-pulse" />
                                <span>Suggested Tags (SEO)</span>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {generatedSuggs.map((tag: string) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => {
                                      const current = activePost.tags || [];
                                      setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, tags: [...current, tag] } : p));
                                    }}
                                    className="text-[9px] font-semibold bg-white dark:bg-stone-900 hover:bg-amber-50 dark:hover:bg-stone-800 border border-gray-200 dark:border-stone-750 hover:border-amber-300 dark:hover:border-amber-600 text-gray-650 dark:text-stone-300 hover:text-amber-800 dark:hover:text-amber-300 px-1.5 py-0.5 rounded-md cursor-pointer transition-colors"
                                  >
                                    + #{tag}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Automated SEO Assistant Widget for Blog Posts */}
                      <div className="border-t border-amber-100/30 dark:border-stone-800 pt-3">
                        <SeoAssistantWidget
                          itemType="blog"
                          title={activePost.title || ''}
                          description={activePost.excerpt || ''}
                          content={(activePost.sections || []).map((s: any) => `${s.title || ''} ${s.subtitle || ''} ${s.content || ''}`).join(' ')}
                          category={activePost.category || ''}
                          currentMetaTitle={activePost.seoTitle || ''}
                          currentMetaDescription={activePost.seoDescription || ''}
                          currentTags={activePost.tags || []}
                          compact={true}
                          onAddTag={(tag) => {
                            const current = activePost.tags || [];
                            if (!current.includes(tag)) {
                              setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, tags: [...current, tag] } : p));
                            }
                          }}
                          onApplySuggestions={(suggs) => {
                            setBlogPosts(prev => prev.map(p => p.id === activePost.id ? {
                              ...p,
                              seoTitle: suggs.metaTitle,
                              seoDescription: suggs.metaDescription,
                              tags: suggs.tags
                            } : p));
                          }}
                        />
                      </div>

                      {/* Attached Predetermined Downloadable Asset Settings */}
                      <div className="border-t border-amber-100/30 dark:border-stone-800 pt-3 space-y-3 text-left">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-mono flex items-center gap-1">
                            <Download size={11} className="text-emerald-600" />
                            Downloadable Map / Asset
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (activePost.downloadAsset) {
                                setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, downloadAsset: undefined } : p));
                              } else {
                                setBlogPosts(prev => prev.map(p => p.id === activePost.id ? {
                                  ...p,
                                  downloadAsset: {
                                    title: `${activePost.title} - Free Map`,
                                    description: 'High-resolution digital battlemap or illustration created for campaign use.',
                                    url: activePost.coverImage || 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&q=80',
                                    filename: `${suggestUrlHandle(activePost.title)}-map.png`,
                                    buttonText: 'Download Map (PNG)',
                                    assetType: 'battlemap',
                                    resolution: '4096 × 4096 UHD',
                                    licenseNote: 'Free for personal and TTRPG campaign use.'
                                  }
                                } : p));
                              }
                            }}
                            className={cn(
                              "text-[8px] font-bold px-2 py-0.5 rounded-lg border transition-all cursor-pointer font-mono",
                              activePost.downloadAsset
                                ? "bg-emerald-600 text-white border-emerald-500"
                                : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700"
                            )}
                          >
                            {activePost.downloadAsset ? 'Enabled ✓' : '+ Attach Download Asset'}
                          </button>
                        </div>

                        {activePost.downloadAsset && (
                          <div className="bg-emerald-50/20 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/60 rounded-2xl p-3.5 space-y-2.5">
                            <div>
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Asset Name</label>
                              <input
                                type="text"
                                value={activePost.downloadAsset.title || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? {
                                    ...p,
                                    downloadAsset: { ...p.downloadAsset, title: val }
                                  } : p));
                                }}
                                className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Downloadable Image / Map URL</label>
                              <input
                                type="text"
                                value={activePost.downloadAsset.url || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? {
                                    ...p,
                                    downloadAsset: { ...p.downloadAsset, url: val, downloadUrl: val }
                                  } : p));
                                }}
                                placeholder="https://... or /uploads/..."
                                className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500 font-mono"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Download Filename</label>
                                <input
                                  type="text"
                                  value={activePost.downloadAsset.filename || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setBlogPosts(prev => prev.map(p => p.id === activePost.id ? {
                                      ...p,
                                      downloadAsset: { ...p.downloadAsset, filename: val }
                                    } : p));
                                  }}
                                  className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500 font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Button Copy</label>
                                <input
                                  type="text"
                                  value={activePost.downloadAsset.buttonText || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setBlogPosts(prev => prev.map(p => p.id === activePost.id ? {
                                      ...p,
                                      downloadAsset: { ...p.downloadAsset, buttonText: val }
                                    } : p));
                                  }}
                                  className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Search Engine Listings Section for Blog Posts */}
                      <div className="border-t border-amber-100/30 dark:border-stone-800 pt-3 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono flex items-center gap-1">
                            <Globe size={11} className="text-amber-655" />
                            Search Engine Listings
                          </span>
                        </div>

                        {/* Google Preview */}
                        <div className="bg-white dark:bg-stone-950 border border-gray-150 dark:border-stone-800 rounded-xl p-3 space-y-1 text-left font-sans shadow-sm">
                          <span className="text-[8px] uppercase tracking-wider text-gray-400 dark:text-stone-500 font-mono block">Google Search Preview</span>
                          <div className="border-t border-gray-100 dark:border-stone-850 pt-2 space-y-0.5">
                            <div className="text-[9px] text-gray-500 dark:text-stone-400 flex items-center gap-1 truncate font-mono">
                              <span>https://yoursite.com</span>
                              <span>&rsaquo;</span>
                              <span>posts</span>
                              <span>&rsaquo;</span>
                              <span className="text-gray-700 dark:text-stone-300 font-medium">{activePost.urlHandle || suggestUrlHandle(activePost.title)}</span>
                            </div>
                            <h3 className="text-xs text-blue-800 dark:text-blue-400 hover:underline font-medium leading-snug cursor-pointer truncate">
                              {activePost.seoTitle || `${activePost.title} | Chronicles & Guides - ${brand?.companyName || 'Fantasy Forge Creations'}`}
                            </h3>
                            <p className="text-[10px] text-gray-600 dark:text-stone-400 leading-normal line-clamp-2">
                              {activePost.seoDescription || activePost.excerpt || 'Read the full article saga on our official blacksmith guild chronicles.'}
                            </p>
                          </div>
                        </div>

                        {/* SEO Checkup Checklist */}
                        {(() => {
                          const titleVal = activePost.seoTitle || `${activePost.title} | ${brand?.companyName || 'Fantasy Forge Creations'}`;
                          const descVal = activePost.seoDescription || activePost.excerpt || '';
                          const slugVal = activePost.urlHandle || suggestUrlHandle(activePost.title);
                          const tagCount = (activePost.tags || []).length;
                          
                          let score = 0;
                          const checks = [];

                          if (titleVal.length >= 30 && titleVal.length <= 60) {
                            score += 30;
                            checks.push({ label: 'Title is optimized for search snippets', status: 'pass' });
                          } else if (titleVal.length > 0) {
                            score += 15;
                            checks.push({ label: `Title length (${titleVal.length} chars) is outside optimal 30-60 range`, status: 'warning' });
                          } else {
                            checks.push({ label: 'SEO Title is missing', status: 'fail' });
                          }

                          if (descVal.length >= 110 && descVal.length <= 160) {
                            score += 30;
                            checks.push({ label: 'Meta description is optimized (110-160 chars)', status: 'pass' });
                          } else if (descVal.length > 0) {
                            score += 15;
                            checks.push({ label: `Meta description length (${descVal.length} chars) is outside 110-160 range`, status: 'warning' });
                          } else {
                            checks.push({ label: 'Meta description missing (using fallback)', status: 'fail' });
                          }

                          if (slugVal && /^[a-z0-9-]+$/.test(slugVal)) {
                            score += 20;
                            checks.push({ label: 'URL handle is search-engine friendly', status: 'pass' });
                          } else {
                            checks.push({ label: 'URL slug is missing or invalid', status: 'fail' });
                          }

                          if (tagCount >= 2) {
                            score += 20;
                            checks.push({ label: `Has rich keywords (${tagCount} tags active)`, status: 'pass' });
                          } else {
                            checks.push({ label: 'Add 2 or more tags for keywords relevance', status: 'warning' });
                          }

                          return (
                            <div className="bg-amber-500/5 dark:bg-amber-950/20 border border-amber-600/10 dark:border-amber-800/30 rounded-xl p-2.5 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[8.5px] font-bold text-gray-650 dark:text-stone-300 uppercase font-mono">Article SEO Health</span>
                                <span className={cn(
                                  "text-[9px] font-black px-1.5 py-0.5 rounded-full font-mono",
                                  score >= 80 ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" :
                                  score >= 50 ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800" :
                                  "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                                )}>
                                  Score: {score}/100
                                </span>
                              </div>
                              <div className="space-y-1">
                                {checks.map((chk, i) => (
                                  <div key={i} className="flex items-start gap-1 text-[8.5px] text-gray-600 dark:text-stone-300 leading-normal">
                                    <span className="shrink-0 mt-0.5">
                                      {chk.status === 'pass' && <CheckCircle size={10} className="text-emerald-600 dark:text-emerald-400" />}
                                      {chk.status === 'warning' && <AlertCircle size={10} className="text-amber-550 dark:text-amber-400" />}
                                      {chk.status === 'fail' && <AlertCircle size={10} className="text-red-500 dark:text-red-400" />}
                                    </span>
                                    <span className={chk.status === 'fail' ? 'text-gray-400 dark:text-stone-500 italic' : ''}>{chk.label}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Input Fields */}
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">SEO Page Title</label>
                              <span className="text-[8px] text-gray-400 dark:text-stone-500 font-mono">{(activePost.seoTitle || '').length} / 60 chars</span>
                            </div>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={activePost.seoTitle || ''}
                                placeholder={`${activePost.title} | ${brand?.companyName || 'Fantasy Forge Creations'}`}
                                onChange={(e) => {
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, seoTitle: e.target.value } : p));
                                }}
                                className="flex-1 bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { 
                                    ...p, 
                                    seoTitle: `${p.title} | Chronicles & Guides - ${brand?.companyName || 'Fantasy Forge Creations'}` 
                                  } : p));
                                }}
                                className="text-[9px] font-bold bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 px-2 rounded-xl border border-amber-200/50 dark:border-amber-800/60 cursor-pointer transition-colors"
                              >
                                Suggest
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Meta Description</label>
                              <span className="text-[8px] text-gray-400 dark:text-stone-500 font-mono">{(activePost.seoDescription || '').length} / 160 chars</span>
                            </div>
                            <div className="space-y-1">
                              <textarea
                                value={activePost.seoDescription || ''}
                                placeholder="Write 110-160 characters describing the chronicle..."
                                rows={2}
                                onChange={(e) => {
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, seoDescription: e.target.value } : p));
                                }}
                                className="w-full bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100 resize-none"
                              />
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const bName = brand?.companyName || 'Fantasy Forge Creations';
                                    const textDesc = activePost.excerpt 
                                      ? `${activePost.excerpt.slice(0, 110)}... Read the latest companion gear guide on ${bName}.`
                                      : `Read about ${activePost.title} on ${bName}. Expert blacksmithing guides, armor tips, and guild relics.`;
                                    setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, seoDescription: textDesc } : p));
                                  }}
                                  className="text-[9px] font-bold bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 px-2.5 py-1 rounded-xl border border-amber-200/50 dark:border-amber-800/60 cursor-pointer transition-colors"
                                >
                                  ✨ Suggest Description
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">URL Handle (Slug)</label>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={activePost.urlHandle || ''}
                                placeholder={suggestUrlHandle(activePost.title)}
                                onChange={(e) => {
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, urlHandle: suggestUrlHandle(e.target.value) } : p));
                                }}
                                className="flex-1 bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, urlHandle: suggestUrlHandle(p.title) } : p));
                                }}
                                className="text-[9px] font-bold bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 px-2 rounded-xl border border-amber-200/50 dark:border-amber-800/60 cursor-pointer transition-colors"
                              >
                                Reset Slug
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Guild AI Page Architect Quick Prompt Bar */}
              <div className="p-3.5 bg-gradient-to-r from-amber-500/15 via-purple-500/10 to-amber-500/5 rounded-2xl border border-amber-300 dark:border-amber-700/80 space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-500 animate-spin-slow" />
                    <span className="text-[11px] font-black text-amber-950 dark:text-amber-200 tracking-tight">
                      Guild AI Page Architect
                    </span>
                    <span className="text-[8px] font-mono font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30">
                      Gemini 3.8
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAiArchitectModal(true)}
                    className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100 cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    <span>Full AI Studio</span>
                    <ArrowRight size={10} />
                  </button>
                </div>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-tight">
                  Prompt to forge pages and looks using our 17 verified widget tools:
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={quickAiPrompt}
                    onChange={(e) => setQuickAiPrompt(e.target.value)}
                    placeholder="e.g. Autumn Dungeon Crawl sale with hero, bento perks, tees, & reviews..."
                    className="flex-1 bg-white dark:bg-stone-900 border border-amber-200 dark:border-amber-800/80 rounded-xl px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-amber-500 font-medium"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && quickAiPrompt.trim()) {
                        setShowAiArchitectModal(true);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowAiArchitectModal(true);
                    }}
                    className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer flex items-center gap-1 shrink-0 active:scale-95"
                    title="Open AI Page Architect with this prompt"
                  >
                    <Wand2 size={12} />
                    <span>Forge</span>
                  </button>
                </div>
              </div>

              {/* Elements / Widgets Toolset */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 font-mono">
                    Drag-n-Drop Catalog
                  </h4>
                  <span className="text-[9px] font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
                    Drag or Click + Add
                  </span>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-850 rounded-xl border border-stone-200/80 dark:border-stone-800 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setBlockCategoryFilter('all')}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg transition-all cursor-pointer text-center",
                      blockCategoryFilter === 'all'
                        ? "bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs"
                        : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                    )}
                  >
                    All (15)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlockCategoryFilter('ecommerce')}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg transition-all cursor-pointer text-center",
                      blockCategoryFilter === 'ecommerce'
                        ? "bg-white dark:bg-stone-900 text-purple-700 dark:text-purple-300 shadow-xs font-black"
                        : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                    )}
                  >
                    Store
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlockCategoryFilter('editorial')}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg transition-all cursor-pointer text-center",
                      blockCategoryFilter === 'editorial'
                        ? "bg-white dark:bg-stone-900 text-blue-700 dark:text-blue-300 shadow-xs font-black"
                        : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                    )}
                  >
                    Editorial
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlockCategoryFilter('interactive')}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg transition-all cursor-pointer text-center",
                      blockCategoryFilter === 'interactive'
                        ? "bg-white dark:bg-stone-900 text-amber-700 dark:text-amber-300 shadow-xs font-black"
                        : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                    )}
                  >
                    Social
                  </button>
                </div>

                {/* Draggable Cards Grid */}
                <div className="grid grid-cols-2 gap-2 max-h-[320px] overflow-y-auto pr-1 scrollbar-thin">
                  {[
                    { type: 'hero', category: 'ecommerce', label: 'Hero Banner', icon: ImageIcon, color: 'text-orange-500 bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-900/40' },
                    { type: 'catalog', category: 'ecommerce', label: 'Featured Shop', icon: ShoppingBag, color: 'text-purple-500 bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900/40' },
                    { type: 'showcase', category: 'ecommerce', label: 'Loot Showcase', icon: Maximize2, color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/30 border-cyan-200 dark:border-cyan-900/40' },
                    { type: 'download', category: 'editorial', label: 'Download Asset', icon: Download, color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/40' },
                    { type: 'text', category: 'editorial', label: 'Rich Narrative', icon: Type, color: 'text-blue-500 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/40' },
                    { type: 'blogs', category: 'editorial', label: 'Featured Blogs', icon: BookOpen, color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/40' },
                    { type: 'gallery', category: 'editorial', label: 'Photo Gallery', icon: Sparkles, color: 'text-teal-500 bg-teal-50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-900/40' },
                    { type: 'bento', category: 'editorial', label: 'Bento Features', icon: Layout, color: 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950/30 border-yellow-200 dark:border-yellow-900/40' },
                    { type: 'timeline', category: 'editorial', label: 'Chronicles Saga', icon: BookOpen, color: 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900/40' },
                    { type: 'newsletter', category: 'interactive', label: 'Signup Newsletter', icon: Mail, color: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/40' },
                    { type: 'form', category: 'interactive', label: 'Form Creator', icon: FileText, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/40 ring-1 ring-amber-400/20' },
                    { type: 'carousel', category: 'interactive', label: 'Image Carousel', icon: Sliders, color: 'text-pink-500 bg-pink-50 dark:bg-pink-950/30 border-pink-200 dark:border-pink-900/40' },
                    { type: 'testimonials', category: 'interactive', label: 'Reviews Wall', icon: MessageSquare, color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900/40' },
                    { type: 'google_reviews', category: 'interactive', label: 'Google Reviews', icon: ({ size = 18 }: { size?: number }) => <GoogleGIcon className="w-4.5 h-4.5" />, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/40 ring-1 ring-amber-400/20' },
                    { type: 'young_artists', category: 'ecommerce', label: 'Kids Artists', icon: Palette, color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/40' },
                    { type: 'launch_gate', category: 'interactive', label: 'Launch Gate', icon: Lock, color: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/40 ring-1 ring-amber-500/30' },
                    { type: 'party_kit', category: 'ecommerce', label: 'Party Adventure Kit', icon: Users, color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900/40 ring-1 ring-indigo-500/30' },
                    { type: 'faq', category: 'interactive', label: 'Scroll Q&A', icon: HelpCircle, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/40' },
                    { type: 'stats', category: 'interactive', label: 'Squire Stats', icon: CheckCircle, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/40' }
                  ]
                  .filter(w => blockCategoryFilter === 'all' || w.category === blockCategoryFilter)
                  .map(w => {
                    const Icon = w.icon;
                    return (
                      <div
                        key={w.type}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', w.type);
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => handleAddWidget(w.type)}
                        className={cn(
                          "p-2.5 rounded-2xl border flex flex-col items-center gap-1.5 hover:shadow-md active:scale-95 transition-all text-center cursor-grab active:cursor-grabbing group relative select-none",
                          w.color
                        )}
                        title="Click or Drag onto canvas to add block"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical size={12} className="opacity-40 group-hover:opacity-100 transition-opacity" />
                          <Icon size={16} />
                        </div>
                        <span className="text-[10px] font-bold tracking-tight">{w.label}</span>
                        <span className="text-[8px] opacity-0 group-hover:opacity-100 transition-opacity font-mono text-indigo-600 dark:text-indigo-300">
                          + Add Section
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Layout Blueprint */}
              <div className="flex-1 flex flex-col">
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 font-mono">
                    Active Sections ({activePage.sections.length})
                  </h4>
                  {activePage.sections.length > 0 && (
                    <span className="text-[8px] font-mono text-stone-400 dark:text-stone-500">
                      Drag handles to reorder
                    </span>
                  )}
                </div>

                {activePage.sections.length === 0 ? (
                  <div 
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const type = e.dataTransfer.getData('text/plain');
                      if (type && DEFAULT_WIDGET_PRESETS[type]) {
                        handleAddWidget(type);
                      }
                    }}
                    className="border-2 border-dashed border-gray-200 dark:border-stone-800 rounded-2xl p-6 text-center text-xs text-gray-400 dark:text-stone-500 bg-gray-50/50 dark:bg-stone-900/30 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
                  >
                    No active widgets. Click or drag a block from the catalog above to build your page!
                  </div>
                ) : (
                  <div 
                    className="flex flex-col gap-2 relative"
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const type = e.dataTransfer.getData('text/plain');
                      if (type && DEFAULT_WIDGET_PRESETS[type]) {
                        handleAddWidget(type);
                      }
                    }}
                  >
                    {activePage.sections.map((section, idx) => (
                      <div
                        key={section.id}
                        data-section-id={section.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, section.id)}
                        onDragOver={(e) => handleDragOver(e, section.id)}
                        onDragEnd={handleDragEnd}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                        onClick={() => setSelectedWidgetId(section.id)}
                        className={cn(
                          "p-3 rounded-2xl border flex items-center justify-between group transition-all select-none cursor-pointer",
                          selectedWidgetId === section.id
                            ? "bg-white dark:bg-stone-900 border-teal-400 dark:border-teal-500 shadow-md ring-1 ring-teal-400/20"
                            : draggedWidgetId === section.id
                              ? "opacity-40 border-amber-400 border-dashed bg-amber-50/50 dark:bg-amber-950/40 scale-[0.98]"
                              : "bg-white dark:bg-stone-900 border-gray-200 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* Touch & Mouse Drag Handle */}
                          <div
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              handleTouchStart(e, section.id);
                            }}
                            className="p-1.5 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg text-stone-400 hover:text-amber-800 dark:hover:text-amber-400 touch-none cursor-grab active:cursor-grabbing shrink-0 flex items-center justify-center border border-transparent hover:border-stone-200 dark:hover:border-stone-700 transition-colors"
                            title="Touch & hold or drag to reorder section"
                          >
                            <GripVertical size={16} className="text-stone-400 group-hover:text-amber-700 dark:group-hover:text-amber-400" />
                          </div>

                          <div className="flex flex-col min-w-0 text-left">
                            <span className="text-xs font-black text-gray-800 dark:text-stone-100 tracking-tight capitalize">
                              {section.type === 'google_reviews' ? 'Google Reviews' : `${section.type} Section`}
                            </span>
                            <span className="text-[10px] text-gray-400 dark:text-stone-400 truncate max-w-[130px]">
                              {section.title || "No Title configured"}
                            </span>
                            {section.targetPlacement && section.targetPlacement !== 'all' && (
                              <span className={cn(
                                "text-[7px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded mt-0.5 self-start font-mono leading-none",
                                section.targetPlacement === 'site_only' ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 border border-blue-100 dark:border-blue-900/50" : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-900/50"
                              )}>
                                {section.targetPlacement === 'site_only' ? "Site Only" : "Blog Only"}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Touch & Hover Quick Action Move & Duplicate Buttons */}
                        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0 ml-1">
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleMoveWidget(section.id, 'up'); }}
                            disabled={idx === 0}
                            className="p-1.5 sm:p-1 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 disabled:opacity-20 cursor-pointer border sm:border-0 border-stone-200/80 dark:border-stone-750 bg-stone-50/50 dark:bg-stone-800/50 sm:bg-transparent"
                            title="Move section up"
                          >
                            <MoveUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleMoveWidget(section.id, 'down'); }}
                            disabled={idx === activePage.sections.length - 1}
                            className="p-1.5 sm:p-1 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 disabled:opacity-20 cursor-pointer border sm:border-0 border-stone-200/80 dark:border-stone-750 bg-stone-50/50 dark:bg-stone-800/50 sm:bg-transparent"
                            title="Move section down"
                          >
                            <MoveDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDuplicateWidget(section.id, e)}
                            className="p-1.5 sm:p-1 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg text-indigo-600 dark:text-indigo-300 hover:text-indigo-800 cursor-pointer border sm:border-0 border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/30 dark:bg-indigo-950/20 sm:bg-transparent"
                            title="Duplicate section"
                          >
                            <Copy size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleRemoveWidget(section.id, e)}
                            className="p-1.5 sm:p-1 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg text-red-500 hover:text-red-700 dark:hover:text-red-400 cursor-pointer border sm:border-0 border-rose-100 dark:border-rose-900/40 bg-rose-50/30 dark:bg-rose-950/20 sm:bg-transparent"
                            title="Delete section"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'brand' && (
            <div className="flex flex-col gap-5">
              {/* BRAND LOGO EDITOR */}
              <div className="bg-orange-50/20 dark:bg-orange-950/20 border border-orange-100/50 dark:border-orange-900/40 p-4.5 rounded-3xl">
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-xs font-black uppercase text-orange-950 dark:text-orange-200 flex items-center gap-1.5 font-heading">
                    <Paintbrush size={13} className="text-orange-500 dark:text-orange-400" />
                    Website Logo & Branding
                  </h4>
                  <span className="text-[9px] font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-100/60 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200/50 dark:border-amber-800/50">
                    PNG • SVG • JPEG
                  </span>
                </div>
                <p className="text-[10px] text-orange-700 dark:text-orange-300 leading-relaxed mb-3">
                  Upload a <strong>transparent PNG</strong>, sharp vector <strong>SVG</strong>, or high-res <strong>JPEG</strong>. Transparency is fully preserved across the storefront header and footer.
                </p>

                {/* LOGO DRAG & DROP ZONE */}
                <div 
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleLogoDrop}
                  className="border-2 border-dashed border-orange-200/70 dark:border-orange-900/50 rounded-2xl p-4 text-center bg-white dark:bg-stone-900/80 cursor-pointer hover:border-orange-400 dark:hover:border-orange-500 transition-all group flex flex-col items-center justify-center relative aspect-[12/5] overflow-hidden"
                >
                  {brand.logoUrl ? (
                    <div className="flex flex-col items-center gap-2 z-10">
                      {/* Checkerboard transparency backdrop */}
                      <div className="p-3 rounded-xl border border-stone-200/80 dark:border-stone-750 bg-[linear-gradient(45deg,#f3f4f6_25%,transparent_25%),linear-gradient(-45deg,#f3f4f6_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f3f4f6_75%),linear-gradient(-45deg,transparent_75%,#f3f4f6_75%)] dark:bg-[linear-gradient(45deg,#292524_25%,transparent_25%),linear-gradient(-45deg,#292524_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#292524_75%),linear-gradient(-45deg,transparent_75%,#292524_75%)] bg-[size:12px_12px] bg-[position:0_0,0_6px,6px_-6px,-6px_0]">
                        <LogoImage src={brand.logoUrl} alt="Custom Business Logo" className="max-h-14 max-w-[200px] object-contain drop-shadow-xs" />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[9px] font-mono text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800">
                          {brand.logoUrl.includes('image/svg+xml') ? 'SVG Vector' : brand.logoUrl.includes('image/png') ? 'Transparent PNG' : 'Custom Logo'}
                        </span>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setBrand(prev => ({ ...prev, logoUrl: null }));
                          }}
                          className="text-[9px] font-bold text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:underline cursor-pointer"
                        >
                          Reset to Default
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-gray-400 dark:text-stone-400 group-hover:text-orange-500 dark:group-hover:text-orange-400 select-none z-10">
                      <Upload size={24} className="stroke-1.5 text-orange-400 animate-bounce" />
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold block text-stone-700 dark:text-stone-200">Drag & Drop Logo (PNG, SVG, JPEG)</span>
                        <span className="text-[9px] text-gray-400 dark:text-stone-400 block">Transparent backgrounds are preserved cleanly</span>
                      </div>
                      <span className="text-[9px] font-semibold text-orange-600 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/60 px-2 py-0.5 rounded-lg border border-orange-200/50 dark:border-orange-800/60">
                        Browse Computer Files
                      </span>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/png, image/svg+xml, image/jpeg, image/jpg, .png, .svg, .jpeg, .jpg"
                    onChange={handleLogoUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" 
                    title="Upload PNG, SVG, or JPEG logo"
                  />
                </div>
              </div>

              {/* BROWSER FAVICON (TAB ICON) SECTION */}
              <div className="bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-950 dark:text-amber-200 flex items-center gap-1.5 font-mono">
                    <Globe size={13} className="text-amber-600 dark:text-amber-400" />
                    Browser Favicon (Tab Icon)
                  </h4>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-900/60 px-2 py-0.5 rounded-full border border-amber-300/60 dark:border-amber-700/50">
                      Independent from Logo
                    </span>
                    <span className="text-[9px] font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-100/60 dark:bg-amber-900/50 px-2 py-0.5 rounded-full border border-amber-200/40 dark:border-amber-800/40">
                      SVG • JPEG • PNG • ICO
                    </span>
                  </div>
                </div>
                <p className="text-[10px] text-amber-800/90 dark:text-amber-300/80 leading-relaxed mb-3">
                  The visual crest displayed in browser tabs, address bars, and bookmarks. This is decoupled from your store logo (defaults to the iconic D20 gaming die, never your logo). Upload a custom SVG, JPEG, PNG, or ICO image, or choose an adventurer preset below.
                </p>

                {/* REALISTIC BROWSER TAB PREVIEW */}
                <div className="mb-3 bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-2.5 shadow-inner">
                  <div className="text-[9px] font-mono font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Live Tab Preview</span>
                    <span className="text-[8px] font-normal text-stone-400 dark:text-stone-500">Favicon ≠ Logo</span>
                  </div>
                  <div className="flex items-center gap-2 bg-stone-200/80 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 rounded-lg px-2.5 py-1.5 max-w-xs shadow-xs">
                    <div className="w-4 h-4 rounded-sm flex items-center justify-center shrink-0 bg-stone-900/80 overflow-hidden">
                      <img 
                        src={brand.faviconUrl || '/favicon.svg'} 
                        alt="Favicon preview" 
                        className="w-3.5 h-3.5 object-contain"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = '/favicon.svg';
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-stone-700 dark:text-stone-300 truncate max-w-[180px]">
                      {brand.companyName || 'Fantasy Forge'} - Custom Guild Gear
                    </span>
                    <span className="text-[10px] text-stone-400 dark:text-stone-500 ml-auto select-none">✕</span>
                  </div>
                </div>

                {/* FAVICON DRAG & DROP ZONE */}
                <div 
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleFaviconDrop}
                  className="border-2 border-dashed border-amber-300/70 dark:border-amber-800/60 rounded-xl p-3 text-center bg-white dark:bg-stone-900/60 cursor-pointer hover:border-amber-500 dark:hover:border-amber-400 transition-all group flex flex-col items-center justify-center relative min-h-[90px] overflow-hidden"
                >
                  {brand.faviconUrl ? (
                    <div className="flex items-center justify-between w-full px-2 z-10">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-900 flex items-center justify-center p-1.5 shadow-sm">
                          <img 
                            src={brand.faviconUrl} 
                            alt="Custom Favicon" 
                            className="w-9 h-9 object-contain drop-shadow-sm" 
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = '/favicon.svg';
                            }}
                          />
                        </div>
                        <div className="text-left">
                          <span className="text-[10px] font-bold text-stone-900 dark:text-stone-100 block">
                            Custom Favicon Active
                          </span>
                          <span className="text-[9px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                            {brand.faviconUrl.startsWith('data:image/svg') || brand.faviconUrl.endsWith('.svg') ? 'Vector SVG' : brand.faviconUrl.includes('image/jpeg') ? 'JPEG Image' : brand.faviconUrl.includes('image/png') ? 'PNG Image' : 'Optimized Icon'}
                          </span>
                        </div>
                      </div>
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBrand(prev => ({ ...prev, faviconUrl: null }));
                        }}
                        className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100 hover:underline px-2.5 py-1 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 cursor-pointer"
                        title="Reset to default D20 gaming die (independent from logo)"
                      >
                        Reset to Default (D20 Die)
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-stone-400 dark:text-stone-400 group-hover:text-amber-600 dark:group-hover:text-amber-400 select-none z-10 py-1">
                      <Upload size={18} className="text-amber-500 dark:text-amber-400 group-hover:scale-110 transition-transform" />
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold block text-stone-700 dark:text-stone-200">
                          Upload Custom Favicon (SVG, JPEG, PNG, ICO)
                        </span>
                        <span className="text-[9px] text-stone-400 dark:text-stone-500 block">
                          Drag & drop file or click to browse (Does not affect store logo)
                        </span>
                      </div>
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/svg+xml, image/jpeg, image/jpg, image/png, image/x-icon, .svg, .jpeg, .jpg, .png, .ico"
                    onChange={handleFaviconUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" 
                    title="Upload SVG, JPEG, PNG, or ICO favicon"
                  />
                </div>

                {/* GUILD FAVICON PRESETS */}
                <div className="mt-3">
                  <label className="block text-[9px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-300 font-mono mb-1.5">
                    Quick Guild Favicon Presets (Separate from Logo)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FAVICON_PRESETS.map((preset) => {
                      const isSelected = (!brand.faviconUrl && preset.id === 'd20-die') || brand.faviconUrl === preset.svgDataUrl;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setBrand(prev => ({ ...prev, faviconUrl: preset.id === 'd20-die' ? null : preset.svgDataUrl }))}
                          className={cn(
                            "flex items-center gap-2 p-1.5 rounded-xl border text-left transition-all cursor-pointer",
                            isSelected
                              ? "border-amber-500 bg-amber-100/70 dark:bg-amber-950/60 shadow-xs ring-1 ring-amber-500/50"
                              : "border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-amber-300 dark:hover:border-amber-700"
                          )}
                        >
                          <div className="w-6 h-6 rounded-lg bg-stone-900 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                            <img src={preset.svgDataUrl} alt={preset.name} className="w-5 h-5 object-contain" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-stone-800 dark:text-stone-200 truncate block">
                              {preset.name}
                            </span>
                            <span className="text-[8px] text-stone-400 dark:text-stone-500 truncate block">
                              {preset.id === 'd20-die' ? 'Default Favicon' : preset.id === 'forge-anvil' ? 'Anvil Motif (Optional)' : 'Theme Icon'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* BRAND GENERAL PROPS */}
              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Company / Store Name</label>
                  <input
                    type="text"
                    value={brand.companyName}
                    onChange={(e) => setBrand(prev => ({ ...prev, companyName: e.target.value }))}
                    className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>

                {/* PRE-CURATED STYLE PALETTES */}
                <div className="bg-indigo-50/20 dark:bg-indigo-950/20 rounded-2xl p-3.5 border border-indigo-100/40 dark:border-indigo-900/40">
                  <span className="block text-[9px] font-black uppercase tracking-wider text-indigo-500 dark:text-indigo-400 font-mono mb-2 flex items-center gap-1.5">
                    <Sparkles size={11} fill="currentColor" className="text-indigo-500 dark:text-indigo-400 shrink-0" /> Quick Style Presets
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { name: "🧋 Sweet Mint", primary: "#75BDD0", secondary: "#F17E65", font: "Inter" },
                      { name: "🍂 Autumn Latte", primary: "#8C6239", secondary: "#F4D35E", font: "Outfit" },
                      { name: "🍵 Calm Sage", primary: "#606C38", secondary: "#DDA15E", font: "Playfair Display" },
                      { name: "🍇 Lavendar Coast", primary: "#6366F1", secondary: "#EC4899", font: "Space Grotesk" },
                      { name: "🖤 Stark Minimal", primary: "#09090B", secondary: "#71717A", font: "JetBrains Mono" },
                      { name: "🌸 Cozy Blossom", primary: "#D97706", secondary: "#FBBF24", font: "Inter" },
                    ].map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setBrand(prev => ({ 
                          ...prev, 
                          primaryColor: p.primary, 
                          secondaryColor: p.secondary,
                          fontFamily: p.font 
                        }))}
                        className="text-[9px] font-black text-gray-700 dark:text-stone-200 bg-white dark:bg-stone-900 hover:bg-gray-50 dark:hover:bg-stone-800 border border-gray-150 dark:border-stone-800 rounded-xl px-2.5 py-1.5 cursor-pointer transition-all flex items-center justify-between group active:scale-[0.97]"
                      >
                        <span className="truncate">{p.name}</span>
                        <div className="flex gap-1 shrink-0 ml-1">
                          <span className="w-1.5 h-1.5 rounded-full block border border-black/5 dark:border-white/10" style={{ backgroundColor: p.primary }} />
                          <span className="w-1.5 h-1.5 rounded-full block border border-black/5 dark:border-white/10" style={{ backgroundColor: p.secondary }} />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* FONT FAMILY SELECTION */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Brand Typography</label>
                  <select
                    value={brand.fontFamily}
                    onChange={(e) => setBrand(prev => ({ ...prev, fontFamily: e.target.value }))}
                    className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  >
                    <option value="Inter">Clean Sans (Inter)</option>
                    <option value="Space Grotesk">Tech Modern (Space Grotesk)</option>
                    <option value="Playfair Display">Editorial Serif (Playfair Display)</option>
                    <option value="JetBrains Mono">Retro Brutalist (JetBrains Mono)</option>
                    <option value="Outfit">Rounded Minimal (Outfit)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Primary Theme Color</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={brand.primaryColor}
                        onChange={(e) => setBrand(prev => ({ ...prev, primaryColor: e.target.value }))}
                        className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={brand.primaryColor}
                        onChange={(e) => setBrand(prev => ({ ...prev, primaryColor: e.target.value }))}
                        className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Accent Color</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={brand.secondaryColor}
                        onChange={(e) => setBrand(prev => ({ ...prev, secondaryColor: e.target.value }))}
                        className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={brand.secondaryColor}
                        onChange={(e) => setBrand(prev => ({ ...prev, secondaryColor: e.target.value }))}
                        className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Contact Support Email</label>
                  <input
                    type="email"
                    value={brand.contactEmail}
                    onChange={(e) => setBrand(prev => ({ ...prev, contactEmail: e.target.value }))}
                    className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'header' && (
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-1.5 pb-2.5 border-b border-gray-150 dark:border-stone-800">
                <Layout size={16} className="text-blue-500 rotate-180" />
                <h4 className="text-xs font-black uppercase text-gray-800 dark:text-stone-200 font-mono">Header & Navbar Customizer</h4>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Announcement Bar Text</label>
                <textarea
                  value={brand.headerAnnouncementText || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, headerAnnouncementText: e.target.value }))}
                  placeholder="e.g. Free shipping on orders over $50!"
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-600 resize-none h-16"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Announce BG</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.headerAnnouncementBg || '#F17E65'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerAnnouncementBg: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.headerAnnouncementBg || '#F17E65'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerAnnouncementBg: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Announce Text</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.headerAnnouncementTextColor || '#FFFFFF'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerAnnouncementTextColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.headerAnnouncementTextColor || '#FFFFFF'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerAnnouncementTextColor: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Navbar BG</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.headerBgColor || '#FFFFFF'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerBgColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.headerBgColor || '#FFFFFF'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerBgColor: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Navbar Text</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.headerTextColor || '#254152'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerTextColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.headerTextColor || '#254152'}
                      onChange={(e) => setBrand(prev => ({ ...prev, headerTextColor: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-stone-900 rounded-2xl border border-gray-150 dark:border-stone-800">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-gray-800 dark:text-stone-200">Sticky Navigation</span>
                  <span className="text-[10px] text-gray-450 dark:text-stone-400">Fix the header at top when scrolling</span>
                </div>
                <input
                  type="checkbox"
                  checked={brand.headerSticky !== false}
                  onChange={(e) => setBrand(prev => ({ ...prev, headerSticky: e.target.checked }))}
                  className="w-4 h-4 text-brand-soft border-gray-300 dark:border-stone-700 rounded focus:ring-amber-500 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-stone-900 rounded-2xl border border-gray-150 dark:border-stone-800">
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <Award size={14} className="text-amber-500" />
                    <span className="text-xs font-bold text-gray-800 dark:text-stone-200">Guild / Referral Code Button</span>
                  </div>
                  <span className="text-[10px] text-gray-450 dark:text-stone-400">Show or hide the "Enter Code" or Guild referral badge in the header</span>
                </div>
                <input
                  type="checkbox"
                  checked={brand.headerShowReferralCodeButton !== false}
                  onChange={(e) => setBrand(prev => ({ ...prev, headerShowReferralCodeButton: e.target.checked }))}
                  className="w-4 h-4 text-brand-soft border-gray-300 dark:border-stone-700 rounded focus:ring-amber-500 cursor-pointer"
                />
              </div>
            </div>
          )}

          {activeTab === 'footer' && (
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-1.5 pb-2.5 border-b border-gray-150 dark:border-stone-800">
                <Settings size={16} className="text-emerald-500" />
                <h4 className="text-xs font-black uppercase text-gray-800 dark:text-stone-200 font-mono">Footer Customizer</h4>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Footer Description</label>
                <textarea
                  value={brand.footerAboutText || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, footerAboutText: e.target.value }))}
                  placeholder="General company bio..."
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-600 resize-none h-20"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Copyright Text</label>
                <input
                  type="text"
                  value={brand.footerCopyright || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, footerCopyright: e.target.value }))}
                  placeholder="e.g. © 2026 Fantasy Forge Creations. All rights reserved."
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Footer BG</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.footerBgColor || '#111827'}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerBgColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.footerBgColor || '#111827'}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerBgColor: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Footer Text</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.footerTextColor || '#9CA3AF'}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerTextColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.footerTextColor || '#9CA3AF'}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerTextColor: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Facebook Profile Link</label>
                <input
                  type="text"
                  value={brand.footerSocialFb || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, footerSocialFb: e.target.value }))}
                  placeholder="https://facebook.com/..."
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Instagram Profile Link</label>
                <input
                  type="text"
                  value={brand.footerSocialInsta || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, footerSocialInsta: e.target.value }))}
                  placeholder="https://instagram.com/..."
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="border-t border-gray-150 dark:border-stone-800 pt-4 mt-1">
                <h5 className="text-[10px] font-black uppercase tracking-wider text-gray-600 dark:text-stone-300 font-mono mb-3 flex items-center gap-1.5">
                  <Sliders size={12} className="text-emerald-500" />
                  <span>Choose Social Media Apps</span>
                </h5>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono mb-1">Twitter (X) Link</label>
                    <input
                      type="text"
                      value={brand.footerSocialTwitter || ''}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerSocialTwitter: e.target.value }))}
                      placeholder="https://twitter.com/..."
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-150 dark:border-stone-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono mb-1">YouTube Link</label>
                    <input
                      type="text"
                      value={brand.footerSocialYoutube || ''}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerSocialYoutube: e.target.value }))}
                      placeholder="https://youtube.com/..."
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-155 dark:border-stone-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono mb-1">TikTok Link</label>
                    <input
                      type="text"
                      value={brand.footerSocialTiktok || ''}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerSocialTiktok: e.target.value }))}
                      placeholder="https://tiktok.com/@..."
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-155 dark:border-stone-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono mb-1">Pinterest Link</label>
                    <input
                      type="text"
                      value={brand.footerSocialPinterest || ''}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerSocialPinterest: e.target.value }))}
                      placeholder="https://pinterest.com/..."
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-155 dark:border-stone-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono mb-1">Threads Link</label>
                    <input
                      type="text"
                      value={brand.footerSocialThreads !== undefined ? brand.footerSocialThreads : 'https://www.threads.net/@fantasyforge.pro'}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerSocialThreads: e.target.value }))}
                      placeholder="https://www.threads.net/@..."
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-155 dark:border-stone-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono mb-1">LinkedIn Link</label>
                    <input
                      type="text"
                      value={brand.footerSocialLinkedin !== undefined ? brand.footerSocialLinkedin : 'https://www.linkedin.com/company/fantasy-forge-creations'}
                      onChange={(e) => setBrand(prev => ({ ...prev, footerSocialLinkedin: e.target.value }))}
                      placeholder="https://www.linkedin.com/company/..."
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-155 dark:border-stone-800 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-150 dark:border-stone-800 pt-5 mt-3 space-y-4">
                {/* Header & Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-black uppercase tracking-wider text-stone-800 dark:text-stone-200 font-mono flex items-center gap-1.5">
                      <Layout size={13} className="text-amber-500" />
                      <span>Footer Navigation Columns</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-bold">
                        {(brand.footerColumns || DEFAULT_FOOTER_COLUMNS).length}
                      </span>
                    </h5>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">
                      Drag cards to reorder columns, or drag & drop presets to add new sections.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddFooterColumn()}
                    className="inline-flex items-center justify-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white transition-colors shadow-sm cursor-pointer self-start sm:self-auto"
                  >
                    <Plus size={13} />
                    <span>Add Column</span>
                  </button>
                </div>

                {/* Preset Templates Carousel / Bar (Drag to drop or click to add) */}
                <div className="p-3 bg-stone-50/80 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 font-mono flex items-center gap-1">
                      <Sparkles size={11} className="text-amber-500" />
                      Column Presets (Drag into list or click to add)
                    </span>
                    <span className="text-[8px] text-stone-400">Draggable</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FOOTER_COLUMN_PRESETS.map((preset) => (
                      <div
                        key={preset.id}
                        draggable={true}
                        onDragStart={(e) => handlePresetDragStart(e, preset)}
                        onClick={() => handleAddFooterColumn(preset)}
                        className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 hover:border-amber-400 dark:hover:border-amber-500 text-stone-700 dark:text-stone-200 cursor-grab active:cursor-grabbing hover:shadow-sm transition-all select-none text-[11px] font-semibold"
                        title={`Drag into columns list or click to append "${preset.title}" (${preset.links.length} links)`}
                      >
                        <GripVertical size={11} className="text-stone-300 dark:text-stone-600 group-hover:text-amber-500 transition-colors" />
                        <span className="text-sm leading-none">{preset.icon}</span>
                        <span>{preset.title}</span>
                        <span className="text-[9px] text-stone-400 dark:text-stone-500 font-mono">
                          +{preset.links.length}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Draggable Columns List */}
                <div className="space-y-3">
                  {(brand.footerColumns || DEFAULT_FOOTER_COLUMNS).map((col, cIdx) => {
                    const isDragged = draggedFooterColIdx === cIdx;
                    const isDropTarget = dragOverFooterColIdx === cIdx;
                    const isCollapsed = !!collapsedFooterCols[cIdx];
                    const colsCount = (brand.footerColumns || DEFAULT_FOOTER_COLUMNS).length;

                    return (
                      <div
                        key={cIdx}
                        draggable={true}
                        onDragStart={(e) => handleFooterColDragStart(e, cIdx)}
                        onDragOver={(e) => handleFooterColDragOver(e, cIdx)}
                        onDrop={(e) => handleFooterColDrop(e, cIdx)}
                        onDragEnd={handleFooterColDragEnd}
                        className={`p-3.5 bg-white dark:bg-stone-900 border rounded-2xl transition-all shadow-xs space-y-3 ${
                          isDragged 
                            ? 'opacity-40 ring-2 ring-amber-500 border-dashed border-amber-500 bg-amber-500/10' 
                            : isDropTarget 
                            ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-950/20' 
                            : 'border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                        }`}
                      >
                        {/* Column Header & Actions */}
                        <div className="flex items-center justify-between gap-2 border-b border-stone-100 dark:border-stone-800/80 pb-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <div 
                              className="cursor-grab active:cursor-grabbing p-1 -ml-1 text-stone-400 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 rounded transition-colors"
                              title="Drag to reorder column"
                            >
                              <GripVertical size={15} />
                            </div>
                            <span className="text-[9px] font-mono font-black text-amber-600 dark:text-amber-400 uppercase bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded">
                              Col #{cIdx + 1}
                            </span>
                            <span className="font-bold text-xs text-stone-800 dark:text-stone-200 truncate">
                              {col.title || 'Untitled Column'}
                            </span>
                            <span className="text-[9px] text-stone-400 dark:text-stone-500 font-mono">
                              ({col.links?.length || 0} links)
                            </span>
                          </div>

                          <div className="flex items-center gap-1 flex-shrink-0">
                            {/* Reorder Up */}
                            <button
                              type="button"
                              disabled={cIdx === 0}
                              onClick={() => moveFooterColumn(cIdx, 'up')}
                              className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-30 disabled:pointer-events-none hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer transition-colors"
                              title="Move column up (left)"
                            >
                              <ChevronUp size={14} />
                            </button>
                            {/* Reorder Down */}
                            <button
                              type="button"
                              disabled={cIdx === colsCount - 1}
                              onClick={() => moveFooterColumn(cIdx, 'down')}
                              className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-30 disabled:pointer-events-none hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer transition-colors"
                              title="Move column down (right)"
                            >
                              <ChevronDown size={14} />
                            </button>
                            {/* Duplicate */}
                            <button
                              type="button"
                              onClick={() => duplicateFooterColumn(cIdx)}
                              className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer transition-colors"
                              title="Duplicate column"
                            >
                              <Copy size={13} />
                            </button>
                            {/* Collapse/Expand Toggle */}
                            <button
                              type="button"
                              onClick={() => setCollapsedFooterCols(prev => ({ ...prev, [cIdx]: !prev[cIdx] }))}
                              className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer transition-colors"
                              title={isCollapsed ? "Expand column" : "Collapse column"}
                            >
                              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                            </button>
                            {/* Remove Column */}
                            <button
                              type="button"
                              onClick={() => {
                                const cols = brand.footerColumns || [...DEFAULT_FOOTER_COLUMNS];
                                if (cols.length <= 1) {
                                  setBuilderModal({ type: 'alert', meta: { message: "You must have at least one footer column!" } });
                                  return;
                                }
                                const updated = cols.filter((_, idx) => idx !== cIdx);
                                setBrand(prev => ({ ...prev, footerColumns: updated }));
                              }}
                              className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                              title="Remove column"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Collapsible Column Body */}
                        {!isCollapsed && (
                          <div className="space-y-3 pt-0.5">
                            <div>
                              <label className="block text-[8px] font-black uppercase text-stone-400 dark:text-stone-400 font-mono mb-1">
                                Column Label/Title
                              </label>
                              <input
                                type="text"
                                value={col.title}
                                onChange={(e) => {
                                  const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
                                  cols[cIdx].title = e.target.value;
                                  setBrand(prev => ({ ...prev, footerColumns: cols }));
                                }}
                                placeholder="Column Title..."
                                className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
                              />
                            </div>

                            <div className="space-y-2">
                              <div className="flex justify-between items-center pr-1">
                                <label className="block text-[8px] font-black uppercase text-stone-400 dark:text-stone-400 font-mono">
                                  Column Links ({col.links?.length || 0})
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
                                    cols[cIdx].links.push({ label: 'New Link', pageId: 'home' });
                                    setBrand(prev => ({ ...prev, footerColumns: cols }));
                                  }}
                                  className="text-[9px] font-black text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 cursor-pointer flex items-center gap-0.5"
                                >
                                  <Plus size={10} /> Add Link
                                </button>
                              </div>

                              <div className="space-y-1.5">
                                {(col.links || []).map((link, lIdx) => (
                                  <div 
                                    key={lIdx} 
                                    className="bg-stone-50 dark:bg-stone-800/60 p-2 border border-stone-200 dark:border-stone-700 rounded-xl flex gap-1.5 items-center group"
                                  >
                                    {/* Link Reorder buttons */}
                                    <div className="flex flex-col gap-0.5 -my-1">
                                      <button
                                        type="button"
                                        disabled={lIdx === 0}
                                        onClick={() => moveColumnLink(cIdx, lIdx, 'up')}
                                        className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-20 cursor-pointer"
                                        title="Move link up"
                                      >
                                        <ChevronUp size={10} />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={lIdx === col.links.length - 1}
                                        onClick={() => moveColumnLink(cIdx, lIdx, 'down')}
                                        className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-20 cursor-pointer"
                                        title="Move link down"
                                      >
                                        <ChevronDown size={10} />
                                      </button>
                                    </div>

                                    {/* Link Label */}
                                    <input
                                      type="text"
                                      value={link.label}
                                      placeholder="Link Label"
                                      onChange={(e) => {
                                        const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
                                        cols[cIdx].links[lIdx].label = e.target.value;
                                        setBrand(prev => ({ ...prev, footerColumns: cols }));
                                      }}
                                      className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-[11px] font-semibold border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 flex-1 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                                    />

                                    {/* Link Target Page */}
                                    <select
                                      value={link.pageId}
                                      onChange={(e) => {
                                        const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
                                        cols[cIdx].links[lIdx].pageId = e.target.value;
                                        setBrand(prev => ({ ...prev, footerColumns: cols }));
                                      }}
                                      className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-[10px] font-medium border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 flex-1 cursor-pointer focus:ring-1 focus:ring-amber-500 focus:outline-none"
                                    >
                                      <option value="home">Page: Home</option>
                                      {pages.filter(p => p.id !== 'home').map(p => (
                                        <option key={p.id} value={p.id}>Page: {p.name} {p.isHidden ? '(Hidden)' : ''}</option>
                                      ))}
                                      {/* System Views */}
                                      <option value="catalog">View: Shop Armory / Catalog</option>
                                      <option value="gallery">View: Adventurer Gallery</option>
                                      <option value="party-kit">View: Party Adventure Kit</option>
                                      <option value="blog">View: Guild Chronicles & Lore</option>
                                      <option value="chat-ai">Action: Ask Scribe AI</option>
                                      <option value="account">View: Guild Registry / Orders</option>
                                      <option value="privacy">View: Privacy Policy</option>
                                      <option value="terms">View: Terms of Service</option>
                                    </select>

                                    {/* Delete Link */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const cols = JSON.parse(JSON.stringify(brand.footerColumns || DEFAULT_FOOTER_COLUMNS));
                                        cols[cIdx].links = cols[cIdx].links.filter((_: any, idx: number) => idx !== lIdx);
                                        setBrand(prev => ({ ...prev, footerColumns: cols }));
                                      }}
                                      className="text-stone-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded p-1 cursor-pointer transition-colors"
                                      title="Remove link"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Drop Zone at Bottom to Add Column via Drag or Click */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverFooterColIdx((brand.footerColumns || DEFAULT_FOOTER_COLUMNS).length);
                  }}
                  onDrop={(e) => handleFooterColDrop(e, (brand.footerColumns || DEFAULT_FOOTER_COLUMNS).length)}
                  className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                    dragOverFooterColIdx === (brand.footerColumns || DEFAULT_FOOTER_COLUMNS).length
                      ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/30 scale-[1.01]'
                      : 'border-stone-200 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-500 bg-stone-50/50 dark:bg-stone-900/30'
                  }`}
                  onClick={() => handleAddFooterColumn()}
                >
                  <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Plus size={16} />
                  </div>
                  <div className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Add New Column
                  </div>
                  <div className="text-[10px] text-stone-400 dark:text-stone-500">
                    Click to add or drag a preset/column here to append
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'popup' && (
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between pb-2.5 border-b border-gray-150 dark:border-stone-800">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={16} className="text-purple-500" />
                  <h4 className="text-xs font-black uppercase text-gray-800 dark:text-stone-200 font-mono">Store Marketing Popup</h4>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-gray-400 dark:text-stone-400 uppercase">Enabled</span>
                  <input
                    type="checkbox"
                    checked={brand.popupEnabled !== false}
                    onChange={(e) => setBrand(prev => ({ ...prev, popupEnabled: e.target.checked }))}
                    className="w-4 h-4 text-purple-600 border-gray-300 dark:border-stone-700 rounded focus:ring-purple-500 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Popup Type Preset</label>
                <select
                  value={brand.popupType || 'promo'}
                  onChange={(e) => setBrand(prev => ({ ...prev, popupType: e.target.value as any }))}
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                >
                  <option value="promo">Promo Discount Code Hub</option>
                  <option value="newsletter">Subscriber Club SignUp</option>
                  <option value="alert">General Store Announcement Alert</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Popup Dynamic Title</label>
                <input
                  type="text"
                  value={brand.popupTitle || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, popupTitle: e.target.value }))}
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Popup Description Text</label>
                <textarea
                  value={brand.popupSubtitle || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, popupSubtitle: e.target.value }))}
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100 resize-none h-16"
                />
              </div>

              {brand.popupType === 'promo' && (
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Promo Coupon Offer Code</label>
                  <input
                    type="text"
                    value={brand.popupPromoCode || ''}
                    onChange={(e) => setBrand(prev => ({ ...prev, popupPromoCode: e.target.value }))}
                    placeholder="e.g. COZY10"
                    className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:outline-none text-stone-900 dark:text-stone-100"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Delay (seconds)</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={brand.popupDelay || 3}
                    onChange={(e) => setBrand(prev => ({ ...prev, popupDelay: Number(e.target.value) }))}
                    className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Action Button Text</label>
                  <input
                    type="text"
                    value={brand.popupBtnText || 'Check Offer'}
                    onChange={(e) => setBrand(prev => ({ ...prev, popupBtnText: e.target.value }))}
                    className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Popup BG Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.popupBgColor || '#FAF8F0'}
                      onChange={(e) => setBrand(prev => ({ ...prev, popupBgColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.popupBgColor || '#FAF8F0'}
                      onChange={(e) => setBrand(prev => ({ ...prev, popupBgColor: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Popup Text Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={brand.popupTextColor || '#254152'}
                      onChange={(e) => setBrand(prev => ({ ...prev, popupTextColor: e.target.value }))}
                      className="w-8 h-8 rounded-lg overflow-hidden border border-gray-200 dark:border-stone-700 shrink-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={brand.popupTextColor || '#254152'}
                      onChange={(e) => setBrand(prev => ({ ...prev, popupTextColor: e.target.value }))}
                      className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400 font-mono mb-1.5">Promo Banner Image URL</label>
                <input
                  type="text"
                  value={brand.popupImage || ''}
                  onChange={(e) => setBrand(prev => ({ ...prev, popupImage: e.target.value }))}
                  placeholder="https://..."
                  className="w-full bg-gray-50 dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>
          )}
        </div>

        {/* Action Publish Controls */}
        <div className="border-t border-gray-100 dark:border-stone-800 p-4 flex flex-col gap-2.5 bg-gray-50/80 dark:bg-stone-900/80">
          <button
            onClick={handlePublish}
            disabled={isSaving}
            className="w-full bg-amber-600 hover:bg-amber-700 text-white py-3 rounded-2xl text-xs font-bold cursor-pointer hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-600/20"
          >
            <Save size={14} className={isSaving ? "animate-spin" : ""} />
            <span>{isSaving ? "Publishing Layout..." : "Publish Live Layout"}</span>
          </button>
          <div className="flex gap-2">
            <button
              onClick={handleResetToDefaults}
              className="flex-1 bg-white dark:bg-stone-900 hover:bg-gray-50 dark:hover:bg-stone-800 text-gray-500 dark:text-stone-300 border border-gray-200 dark:border-stone-700 py-2.5 rounded-xl text-[10px] font-bold cursor-pointer transition-colors"
            >
              Reset to Original
            </button>
            {saveSuccess && (
              <div className="px-3 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all text-center">
                <CheckCircle size={11} className="shrink-0" />
                <span>Published!</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-100 dark:border-stone-800 mt-1">
            <button
              onClick={handleExportConfig}
              className="bg-white dark:bg-stone-900 hover:bg-amber-50/50 dark:hover:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-stone-750 py-2 rounded-xl text-[9px] font-bold cursor-pointer transition-all flex items-center justify-center gap-1 hover:scale-[1.01]"
            >
              <Upload size={10} className="text-amber-600 dark:text-amber-400" />
              <span>Export JSON</span>
            </button>
            <button
              onClick={() => {
                setBackupInput('');
                setShowBackupModal(true);
                setBackupStatus('');
                setBackupMsg('Paste your previously copied configuration JSON here, then click "Apply Import"!');
              }}
              className="bg-white dark:bg-stone-900 hover:bg-amber-50/50 dark:hover:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-stone-750 py-2 rounded-xl text-[9px] font-bold cursor-pointer transition-all flex items-center justify-center gap-1 hover:scale-[1.01]"
            >
              <Save size={10} className="text-amber-600 dark:text-amber-400" />
              <span>Import JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editor Center Stage (Dynamic Properties Panel) */}
      <div className="lg:col-span-5 border-r border-gray-150 dark:border-stone-800 bg-gray-50/50 dark:bg-stone-900/40 flex flex-col p-4 flex-1 max-h-[720px] overflow-y-auto scrollbar-thin pr-2">
        <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 font-mono mb-3">Element Properties</h4>
        
        {selectedWidgetId ? (
          (() => {
            const widget = activePage.sections.find(s => s.id === selectedWidgetId);
            if (!widget) return <div className="text-xs text-gray-400 dark:text-stone-500">Select a section to configure properties.</div>;
            
            return (
              <motion.div 
                key={widget.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white dark:bg-stone-900 p-5 rounded-3xl border border-gray-200/50 dark:border-stone-800 flex flex-col gap-4.5 shadow-sm text-stone-900 dark:text-stone-100"
              >
                <div className="flex items-center gap-2 pb-3.5 border-b border-gray-100 dark:border-stone-800">
                  <span className="p-1 px-2.5 bg-brand-soft/10 text-brand-soft rounded-lg text-[10px] font-black uppercase font-mono tracking-tight capitalize">
                    {widget.type}
                  </span>
                  <h3 className="text-xs font-black text-gray-900 dark:text-stone-100 truncate">Advanced Features</h3>
                </div>

                {/* Targeting / Placement Toggle in Advanced Features */}
                <div className="bg-slate-50 dark:bg-stone-800/80 border border-slate-150 dark:border-stone-700 rounded-2xl p-3 text-left space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[8.5px] font-black uppercase tracking-wider text-slate-500 dark:text-stone-400 font-mono">📍 Display Target Scope</span>
                    <span className="text-[7px] bg-slate-200 dark:bg-stone-700 text-slate-700 dark:text-stone-200 font-bold px-1.5 py-0.5 rounded-full uppercase">Target</span>
                  </div>
                  <div>
                    <label className="block text-[7.5px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono mb-1">Where should this widget display?</label>
                    <div className="grid grid-cols-3 gap-1 bg-white dark:bg-stone-900 p-1 rounded-xl border border-slate-200/85 dark:border-stone-700">
                      {(['all', 'site_only', 'blog_only'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateWidgetProp(widget.id, 'targetPlacement', mode)}
                          className={cn(
                            "py-1 text-[8px] font-black uppercase tracking-wider rounded-lg transition-all",
                            (widget.targetPlacement || 'all') === mode
                              ? "bg-slate-900 text-white shadow-sm"
                              : "text-gray-500 hover:text-gray-850 hover:bg-gray-50"
                          )}
                        >
                          {mode === 'all' ? 'Everywhere' : mode === 'site_only' ? 'Site Only' : 'Blog Only'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Subtitle / Title settings */}
                {widget.title !== undefined && (
                  <div>
                    <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider mb-1.5 font-mono">Heading Title</label>
                    <input
                      type="text"
                      value={widget.title}
                      onChange={(e) => updateWidgetProp(widget.id, 'title', e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-950 focus:outline-none focus:border-brand-soft"
                    />
                  </div>
                )}

                {widget.subtitle !== undefined && (
                  <div>
                    <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider mb-1.5 font-mono">Leading Subtitle</label>
                    <textarea
                      value={widget.subtitle}
                      onChange={(e) => updateWidgetProp(widget.id, 'subtitle', e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 min-h-[60px] focus:outline-none focus:border-brand-soft focus:bg-white resize-none"
                    />
                  </div>
                )}

                {/* TYPE-SPECIFIC EDITORS */}
                
                {/* Hero Widget Special properties */}
                {widget.type === 'hero' && (
                  <>
                    <div className="bg-orange-50/20 border border-orange-100 p-4 rounded-2xl mb-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h5 className="text-[10px] font-black uppercase text-orange-950 font-heading">Hero Layout Style</h5>
                        {(widget.layoutStyle?.startsWith('carousel-')) && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 text-[9px] font-black uppercase tracking-wider">
                            Multi-Image Cycling
                          </span>
                        )}
                      </div>
                      <div>
                        <select
                          value={widget.layoutStyle || 'classic-center'}
                          onChange={(e) => updateWidgetProp(widget.id, 'layoutStyle', e.target.value)}
                          className="w-full bg-white border border-orange-200 rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:border-brand-soft"
                        >
                          <optgroup label="✨ Multi-Image Cycling Styles">
                            <option value="carousel-fullbleed">🎠 13. Cinema Fullbleed Multi-Image Carousel</option>
                            <option value="carousel-split">🎞️ 14. Split Showcase Multi-Image Carousel</option>
                            <option value="carousel-cards-deck">🃏 15. 3D Multi-Image Card Deck / Stack</option>
                            <option value="carousel-crossfade-glow">✨ 16. Ambient Spotlight Multi-Image Crossfade</option>
                            <option value="carousel-editorial-split">🖤 17. Editorial Split Showcase (Text Left, Art Right)</option>
                            <option value="carousel-lookbook-mosaic">🖼️ 18. Lookbook Bento Mosaic (Multi-Design Grid)</option>
                            <option value="carousel-gallery-triptych">🎭 19. Triple-Panel Design Triptych (3-Up Runway)</option>
                            <option value="carousel-atelier-frame">🏛️ 20. Gallery Matte Framed Showcase (Art Left)</option>
                            <option value="carousel-cinema-captionbar">🎬 21. Wide Cinema Stage + Bottom Caption Dock</option>
                          </optgroup>
                          <optgroup label="Standard Static Styles">
                            <option value="classic-center">🎈 1. Classic Centered Banner</option>
                            <option value="split-left">🧸 2. Left Split (Content on Left)</option>
                            <option value="split-right">🎨 3. Right Split (Content on Right)</option>
                            <option value="minimal-stark">🤍 4. Minimal Stark (No Image)</option>
                            <option value="bg-image-overlay">🌌 5. Cover Background Image Overlay</option>
                            <option value="glass-card-left">🔮 6. Floating Left Glassmorphic Card</option>
                            <option value="neo-brutalist">💾 7. Playful Neo-Brutalist (Offset)</option>
                            <option value="editorial-serif">🌸 8. Editorial Serif (Warm Curved Arch)</option>
                            <option value="asymmetric-modern">📐 9. Asymmetric Floating Staggered Grid</option>
                            <option value="curved-wave-bottom">🌊 10. Wave Wave Bottom Divider</option>
                            <option value="bento-collage">🍱 11. Bento Grid Hero Collage</option>
                            <option value="two-tone-staggered">🌗 12. Two-Tone Column Staggered Split</option>
                          </optgroup>
                        </select>
                        <p className="text-[9px] text-orange-600 mt-1 leading-normal">
                          Choose from 21 responsive styles, including 9 dynamic multi-image design-showcase carousels!
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider mb-1.5 font-mono">Button Copy</label>
                        <input
                          type="text"
                          value={widget.buttonText || ''}
                          onChange={(e) => updateWidgetProp(widget.id, 'buttonText', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:border-brand-soft"
                        />
                      </div>
                      <TargetLinkSelector
                        label="Button Target View / URL"
                        value={widget.buttonLink || 'catalog'}
                        onChange={(val) => updateWidgetProp(widget.id, 'buttonLink', val)}
                      />
                    </div>

                    {/* Multi-Image Cycling Gallery Manager for Carousel Hero Styles */}
                    {(widget.layoutStyle?.startsWith('carousel-') || (widget.imageUrls && widget.imageUrls.length > 1)) ? (
                      <div className="bg-amber-50/40 border border-amber-200/70 p-4 rounded-2xl space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h5 className="text-[11px] font-black uppercase text-amber-950 font-heading">
                              Multi-Image Cycling Gallery
                            </h5>
                            <p className="text-[9px] text-amber-700">
                              These images will automatically cycle with smooth animations.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const currentList = Array.isArray(widget.imageUrls) ? [...widget.imageUrls] : (widget.imageUrl ? [widget.imageUrl] : []);
                              currentList.push('https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1400&auto=format&fit=crop&q=80');
                              updateWidgetProp(widget.id, 'imageUrls', currentList);
                            }}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] uppercase rounded-xl transition-all cursor-pointer shadow-xs"
                          >
                            + Add Slide
                          </button>
                        </div>

                        {/* List of images */}
                        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                          {(Array.isArray(widget.imageUrls) && widget.imageUrls.length > 0 ? widget.imageUrls : (widget.imageUrl ? [widget.imageUrl] : ['https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=1400&auto=format&fit=crop&q=80'])).map((url, imgIdx, arr) => (
                            <div key={imgIdx} className="p-2.5 bg-white border border-amber-100 rounded-xl flex items-center gap-2.5 shadow-xs">
                              <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-gray-100 shrink-0 border border-gray-200 group/thumb">
                                <img src={url} alt={`Slide ${imgIdx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                <label className="absolute inset-0 bg-black/60 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex flex-col items-center justify-center text-[8px] font-black text-white uppercase tracking-tighter cursor-pointer text-center p-1">
                                  <span>Replace</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={async (ev) => {
                                      const fl = ev.target.files?.[0];
                                      if (fl) {
                                        try {
                                          const compressed = await compressImage(fl, 1600, 1600, 0.88);
                                          const updated = [...arr];
                                          updated[imgIdx] = compressed;
                                          updateWidgetProp(widget.id, 'imageUrls', updated);
                                          if (imgIdx === 0) updateWidgetProp(widget.id, 'imageUrl', compressed);
                                        } catch (e) {
                                          console.error("Slide replace failed", e);
                                        }
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-[9px] font-mono font-black text-amber-900 uppercase">Slide #{imgIdx + 1}</span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAdjustingSlide(
                                          adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === imgIdx && adjustingSlide?.isHeroGallery
                                            ? null 
                                            : { widgetId: widget.id, slideIndex: imgIdx, isHeroGallery: true }
                                        );
                                      }}
                                      className={cn(
                                        "px-2 py-0.5 rounded-lg border text-[9px] font-bold flex items-center gap-1 cursor-pointer transition-all",
                                        adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === imgIdx && adjustingSlide?.isHeroGallery
                                          ? "bg-amber-500 text-slate-950 border-amber-500 font-black shadow-xs"
                                          : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                                      )}
                                      title="Shift image position / adjust design framing"
                                    >
                                      <Sliders size={10} />
                                      <span>Adjust Framing</span>
                                    </button>

                                    {imgIdx > 0 && (
                                      <button
                                        type="button"
                                        title="Move slide up"
                                        onClick={() => {
                                          const updated = [...arr];
                                          const temp = updated[imgIdx - 1];
                                          updated[imgIdx - 1] = updated[imgIdx];
                                          updated[imgIdx] = temp;
                                          updateWidgetProp(widget.id, 'imageUrls', updated);
                                          if (updated[0]) updateWidgetProp(widget.id, 'imageUrl', updated[0]);

                                          // Keep slideAdjustments in sync
                                          const adjs = widget.slideAdjustments ? [...widget.slideAdjustments] : [];
                                          const tempAdj = adjs[imgIdx - 1];
                                          adjs[imgIdx - 1] = adjs[imgIdx] || { focalX: 50, focalY: 50, zoom: 1, objectFit: 'cover' };
                                          adjs[imgIdx] = tempAdj || { focalX: 50, focalY: 50, zoom: 1, objectFit: 'cover' };
                                          updateWidgetProp(widget.id, 'slideAdjustments', adjs);
                                        }}
                                        className="text-[9px] text-gray-500 hover:text-slate-900 px-1 font-bold cursor-pointer hover:bg-gray-100 rounded"
                                      >
                                        ↑
                                      </button>
                                    )}
                                    {imgIdx < arr.length - 1 && (
                                      <button
                                        type="button"
                                        title="Move slide down"
                                        onClick={() => {
                                          const updated = [...arr];
                                          const temp = updated[imgIdx + 1];
                                          updated[imgIdx + 1] = updated[imgIdx];
                                          updated[imgIdx] = temp;
                                          updateWidgetProp(widget.id, 'imageUrls', updated);
                                          if (updated[0]) updateWidgetProp(widget.id, 'imageUrl', updated[0]);

                                          // Keep slideAdjustments in sync
                                          const adjs = widget.slideAdjustments ? [...widget.slideAdjustments] : [];
                                          const tempAdj = adjs[imgIdx + 1];
                                          adjs[imgIdx + 1] = adjs[imgIdx] || { focalX: 50, focalY: 50, zoom: 1, objectFit: 'cover' };
                                          adjs[imgIdx] = tempAdj || { focalX: 50, focalY: 50, zoom: 1, objectFit: 'cover' };
                                          updateWidgetProp(widget.id, 'slideAdjustments', adjs);
                                        }}
                                        className="text-[9px] text-gray-500 hover:text-slate-900 px-1 font-bold cursor-pointer hover:bg-gray-100 rounded"
                                      >
                                        ↓
                                      </button>
                                    )}
                                    {arr.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = arr.filter((_, i) => i !== imgIdx);
                                          updateWidgetProp(widget.id, 'imageUrls', updated);
                                          if (updated[0]) updateWidgetProp(widget.id, 'imageUrl', updated[0]);

                                          if (widget.slideAdjustments) {
                                            const adjs = widget.slideAdjustments.filter((_, i) => i !== imgIdx);
                                            updateWidgetProp(widget.id, 'slideAdjustments', adjs);
                                          }
                                        }}
                                        className="text-[9px] text-red-500 hover:text-red-700 font-bold cursor-pointer ml-1"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <input
                                  type="text"
                                  placeholder="https://..."
                                  value={url}
                                  onChange={(e) => {
                                    const updated = [...arr];
                                    updated[imgIdx] = e.target.value;
                                    updateWidgetProp(widget.id, 'imageUrls', updated);
                                    if (imgIdx === 0) updateWidgetProp(widget.id, 'imageUrl', e.target.value);
                                  }}
                                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-mono focus:outline-none focus:border-brand-soft"
                                />

                                {adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === imgIdx && adjustingSlide?.isHeroGallery && (
                                  <div className="mt-2.5 pt-2 border-t border-amber-200">
                                    <CarouselImageAdjuster
                                      imageUrl={url}
                                      framing={widget.slideAdjustments?.[imgIdx] || widget.slides?.[imgIdx] || { focalX: 50, focalY: 50, zoom: 1, objectFit: 'cover' }}
                                      onChange={(newFraming) => {
                                        const currentAdjs = widget.slideAdjustments ? [...widget.slideAdjustments] : [];
                                        currentAdjs[imgIdx] = newFraming;
                                        updateWidgetProp(widget.id, 'slideAdjustments', currentAdjs);
                                      }}
                                      onClose={() => setAdjustingSlide(null)}
                                      slideTitle={`Slide #${imgIdx + 1}`}
                                      aspectRatio="banner"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Upload new slide (supports multiple files) */}
                        <div 
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={async (e) => {
                            e.preventDefault();
                            const files = Array.from(e.dataTransfer.files as FileList).filter((f: File) => f.type.startsWith('image/'));
                            if (files.length > 0) {
                              try {
                                const currentList = Array.isArray(widget.imageUrls) ? [...widget.imageUrls] : (widget.imageUrl ? [widget.imageUrl] : []);
                                for (const fl of files) {
                                  const compressed = await compressImage(fl, 1600, 1600, 0.88);
                                  currentList.push(compressed);
                                }
                                updateWidgetProp(widget.id, 'imageUrls', currentList);
                                if (!widget.imageUrl && currentList[0]) updateWidgetProp(widget.id, 'imageUrl', currentList[0]);
                              } catch (err) {
                                console.error("Carousel image drop upload failed", err);
                              }
                            }
                          }}
                          className="p-3.5 border-2 border-dashed border-amber-300 hover:border-amber-400 rounded-xl text-center relative bg-amber-50/60 hover:bg-amber-50 transition-colors cursor-pointer"
                        >
                          <span className="text-[10px] text-amber-900 block font-black">
                            + Upload Image(s) as New Carousel Slides
                          </span>
                          <span className="text-[8px] text-amber-700 block mt-0.5 font-sans">
                            Drag & drop or click to select single or multiple images
                          </span>
                          <input 
                            type="file" 
                            accept="image/*"
                            multiple
                            onChange={async (ev) => {
                              const files = ev.target.files ? Array.from(ev.target.files as FileList) : [];
                              if (files.length > 0) {
                                try {
                                  const currentList = Array.isArray(widget.imageUrls) ? [...widget.imageUrls] : (widget.imageUrl ? [widget.imageUrl] : []);
                                  for (const fl of files) {
                                    const compressed = await compressImage(fl, 1600, 1600, 0.88);
                                    currentList.push(compressed);
                                  }
                                  updateWidgetProp(widget.id, 'imageUrls', currentList);
                                  if (!widget.imageUrl && currentList[0]) updateWidgetProp(widget.id, 'imageUrl', currentList[0]);
                                  ev.target.value = '';
                                } catch (e) {
                                  console.error("Multi-image upload failed", e);
                                }
                              }
                            }}
                            className="absolute inset-0 opacity-0 cursor-pointer" 
                          />
                        </div>

                        {/* Cycle speed */}
                        <div className="flex items-center justify-between pt-1 text-[10px]">
                          <span className="font-bold text-gray-700">Slide Transition Speed</span>
                          <select
                            value={(widget as any).cycleInterval || 4500}
                            onChange={(e) => updateWidgetProp(widget.id, 'cycleInterval', Number(e.target.value))}
                            className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-[10px] font-bold"
                          >
                            <option value={3000}>3.0s (Fast)</option>
                            <option value={4500}>4.5s (Standard)</option>
                            <option value={6000}>6.0s (Relaxed)</option>
                            <option value={8000}>8.0s (Slow)</option>
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Hero Graphic Image</label>
                          <button
                            type="button"
                            onClick={() => {
                              updateWidgetProp(widget.id, 'layoutStyle', 'carousel-fullbleed');
                              const initial = widget.imageUrl ? [widget.imageUrl] : [];
                              updateWidgetProp(widget.id, 'imageUrls', initial);
                            }}
                            className="text-[9px] text-amber-700 hover:text-amber-900 font-bold underline cursor-pointer"
                          >
                            Switch to Multi-Image Carousel
                          </button>
                        </div>
                        <input
                          type="text"
                          placeholder="https://..."
                          value={widget.imageUrl || ''}
                          onChange={(e) => updateWidgetProp(widget.id, 'imageUrl', e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold focus:outline-none focus:border-brand-soft mb-2"
                        />
                        <div className="p-4 border-2 border-dashed border-gray-200/60 rounded-xl text-center relative bg-gray-50/30">
                          <span className="text-[10px] text-gray-400 block font-bold">Drag & Drop Image File here to convert to site asset</span>
                          <input 
                            type="file" 
                            accept="image/*"
                            onChange={(ev) => {
                              const fl = ev.target.files?.[0];
                              if (fl) handleWidgetImageUpload(widget.id, fl);
                            }}
                            className="absolute inset-0 opacity-0 cursor-pointer" 
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Gallery Widget Item & Image Framing editors */}
                {widget.type === 'gallery' && (
                  <div className="space-y-4">
                    {/* Header with Add Button */}
                    <div className="flex justify-between items-center">
                      <div>
                        <label className="block text-[9px] font-black uppercase text-amber-800 tracking-wider font-mono">
                          Gallery Cards & Showcase Images
                        </label>
                        <p className="text-[10px] text-stone-500">Reorder cards, shift image positions, and adjust design framing</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const currentItems = Array.isArray(widget.items) && widget.items.length > 0 
                            ? [...widget.items] 
                            : [
                                {
                                  name: 'Dragon Hoard Hooded Armor',
                                  caption: 'Keeps me warm during late night D&D campaign sessions!',
                                  userDisplayName: 'Sir Gareth of York',
                                  userPhotoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
                                  url: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=1000&auto=format&fit=crop&q=80',
                                  featured: true
                                },
                                {
                                  name: 'Spellcaster Heavy Fleece',
                                  caption: 'The gold foil arcane runes shine brilliantly in the sunlight.',
                                  userDisplayName: 'Lyra Moonwhisper',
                                  userPhotoURL: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
                                  url: 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=1000&auto=format&fit=crop&q=80',
                                  featured: false
                                },
                                {
                                  name: 'Mythic Griffin Flight Tee',
                                  caption: 'Wore it to Renaissance Faire and got so many compliments!',
                                  userDisplayName: 'Thorin Ironshield',
                                  userPhotoURL: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&auto=format&fit=crop&q=80',
                                  url: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop&q=80',
                                  featured: false
                                },
                                {
                                  name: 'Bag of Holding Expedition Tote',
                                  caption: 'Carries all my spellbooks, 10 dice sets, and DM screen.',
                                  userDisplayName: 'Aria Silverleaf',
                                  userPhotoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
                                  url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=1000&auto=format&fit=crop&q=80',
                                  featured: false
                                }
                              ];
                          const newItem = {
                            name: 'Mythic Forged Artifact',
                            caption: 'Handcrafted custom print design.',
                            userDisplayName: 'Guild Artisan',
                            url: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1200&auto=format&fit=crop&q=80',
                            featured: false
                          };
                          updateWidgetProp(widget.id, 'items', [...currentItems, newItem]);
                        }}
                        className="text-[10px] font-black text-amber-700 hover:text-amber-900 hover:underline flex items-center gap-1 cursor-pointer bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200"
                      >
                        <Plus size={12} /> Add Artifact Card
                      </button>
                    </div>

                    {/* Layout Style Toggle */}
                    <div className="grid grid-cols-2 gap-2 bg-stone-50 dark:bg-stone-900 p-2 rounded-xl border border-stone-200 dark:border-stone-800">
                      <div>
                        <label className="block text-[8px] font-black uppercase text-stone-400 font-mono">Display Layout</label>
                        <select
                          value={widget.layoutStyle || 'grid'}
                          onChange={(e) => updateWidgetProp(widget.id, 'layoutStyle', e.target.value)}
                          className="w-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-bold mt-0.5"
                        >
                          <option value="grid">Editorial Grid (Responsive)</option>
                          <option value="carousel">Horizontal Swipe Carousel</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[8px] font-black uppercase text-stone-400 font-mono">Max Items Shown</label>
                        <select
                          value={widget.limit || 8}
                          onChange={(e) => updateWidgetProp(widget.id, 'limit', Number(e.target.value))}
                          className="w-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-bold mt-0.5"
                        >
                          <option value={4}>4 Cards</option>
                          <option value={8}>8 Cards (Standard)</option>
                          <option value={12}>12 Cards</option>
                          <option value={16}>16 Cards</option>
                        </select>
                      </div>
                    </div>

                    {/* Items List with Shift / Move and Image Framing */}
                    <div className="flex flex-col gap-3 max-h-[500px] overflow-y-auto pr-1">
                      {((Array.isArray(widget.items) && widget.items.length > 0)
                        ? widget.items
                        : [
                            {
                              name: 'Dragon Hoard Hooded Armor',
                              caption: 'Keeps me warm during late night D&D campaign sessions!',
                              userDisplayName: 'Sir Gareth of York',
                              url: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=1000&auto=format&fit=crop&q=80',
                              featured: true
                            },
                            {
                              name: 'Spellcaster Heavy Fleece',
                              caption: 'The gold foil arcane runes shine brilliantly in the sunlight.',
                              userDisplayName: 'Lyra Moonwhisper',
                              url: 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=1000&auto=format&fit=crop&q=80',
                              featured: false
                            },
                            {
                              name: 'Mythic Griffin Flight Tee',
                              caption: 'Wore it to Renaissance Faire and got so many compliments!',
                              userDisplayName: 'Thorin Ironshield',
                              url: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop&q=80',
                              featured: false
                            },
                            {
                              name: 'Bag of Holding Expedition Tote',
                              caption: 'Carries all my spellbooks, 10 dice sets, and DM screen.',
                              userDisplayName: 'Aria Silverleaf',
                              url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=1000&auto=format&fit=crop&q=80',
                              featured: false
                            }
                          ]
                      ).map((item: any, gIdx: number, arr: any[]) => {
                        const framing = widget.itemAdjustments?.[gIdx] || {
                          focalX: item.focalX ?? 50,
                          focalY: item.focalY ?? 50,
                          zoom: item.zoom ?? 1,
                          objectFit: item.objectFit || 'cover'
                        };

                        return (
                          <div key={gIdx} className="p-3 bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-700 rounded-xl space-y-2 relative shadow-xs">
                            <div className="flex justify-between items-center">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black text-amber-700 dark:text-amber-400 font-mono">
                                  Card #{gIdx + 1}
                                </span>
                                {item.featured && (
                                  <span className="bg-amber-400 text-stone-950 text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase">
                                    Featured
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                {gIdx > 0 && (
                                  <button
                                    type="button"
                                    title="Shift image position earlier (Move Up)"
                                    onClick={() => {
                                      const items = [...arr];
                                      const temp = items[gIdx - 1];
                                      items[gIdx - 1] = items[gIdx];
                                      items[gIdx] = temp;
                                      updateWidgetProp(widget.id, 'items', items);

                                      if (widget.itemAdjustments) {
                                        const adjs = [...widget.itemAdjustments];
                                        const tempAdj = adjs[gIdx - 1];
                                        adjs[gIdx - 1] = adjs[gIdx];
                                        adjs[gIdx] = tempAdj;
                                        updateWidgetProp(widget.id, 'itemAdjustments', adjs);
                                      }
                                    }}
                                    className="p-1 rounded text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer text-[10px] font-bold flex items-center gap-0.5"
                                  >
                                    <MoveUp size={11} />
                                    <span>Up</span>
                                  </button>
                                )}
                                {gIdx < arr.length - 1 && (
                                  <button
                                    type="button"
                                    title="Shift image position later (Move Down)"
                                    onClick={() => {
                                      const items = [...arr];
                                      const temp = items[gIdx + 1];
                                      items[gIdx + 1] = items[gIdx];
                                      items[gIdx] = temp;
                                      updateWidgetProp(widget.id, 'items', items);

                                      if (widget.itemAdjustments) {
                                        const adjs = [...widget.itemAdjustments];
                                        const tempAdj = adjs[gIdx + 1];
                                        adjs[gIdx + 1] = adjs[gIdx];
                                        adjs[gIdx] = tempAdj;
                                        updateWidgetProp(widget.id, 'itemAdjustments', adjs);
                                      }
                                    }}
                                    className="p-1 rounded text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer text-[10px] font-bold flex items-center gap-0.5"
                                  >
                                    <MoveDown size={11} />
                                    <span>Down</span>
                                  </button>
                                )}
                                {arr.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const items = arr.filter((_, idx) => idx !== gIdx);
                                      updateWidgetProp(widget.id, 'items', items);
                                      if (widget.itemAdjustments) {
                                        const adjs = widget.itemAdjustments.filter((_: any, idx: number) => idx !== gIdx);
                                        updateWidgetProp(widget.id, 'itemAdjustments', adjs);
                                      }
                                    }}
                                    className="text-red-500 hover:text-red-700 cursor-pointer p-1 rounded hover:bg-red-50 ml-1"
                                    title="Delete card"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[8px] font-black uppercase text-stone-400 font-mono">Product Name</label>
                                <input
                                  type="text"
                                  value={item.name || ''}
                                  onChange={(e) => {
                                    const items = [...arr];
                                    items[gIdx] = { ...items[gIdx], name: e.target.value };
                                    updateWidgetProp(widget.id, 'items', items);
                                  }}
                                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[8px] font-black uppercase text-stone-400 font-mono">Creator/Hero</label>
                                <input
                                  type="text"
                                  value={item.userDisplayName || ''}
                                  onChange={(e) => {
                                    const items = [...arr];
                                    items[gIdx] = { ...items[gIdx], userDisplayName: e.target.value };
                                    updateWidgetProp(widget.id, 'items', items);
                                  }}
                                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[8px] font-black uppercase text-stone-400 font-mono">Caption / Review Quote</label>
                              <input
                                type="text"
                                value={item.caption || ''}
                                onChange={(e) => {
                                  const items = [...arr];
                                  items[gIdx] = { ...items[gIdx], caption: e.target.value };
                                  updateWidgetProp(widget.id, 'items', items);
                                }}
                                className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs"
                              />
                            </div>

                            {/* Image Source & Upload */}
                            <div>
                              <label className="block text-[8px] font-black uppercase text-stone-400 font-mono">Image URL / Replace</label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={item.url || ''}
                                  onChange={(e) => {
                                    const items = [...arr];
                                    items[gIdx] = { ...items[gIdx], url: e.target.value };
                                    updateWidgetProp(widget.id, 'items', items);
                                  }}
                                  className="flex-1 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-mono"
                                />
                                <div className="relative shrink-0">
                                  <button
                                    type="button"
                                    className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-[10px] font-bold cursor-pointer"
                                  >
                                    Upload
                                  </button>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                    onChange={async (ev) => {
                                      const fl = ev.target.files?.[0];
                                      if (fl) {
                                        try {
                                          const compressed = await compressImage(fl, 1600, 1600, 0.88);
                                          const items = [...arr];
                                          items[gIdx] = { ...items[gIdx], url: compressed };
                                          updateWidgetProp(widget.id, 'items', items);
                                        } catch (err) {
                                          console.error("Gallery image upload failed", err);
                                        }
                                      }
                                    }}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Adjust Framing & Shift Button */}
                            {item.url && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustingSlide(
                                    adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === gIdx && adjustingSlide?.isGalleryWidget
                                      ? null 
                                      : { widgetId: widget.id, slideIndex: gIdx, isGalleryWidget: true }
                                  );
                                }}
                                className={cn(
                                  "w-full mt-1.5 py-2 px-3 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center justify-between cursor-pointer transition-all",
                                  adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === gIdx && adjustingSlide?.isGalleryWidget
                                    ? "bg-amber-500 text-slate-950 border-amber-500 shadow-sm"
                                    : "bg-amber-50 hover:bg-amber-100/90 text-amber-950 border-amber-200"
                                )}
                              >
                                <div className="flex items-center gap-1.5">
                                  <Sliders size={13} />
                                  <span>Adjust Design Framing & Shift Image</span>
                                </div>
                                <span className="text-[9px] font-mono lowercase opacity-80">
                                  {framing.objectFit === 'contain' ? 'contain' : `${framing.focalX}% ${framing.focalY}%`} • {Math.round(framing.zoom * 100)}%
                                </span>
                              </button>
                            )}

                            {/* Embedded CarouselImageAdjuster Modal / Section */}
                            {adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === gIdx && adjustingSlide?.isGalleryWidget && item.url && (
                              <div className="mt-2.5">
                                <CarouselImageAdjuster
                                  imageUrl={item.url}
                                  framing={framing}
                                  onChange={(newFraming) => {
                                    const currentAdjs = widget.itemAdjustments ? [...widget.itemAdjustments] : [];
                                    currentAdjs[gIdx] = newFraming;
                                    updateWidgetProp(widget.id, 'itemAdjustments', currentAdjs);
                                  }}
                                  onClose={() => setAdjustingSlide(null)}
                                  slideTitle={`Card #${gIdx + 1}: ${item.name || 'Artifact'}`}
                                  aspectRatio="card"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Drag and Drop multi-image upload for new cards */}
                    <div 
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={async (e) => {
                        e.preventDefault();
                        const files = Array.from(e.dataTransfer.files as FileList).filter((f: File) => f.type.startsWith('image/'));
                        if (files.length > 0) {
                          try {
                            const currentList = Array.isArray(widget.items) && widget.items.length > 0 ? [...widget.items] : [];
                            for (const fl of files) {
                              const compressed = await compressImage(fl, 1600, 1600, 0.88);
                              currentList.push({
                                name: fl.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
                                caption: "Handcrafted customer creation.",
                                userDisplayName: "Guild Adventurer",
                                url: compressed,
                                featured: false
                              });
                            }
                            updateWidgetProp(widget.id, 'items', currentList);
                          } catch (err) {
                            console.error("Multi-image upload to gallery failed", err);
                          }
                        }
                      }}
                      className="p-3.5 border-2 border-dashed border-amber-300 hover:border-amber-400 rounded-xl text-center relative bg-amber-50/60 hover:bg-amber-50 transition-colors cursor-pointer"
                    >
                      <span className="text-[10px] text-amber-900 block font-black">
                        + Drag & Drop Images to Add as Gallery Artifacts
                      </span>
                      <span className="text-[8px] text-amber-700 block mt-0.5 font-sans">
                        Automatically optimized & compressed for lightning-fast loading
                      </span>
                      <input 
                        type="file" 
                        accept="image/*"
                        multiple
                        onChange={async (ev) => {
                          const files = ev.target.files ? Array.from(ev.target.files as FileList) : [];
                          if (files.length > 0) {
                            try {
                              const currentList = Array.isArray(widget.items) && widget.items.length > 0 ? [...widget.items] : [];
                              for (const fl of files) {
                                const compressed = await compressImage(fl, 1600, 1600, 0.88);
                                currentList.push({
                                  name: fl.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
                                  caption: "Handcrafted customer creation.",
                                  userDisplayName: "Guild Adventurer",
                                  url: compressed,
                                  featured: false
                                });
                              }
                              updateWidgetProp(widget.id, 'items', currentList);
                              ev.target.value = '';
                            } catch (e) {
                              console.error("Gallery files upload failed", e);
                            }
                          }
                        }}
                        className="absolute inset-0 opacity-0 cursor-pointer" 
                      />
                    </div>
                  </div>
                )}

                {/* Carousel Widget Slide editors */}
                {widget.type === 'carousel' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Slides list ({widget.slides?.length || 0})</label>
                      <button
                        onClick={() => {
                          const slides = widget.slides || [];
                          const newSlide = {
                            imageUrl: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1200&auto=format&fit=crop&q=80',
                            title: 'New Collections Swipe',
                            subtitle: 'Explore custom prints & designs.',
                            buttonText: 'Shop Best Sellers',
                            buttonLink: 'catalog'
                          };
                          updateWidgetProp(widget.id, 'slides', [...slides, newSlide]);
                        }}
                        className="text-[10px] font-black text-rose-500 hover:text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={12} /> Add New Slide
                      </button>
                    </div>

                    <div className="flex flex-col gap-3.5 max-h-[480px] overflow-y-auto pr-1">
                      {(widget.slides || []).map((slide, sIdx) => (
                        <div key={sIdx} className="p-3 bg-pink-50/10 border border-pink-100 dark:border-stone-700 rounded-xl space-y-2.5 relative">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-pink-600 dark:text-pink-400 font-mono">Slide #{sIdx + 1}</span>
                            <div className="flex items-center gap-1">
                              {sIdx > 0 && (
                                <button
                                  type="button"
                                  title="Shift slide earlier in carousel (Move Up)"
                                  onClick={() => {
                                    const slides = [...widget.slides!];
                                    const temp = slides[sIdx - 1];
                                    slides[sIdx - 1] = slides[sIdx];
                                    slides[sIdx] = temp;
                                    updateWidgetProp(widget.id, 'slides', slides);
                                  }}
                                  className="p-1 rounded text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer text-[10px] font-bold flex items-center gap-0.5"
                                >
                                  <MoveUp size={11} />
                                  <span>Up</span>
                                </button>
                              )}
                              {sIdx < (widget.slides || []).length - 1 && (
                                <button
                                  type="button"
                                  title="Shift slide later in carousel (Move Down)"
                                  onClick={() => {
                                    const slides = [...widget.slides!];
                                    const temp = slides[sIdx + 1];
                                    slides[sIdx + 1] = slides[sIdx];
                                    slides[sIdx] = temp;
                                    updateWidgetProp(widget.id, 'slides', slides);
                                  }}
                                  className="p-1 rounded text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer text-[10px] font-bold flex items-center gap-0.5"
                                >
                                  <MoveDown size={11} />
                                  <span>Down</span>
                                </button>
                              )}
                              {(widget.slides || []).length > 1 && (
                                <button
                                  onClick={() => {
                                    const slides = (widget.slides || []).filter((_, idx) => idx !== sIdx);
                                    updateWidgetProp(widget.id, 'slides', slides);
                                  }}
                                  className="text-red-500 hover:text-red-700 cursor-pointer p-1 rounded hover:bg-red-50 ml-1"
                                  title="Delete slide"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Title</label>
                            <input
                              type="text"
                              value={slide.title || ''}
                              onChange={(e) => {
                                const slides = [...widget.slides!];
                                slides[sIdx].title = e.target.value;
                                updateWidgetProp(widget.id, 'slides', slides);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Subtitle</label>
                            <input
                              type="text"
                              value={slide.subtitle || ''}
                              onChange={(e) => {
                                const slides = [...widget.slides!];
                                slides[sIdx].subtitle = e.target.value;
                                updateWidgetProp(widget.id, 'slides', slides);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">CTA Label</label>
                              <input
                                type="text"
                                value={slide.buttonText || ''}
                                onChange={(e) => {
                                  const slides = [...widget.slides!];
                                  slides[sIdx].buttonText = e.target.value;
                                  updateWidgetProp(widget.id, 'slides', slides);
                                }}
                                className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-semibold"
                              />
                            </div>
                            <TargetLinkSelector
                              label="Action Link / Target URL"
                              value={slide.buttonLink || 'catalog'}
                              onChange={(val) => {
                                const slides = [...widget.slides!];
                                slides[sIdx].buttonLink = val;
                                updateWidgetProp(widget.id, 'slides', slides);
                              }}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Image Source (URL or Upload)</label>
                            <input
                              type="text"
                              value={slide.imageUrl || ''}
                              onChange={(e) => {
                                const slides = [...widget.slides!];
                                slides[sIdx].imageUrl = e.target.value;
                                updateWidgetProp(widget.id, 'slides', slides);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-mono"
                            />
                            <div className="p-2 border border-dashed border-pink-200 text-center bg-white rounded-lg relative mt-1 select-none">
                              <span className="text-[8px] text-pink-500 font-bold block font-sans">Upload Cover slide Image</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleSlideImageUpload(widget.id, sIdx, file);
                                }}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                              />
                            </div>

                            {/* Adjust Framing & Focal Point Button */}
                            {slide.imageUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustingSlide(
                                    adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === sIdx && !adjustingSlide?.isHeroGallery
                                      ? null 
                                      : { widgetId: widget.id, slideIndex: sIdx, isHeroGallery: false }
                                  );
                                }}
                                className={cn(
                                  "w-full mt-2 py-2 px-3 rounded-xl border text-[10px] font-black uppercase tracking-wider flex items-center justify-between cursor-pointer transition-all",
                                  adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === sIdx && !adjustingSlide?.isHeroGallery
                                    ? "bg-amber-500 text-slate-950 border-amber-500 shadow-sm"
                                    : "bg-amber-50 hover:bg-amber-100/90 text-amber-950 border-amber-200"
                                )}
                              >
                                <div className="flex items-center gap-1.5">
                                  <Sliders size={13} />
                                  <span>Adjust Design Framing & Shift Image</span>
                                </div>
                                <span className="text-[9px] font-mono lowercase opacity-80">
                                  {slide.objectFit === 'contain' ? 'contain' : `${slide.focalX ?? 50}% ${slide.focalY ?? 50}%`} • {Math.round((slide.zoom ?? 1) * 100)}%
                                </span>
                              </button>
                            )}

                            {/* Embedded Carousel Image Adjuster */}
                            {adjustingSlide?.widgetId === widget.id && adjustingSlide?.slideIndex === sIdx && !adjustingSlide?.isHeroGallery && slide.imageUrl && (
                              <div className="mt-2.5">
                                <CarouselImageAdjuster
                                  imageUrl={slide.imageUrl}
                                  framing={{
                                    focalX: slide.focalX ?? 50,
                                    focalY: slide.focalY ?? 50,
                                    zoom: slide.zoom ?? 1,
                                    objectFit: slide.objectFit || 'cover'
                                  }}
                                  onChange={(newFraming) => {
                                    const slides = [...widget.slides!];
                                    slides[sIdx] = {
                                      ...slides[sIdx],
                                      focalX: newFraming.focalX,
                                      focalY: newFraming.focalY,
                                      zoom: newFraming.zoom,
                                      objectFit: newFraming.objectFit
                                    };
                                    updateWidgetProp(widget.id, 'slides', slides);
                                  }}
                                  onClose={() => setAdjustingSlide(null)}
                                  slideTitle={`Slide #${sIdx + 1}`}
                                  aspectRatio="banner"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Testimonials Widget Review editors */}
                {widget.type === 'testimonials' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Reviews list ({widget.reviews?.length || 0})</label>
                      <button
                        onClick={() => {
                          const reviews = widget.reviews || [];
                          const newReview = {
                            quote: "The cozy quality of everything here blew us away. Customer service helped us match perfectly!",
                            author: "Jane Doe",
                            role: "Happy Parent",
                            rating: 5,
                            avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80"
                          };
                          updateWidgetProp(widget.id, 'reviews', [...reviews, newReview]);
                        }}
                        className="text-[10px] font-black text-indigo-500 hover:text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={12} /> Add New Review
                      </button>
                    </div>

                    <div className="flex flex-col gap-3.5 max-h-[380px] overflow-y-auto pr-1">
                      {(widget.reviews || []).map((rev, rIdx) => (
                        <div key={rIdx} className="p-3 bg-indigo-50/10 border border-indigo-100 rounded-xl space-y-2.5 relative">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-indigo-600 font-mono">Review #{rIdx + 1}</span>
                            {(widget.reviews || []).length > 1 && (
                              <button
                                onClick={() => {
                                  const reviews = (widget.reviews || []).filter((_, idx) => idx !== rIdx);
                                  updateWidgetProp(widget.id, 'reviews', reviews);
                                }}
                                className="text-red-500 hover:text-red-750 cursor-pointer p-1 rounded hover:bg-red-50"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Author Name</label>
                            <input
                              type="text"
                              value={rev.author || ''}
                              onChange={(e) => {
                                const reviews = [...widget.reviews!];
                                reviews[rIdx].author = e.target.value;
                                updateWidgetProp(widget.id, 'reviews', reviews);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Author Badge / Bio Description</label>
                            <input
                              type="text"
                              value={rev.role || ''}
                              onChange={(e) => {
                                const reviews = [...widget.reviews!];
                                reviews[rIdx].role = e.target.value;
                                updateWidgetProp(widget.id, 'reviews', reviews);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs"
                              placeholder="e.g. Mom of two, verified buyer"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Rating (1-5 Stars)</label>
                            <select
                              value={rev.rating || 5}
                              onChange={(e) => {
                                const reviews = [...widget.reviews!];
                                reviews[rIdx].rating = parseInt(e.target.value);
                                updateWidgetProp(widget.id, 'reviews', reviews);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                            >
                              <option value="5">⭐⭐⭐⭐⭐ (5 Stars)</option>
                              <option value="4">⭐⭐⭐⭐ (4 Stars)</option>
                              <option value="3">⭐⭐⭐ (3 Stars)</option>
                              <option value="2">⭐⭐ (2 Stars)</option>
                              <option value="1">⭐ (1 Star)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Testimonial Quote</label>
                            <textarea
                              value={rev.quote || ''}
                              onChange={(e) => {
                                const reviews = [...widget.reviews!];
                                reviews[rIdx].quote = e.target.value;
                                updateWidgetProp(widget.id, 'reviews', reviews);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs min-h-[50px] resize-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Avatar Image (URL or Upload)</label>
                            <input
                              type="text"
                              value={rev.avatarUrl || ''}
                              onChange={(e) => {
                                const reviews = [...widget.reviews!];
                                reviews[rIdx].avatarUrl = e.target.value;
                                updateWidgetProp(widget.id, 'reviews', reviews);
                              }}
                              className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-mono"
                            />
                            <div className="p-2 border border-dashed border-indigo-200 text-center bg-white rounded-lg relative mt-1 select-none">
                              <span className="text-[8px] text-indigo-500 font-bold block font-sans">Upload Avatar Image</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleReviewAvatarUpload(widget.id, rIdx, file);
                                }}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Google Reviews Widget Inspector */}
                {widget.type === 'google_reviews' && (
                  <div className="space-y-4 text-left">
                    <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-2xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <GoogleGIcon className="w-5 h-5 shrink-0" />
                        <div>
                          <div className="text-xs font-black text-amber-950 dark:text-amber-200">Google Customer Reviews</div>
                          <div className="text-[10px] text-amber-800/80 dark:text-amber-300/80">
                            {builderGoogleReviewsSettings.googleRating.toFixed(1)} ★ rating &bull; {builderGoogleReviews.length} synced reviews
                          </div>
                        </div>
                      </div>
                      <a
                        href={builderGoogleReviewsSettings.googleReviewDirectUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[10px] font-bold inline-flex items-center gap-1 shrink-0 transition-transform active:scale-95"
                      >
                        <span>Test Link</span>
                        <ExternalLink size={10} />
                      </a>
                    </div>

                    {/* Section Title & Subtitle */}
                    <div className="space-y-1.5">
                      <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Section Heading</label>
                      <input
                        type="text"
                        value={widget.title || ''}
                        onChange={(e) => updateWidgetProp(widget.id, 'title', e.target.value)}
                        placeholder="e.g. Chronicled on Google"
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Section Subtitle / Description</label>
                      <textarea
                        value={widget.subtitle || ''}
                        onChange={(e) => updateWidgetProp(widget.id, 'subtitle', e.target.value)}
                        placeholder="Describe your authentic ratings and feedback..."
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-700 dark:text-stone-300 min-h-[55px] resize-none"
                      />
                    </div>

                    {/* Badge Label */}
                    <div className="space-y-1.5">
                      <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Top Pill Badge Text</label>
                      <input
                        type="text"
                        value={widget.badgeText || 'Google Customer Reviews'}
                        onChange={(e) => updateWidgetProp(widget.id, 'badgeText', e.target.value)}
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-800 dark:text-stone-200"
                      />
                    </div>

                    {/* Layout Style */}
                    <div className="space-y-1.5">
                      <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Widget Display Layout</label>
                      <select
                        value={widget.googleReviewsLayout || 'cards'}
                        onChange={(e) => updateWidgetProp(widget.id, 'googleReviewsLayout', e.target.value)}
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
                      >
                        <option value="cards">Showcase Cards Grid (Standard 3-column)</option>
                        <option value="compact">Horizontal Feed / Compact List</option>
                        <option value="badge">Minimal Trust Badge Bar</option>
                      </select>
                    </div>

                    {/* Maximum Reviews to Show */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Max Reviews Displayed</label>
                        <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400">
                          {widget.maxReviewsToShow || 6}
                        </span>
                      </div>
                      <select
                        value={widget.maxReviewsToShow || 6}
                        onChange={(e) => updateWidgetProp(widget.id, 'maxReviewsToShow', parseInt(e.target.value))}
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
                      >
                        <option value="3">3 Reviews</option>
                        <option value="6">6 Reviews (Recommended)</option>
                        <option value="9">9 Reviews</option>
                        <option value="12">12 Reviews</option>
                      </select>
                    </div>

                    {/* Toggles */}
                    <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={widget.filterFeaturedOnly || false}
                          onChange={(e) => updateWidgetProp(widget.id, 'filterFeaturedOnly', e.target.checked)}
                          className="rounded text-amber-500 focus:ring-amber-400"
                        />
                        <span className="text-xs text-stone-700 dark:text-stone-300 font-medium">
                          Show featured reviews only ({builderGoogleReviews.filter(r => r.featured).length} available)
                        </span>
                      </label>

                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={widget.showRatingSummary !== false}
                          onChange={(e) => updateWidgetProp(widget.id, 'showRatingSummary', e.target.checked)}
                          className="rounded text-amber-500 focus:ring-amber-400"
                        />
                        <span className="text-xs text-stone-700 dark:text-stone-300 font-medium">
                          Show Rating Summary Card ({builderGoogleReviewsSettings.googleRating.toFixed(1)} ★)
                        </span>
                      </label>

                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={widget.showReviewButton !== false}
                          onChange={(e) => updateWidgetProp(widget.id, 'showReviewButton', e.target.checked)}
                          className="rounded text-amber-500 focus:ring-amber-400"
                        />
                        <span className="text-xs text-stone-700 dark:text-stone-300 font-medium">
                          Show "Review Us on Google" CTA button
                        </span>
                      </label>
                    </div>

                    {/* Quick Live Preview of Loaded Reviews */}
                    <div className="pt-2 border-t border-stone-200 dark:border-stone-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-black uppercase text-stone-400 font-mono">
                          Live Sourced Reviews ({builderGoogleReviews.length})
                        </span>
                        <span className="text-[8px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 size={10} /> Synced from Google
                        </span>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                        {builderGoogleReviews.slice(0, 5).map((rev) => (
                          <div key={rev.id} className="p-2 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-left">
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-[10px] font-bold text-stone-900 dark:text-stone-100">{rev.authorName}</span>
                              <div className="flex text-amber-400 gap-0.5">
                                {[...Array(rev.rating || 5)].map((_, i) => (
                                  <Star key={i} size={8} className="fill-amber-400 text-amber-400" />
                                ))}
                              </div>
                            </div>
                            <p className="text-[9px] text-stone-500 dark:text-stone-400 line-clamp-1 italic">
                              "{rev.text}"
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Text & Media Narrative Widget Special properties */}
                {widget.type === 'text' && (
                  <div className="space-y-4 text-left">
                    {/* Rich text editing area with integrated Font Theme and Body Size selectors */}
                    <div className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-1.5">
                        <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Rich Text Content Block</label>
                        <div className="flex flex-wrap items-center gap-3">
                          {/* Font Theme selection */}
                          <div className="flex items-center gap-1">
                            <span className="text-[8px] font-black uppercase text-gray-450 font-mono">Font:</span>
                            <select
                              value={widget.fontFamily || 'sans'}
                              onChange={(e) => updateWidgetProp(widget.id, 'fontFamily', e.target.value)}
                              className="bg-stone-50 border border-gray-200 rounded-lg p-1 px-1.5 text-[10px] font-bold focus:outline-none focus:border-amber-500 text-stone-750"
                            >
                              <option value="sans">Inter (Sans)</option>
                              <option value="serif">Playfair (Serif)</option>
                              <option value="mono">Fira Mono (Tech)</option>
                            </select>
                          </div>

                          {/* Font Size selection */}
                          <div className="flex items-center gap-1">
                            <span className="text-[8px] font-black uppercase text-gray-450 font-mono">Size:</span>
                            <select
                              value={widget.fontSize || 'base'}
                              onChange={(e) => updateWidgetProp(widget.id, 'fontSize', e.target.value)}
                              className="bg-stone-50 border border-gray-200 rounded-lg p-1 px-1.5 text-[10px] font-bold focus:outline-none focus:border-amber-500 text-stone-750"
                            >
                              <option value="sm">Small</option>
                              <option value="base">Regular</option>
                              <option value="lg">Large</option>
                              <option value="xl">X-Large</option>
                              <option value="2xl">Giga</option>
                            </select>
                          </div>
                        </div>
                      </div>
                      <RichTextEditor
                        value={widget.content || ''}
                        onChange={(val) => updateWidgetProp(widget.id, 'content', val)}
                        placeholder="Once upon a time in a volcanic hearth forge..."
                        products={shopProducts}
                      />
                    </div>

                    {/* Section Graphic / Visual Image */}
                    <div className="space-y-1.5 p-3 rounded-2xl bg-amber-50/20 dark:bg-stone-900 border border-amber-200/50 dark:border-stone-800">
                      <label className="block text-[8px] font-black uppercase text-amber-900 dark:text-amber-300 font-mono">Section Graphic / Visual (Optional)</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Paste image URL or upload below..."
                          value={widget.imageUrl || ''}
                          onChange={(e) => updateWidgetProp(widget.id, 'imageUrl', e.target.value)}
                          className="flex-1 bg-white dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                        />
                        <label className="p-2 rounded-xl border border-gray-200 dark:border-stone-800 bg-white dark:bg-stone-950 hover:bg-gray-50 dark:hover:bg-stone-900 cursor-pointer flex items-center justify-center shrink-0" title="Upload section image">
                          <Upload size={14} className="text-gray-500 dark:text-stone-400" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(ev) => {
                              const fl = ev.target.files?.[0];
                              if (fl) handleWidgetImageUpload(widget.id, fl);
                            }}
                          />
                        </label>
                      </div>
                      {widget.imageUrl && (
                        <div className="relative mt-2 rounded-xl overflow-hidden border border-stone-200 dark:border-stone-800 h-28 bg-stone-100 dark:bg-stone-900">
                          <img src={widget.imageUrl} alt="Section visual preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => updateWidgetProp(widget.id, 'imageUrl', '')}
                            className="absolute top-1.5 right-1.5 bg-black/70 hover:bg-black text-white px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer"
                            title="Remove image"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Rich Text Redirect Button Options */}
                    <div className="bg-teal-50/10 border border-teal-100/50 p-4 rounded-2xl space-y-3 mt-4">
                      <div className="flex items-center justify-between">
                        <h5 className="text-[10px] font-black uppercase text-teal-950 font-heading">Rich Text Button Options</h5>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={widget.showButton || false} 
                            onChange={(e) => updateWidgetProp(widget.id, 'showButton', e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-teal-650 peer-checked:bg-teal-600"></div>
                          <span className="ml-1.5 text-[9px] font-black uppercase text-gray-400 font-mono">Include Button</span>
                        </label>
                      </div>

                      {widget.showButton && (
                        <div className="grid grid-cols-2 gap-2 animate-fade-in">
                          <div className="space-y-1">
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono">Button Label</label>
                            <input
                              type="text"
                              value={widget.buttonText || ''}
                              onChange={(e) => updateWidgetProp(widget.id, 'buttonText', e.target.value)}
                              placeholder="e.g. Learn More"
                              className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-teal-500 text-gray-900"
                            />
                          </div>
                          <TargetLinkSelector
                            label="Redirect URL / View"
                            value={widget.buttonLink || ''}
                            onChange={(val) => updateWidgetProp(widget.id, 'buttonLink', val)}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Downloadable Asset / Map Widget Special properties */}
                {widget.type === 'download' && (
                  <div className="space-y-4 text-left">
                    <div className="bg-emerald-50/20 border border-emerald-150 p-4 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <h5 className="text-[10px] font-black uppercase text-emerald-950 font-heading">🗺️ Predetermined Download Asset</h5>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-800 text-[8px] font-black uppercase tracking-wider">
                          Downloadable Asset
                        </span>
                      </div>

                      {/* Asset Type Selector */}
                      <div>
                        <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Asset Classification</label>
                        <select
                          value={widget.assetType || 'battlemap'}
                          onChange={(e) => updateWidgetProp(widget.id, 'assetType', e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 focus:outline-none focus:border-emerald-500"
                        >
                          <option value="battlemap">🗺️ Battlemap / Tactical Grid Map</option>
                          <option value="map">📜 Regional / World Handout Map</option>
                          <option value="artwork">🎨 Character / Item Artwork</option>
                          <option value="wallpaper">🖥️ High-Res 4K Wallpaper</option>
                          <option value="handout">📄 Player Handout / Campaign Scroll</option>
                          <option value="custom">📦 Custom Graphic / Asset</option>
                        </select>
                      </div>

                      {/* Image / Map URL */}
                      <div>
                        <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Image / Map URL (Preview & Source)</label>
                        <input
                          type="text"
                          value={widget.imageUrl || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateWidgetProp(widget.id, 'imageUrl', val);
                            if (!widget.downloadUrl) {
                              updateWidgetProp(widget.id, 'downloadUrl', val);
                            }
                          }}
                          placeholder="https://... or /uploads/..."
                          className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 focus:outline-none focus:border-emerald-500 font-mono"
                        />
                      </div>

                      {/* Preset Map Quick Pickers */}
                      <div>
                        <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Quick Preset Maps</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { name: "Ancient Sanctum", url: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&auto=format&fit=crop&q=80", file: "ancient-sanctum-ruins-battlemap.png", grid: "30x30 Square", res: "4096x4096 UHD" },
                            { name: "Desert Ruins", url: "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1600&auto=format&fit=crop&q=80", file: "desert-ruins-oasis-map.png", grid: "25x25 Square", res: "3840x2160 4K" },
                            { name: "Tavern Hearth", url: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=1600&auto=format&fit=crop&q=80", file: "royal-tavern-interior-map.png", grid: "20x20 Square", res: "3000x3000 HD" },
                            { name: "Dungeon Vault", url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80", file: "crystal-dungeon-vault-map.png", grid: "32x32 Square", res: "4096x4096 UHD" }
                          ].map((preset) => (
                            <button
                              key={preset.name}
                              type="button"
                              onClick={() => {
                                updateWidgetProp(widget.id, 'imageUrl', preset.url);
                                updateWidgetProp(widget.id, 'downloadUrl', preset.url);
                                updateWidgetProp(widget.id, 'downloadFileName', preset.file);
                                updateWidgetProp(widget.id, 'gridInfo', preset.grid);
                                updateWidgetProp(widget.id, 'resolution', preset.res);
                              }}
                              className="text-[9px] font-bold text-left px-2 py-1.5 bg-white hover:bg-emerald-50 rounded-lg border border-gray-200 transition-colors truncate cursor-pointer"
                            >
                              📍 {preset.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Download Filename & Button Label */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Download Filename</label>
                          <input
                            type="text"
                            value={widget.downloadFileName || ''}
                            onChange={(e) => updateWidgetProp(widget.id, 'downloadFileName', e.target.value)}
                            placeholder="e.g. sphinx-sanctum-map.png"
                            className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 focus:outline-none focus:border-emerald-500 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Button Label</label>
                          <input
                            type="text"
                            value={widget.buttonText || ''}
                            onChange={(e) => updateWidgetProp(widget.id, 'buttonText', e.target.value)}
                            placeholder="e.g. Download Battlemap (PNG)"
                            className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      {/* Specs: Resolution & Grid */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Resolution Specs</label>
                          <input
                            type="text"
                            value={widget.resolution || ''}
                            onChange={(e) => updateWidgetProp(widget.id, 'resolution', e.target.value)}
                            placeholder="e.g. 4096 x 4096 UHD"
                            className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Grid Dimensions</label>
                          <input
                            type="text"
                            value={widget.gridInfo || ''}
                            onChange={(e) => updateWidgetProp(widget.id, 'gridInfo', e.target.value)}
                            placeholder="e.g. 30x30 Square Grid"
                            className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">License / Usage Note</label>
                        <input
                          type="text"
                          value={widget.licenseNote || ''}
                          onChange={(e) => updateWidgetProp(widget.id, 'licenseNote', e.target.value)}
                          placeholder="e.g. Free for personal & TTRPG campaign use"
                          className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gray-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Catalog (Featured Shop) Widget Special properties */}
                {widget.type === 'catalog' && (
                  <div className="space-y-4 text-left">
                    <div className="bg-purple-50/10 border border-purple-100/50 p-4 rounded-2xl space-y-3">
                      <h5 className="text-[10px] font-black uppercase text-purple-950 font-heading">Shop Curation Options</h5>
                      
                      <div className="space-y-1">
                        <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Catalog Curation Mode</label>
                        <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-xl border border-gray-200">
                          {(['all', 'curated'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => updateWidgetProp(widget.id, 'curationMode', mode)}
                              className={cn(
                                "py-1.5 text-[8.5px] font-black uppercase tracking-wider rounded-lg transition-all",
                                (widget.curationMode || 'all') === mode
                                  ? "bg-purple-600 text-white shadow-sm"
                                  : "text-gray-500 hover:text-gray-850 hover:bg-gray-50"
                              )}
                            >
                              {mode === 'all' ? 'All Products' : 'Curated Shop'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Curated Products Checkboxes */}
                    {widget.curationMode === 'curated' && (
                      <div className="space-y-2.5 animate-fadeIn">
                        <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Select Curated Products to Feature</label>
                        {curatableItems.length === 0 ? (
                          <div className="text-[10px] text-gray-400 bg-gray-50 border border-dashed rounded-xl p-4 text-center">
                            Loading products from your store catalog...
                          </div>
                        ) : (
                          <div className="border border-gray-150 rounded-2xl max-h-[220px] overflow-y-auto p-2 bg-gray-50/50 space-y-1.5 scrollbar-none">
                            {curatableItems.map((p) => {
                              const curations = Array.isArray(widget.curatedProductIds) ? widget.curatedProductIds.map(String) : [];
                              const isChecked = curations.includes(String(p.id));
                              return (
                                <label
                                  key={p.id}
                                  className="flex items-center gap-2.5 p-2 bg-white rounded-xl border border-gray-155 hover:bg-purple-50/10 cursor-pointer select-none transition-all"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {
                                      const next = isChecked
                                        ? curations.filter((id) => id !== String(p.id))
                                        : [...curations, String(p.id)];
                                      updateWidgetProp(widget.id, 'curatedProductIds', next);
                                    }}
                                    className="accent-purple-600 rounded text-purple-600 cursor-pointer"
                                  />
                                  {p.thumbnail_url && (
                                    <img src={p.thumbnail_url} className="w-6 h-6 rounded-md object-cover border border-gray-100" />
                                  )}
                                  <div className="flex flex-col min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[10px] font-black text-gray-855 truncate">{p.name}</span>
                                      {p.isCombination && (
                                        <span className="px-1.5 py-0.5 rounded text-[7px] font-black uppercase tracking-wider bg-purple-100 text-purple-800 border border-purple-200 shrink-0">
                                          Combination
                                        </span>
                                      )}
                                      {getLocalHiddenProductIds().includes(String(p.id)) && (
                                        <span 
                                          className="px-1.5 py-0.5 rounded text-[7px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 shrink-0"
                                          title="Hidden from general catalog & bundler. Adding it here will allow it to be seen exclusively on this page!"
                                        >
                                          Hidden Item (Secret Page)
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[7.5px] text-gray-400 font-mono">ID: {p.id}</span>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Blogs List Widget Special properties */}
                {widget.type === 'blogs' && (
                  <div className="space-y-4 text-left">
                    <div className="bg-amber-50/10 border border-amber-100/50 p-4 rounded-2xl space-y-3">
                      <h5 className="text-[10px] font-black uppercase text-amber-955 font-heading">Blog Curation Options</h5>
                      
                      <div className="space-y-1">
                        <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">List Curation Mode</label>
                        <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-xl border border-gray-200">
                          {(['all', 'curated'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => updateWidgetProp(widget.id, 'curationMode', mode)}
                              className={cn(
                                "py-1.5 text-[8.5px] font-black uppercase tracking-wider rounded-lg transition-all",
                                (widget.curationMode || 'all') === mode
                                  ? "bg-amber-600 text-white shadow-sm"
                                  : "text-gray-500 hover:text-gray-850 hover:bg-gray-50"
                              )}
                            >
                              {mode === 'all' ? 'All Posts' : 'Curated Blog'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Curated Blog Posts Checkboxes */}
                    {widget.curationMode === 'curated' && (
                      <div className="space-y-2.5 animate-fadeIn">
                        <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Select Curated Posts to Feature</label>
                        {blogPosts.length === 0 ? (
                          <div className="text-[10px] text-gray-400 bg-gray-50 border border-dashed rounded-xl p-4 text-center">
                            No blog posts found in archives yet. Please add some or seed them first!
                          </div>
                        ) : (
                          <div className="border border-gray-150 rounded-2xl max-h-[220px] overflow-y-auto p-2 bg-gray-50/50 space-y-1.5 scrollbar-none">
                            {blogPosts.map((post) => {
                              const curations = Array.isArray(widget.curatedPostIds) ? widget.curatedPostIds : [];
                              const isChecked = curations.includes(post.id);
                              return (
                                <label
                                  key={post.id}
                                  className="flex items-center gap-2.5 p-2 bg-white rounded-xl border border-gray-155 hover:bg-amber-50/10 cursor-pointer select-none transition-all"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {
                                      const next = isChecked
                                        ? curations.filter((id) => id !== post.id)
                                        : [...curations, post.id];
                                      updateWidgetProp(widget.id, 'curatedPostIds', next);
                                    }}
                                    className="accent-amber-600 rounded text-amber-600 cursor-pointer"
                                  />
                                  {post.coverImage && (
                                    <img src={post.coverImage} className="w-6 h-6 rounded-md object-cover border border-gray-100" />
                                  )}
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-[10px] font-black text-gray-855 truncate">{post.title}</span>
                                    <span className="text-[7.5px] text-gray-400 font-mono">ID: {post.id}</span>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Scroll Q&A (FAQ) Widget list editors */}
                {widget.type === 'faq' && (
                  <div className="space-y-4 text-left">
                    <div className="flex justify-between items-center">
                      <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Q&A list ({widget.faqs?.length || 0})</label>
                      <button
                        onClick={() => {
                          const faqs = widget.faqs || [];
                          const newFaq = {
                            question: "What is the custom print quality?",
                            answer: "We use state-of-the-art non-toxic apparel printing techniques that embed details deeply into the fabric fibers for legendary longevity."
                          };
                          updateWidgetProp(widget.id, 'faqs', [...faqs, newFaq]);
                        }}
                        className="text-[10px] font-black text-emerald-600 hover:text-emerald-805 hover:underline flex items-center gap-1 cursor-pointer bg-emerald-50 px-2 py-1 rounded-lg transition-all"
                      >
                        <Plus size={10} /> Add Q&A
                      </button>
                    </div>

                    <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto pr-1">
                      {(widget.faqs || []).map((faq, fIdx) => (
                        <div key={fIdx} className="p-3 bg-emerald-50/10 border border-emerald-100/50 rounded-xl space-y-2.5 relative">
                          <div className="flex justify-between items-center">
                            <span className="text-[9.5px] font-black text-emerald-600 font-mono">Scroll Item #{fIdx + 1}</span>
                            {(widget.faqs || []).length > 1 && (
                              <button
                                onClick={() => {
                                  const faqs = (widget.faqs || []).filter((_, idx) => idx !== fIdx);
                                  updateWidgetProp(widget.id, 'faqs', faqs);
                                }}
                                className="text-red-500 hover:text-red-750 cursor-pointer p-1 rounded hover:bg-red-50"
                              >
                                <Trash2 size={10} />
                              </button>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Quest Question</label>
                            <input
                              type="text"
                              value={faq.question || ''}
                              onChange={(e) => {
                                const faqs = [...widget.faqs!];
                                faqs[fIdx].question = e.target.value;
                                updateWidgetProp(widget.id, 'faqs', faqs);
                              }}
                              className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs font-bold"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Answers / Clarification</label>
                            <textarea
                              value={faq.answer || ''}
                              onChange={(e) => {
                                const faqs = [...widget.faqs!];
                                faqs[fIdx].answer = e.target.value;
                                updateWidgetProp(widget.id, 'faqs', faqs);
                              }}
                              className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs min-h-[50px] resize-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Squire Stats Widget Counter editors */}
                {widget.type === 'stats' && (
                  <div className="space-y-4 text-left">
                    <div className="flex justify-between items-center">
                      <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Stats Counters ({widget.stats?.length || 0})</label>
                      <button
                        onClick={() => {
                          const stats = widget.stats || [];
                          const newStat = {
                            value: "100%",
                            label: "Campaign Durable",
                            icon: "⚔️"
                          };
                          updateWidgetProp(widget.id, 'stats', [...stats, newStat]);
                        }}
                        className="text-[10px] font-black text-amber-600 hover:text-amber-805 hover:underline flex items-center gap-1 cursor-pointer bg-amber-50 px-2 py-1 rounded-lg transition-all"
                      >
                        <Plus size={10} /> Add Stat
                      </button>
                    </div>

                    <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto pr-1">
                      {(widget.stats || []).map((st, sIdx) => (
                        <div key={sIdx} className="p-3 bg-amber-50/10 border border-amber-100/50 rounded-xl space-y-2.5 relative">
                          <div className="flex justify-between items-center">
                            <span className="text-[9.5px] font-black text-amber-600 font-mono font-bold">Stat Block #{sIdx + 1}</span>
                            {(widget.stats || []).length > 1 && (
                              <button
                                onClick={() => {
                                  const stats = (widget.stats || []).filter((_, idx) => idx !== sIdx);
                                  updateWidgetProp(widget.id, 'stats', stats);
                                }}
                                className="text-red-500 hover:text-red-750 cursor-pointer p-1 rounded hover:bg-red-50"
                              >
                                <Trash2 size={10} />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div className="space-y-1 col-span-1">
                              <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Icon</label>
                              <input
                                type="text"
                                value={st.icon || ''}
                                onChange={(e) => {
                                  const stats = [...widget.stats!];
                                  stats[sIdx].icon = e.target.value;
                                  updateWidgetProp(widget.id, 'stats', stats);
                                }}
                                className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs text-center"
                              />
                            </div>

                            <div className="space-y-1 col-span-2">
                              <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Stat Value</label>
                              <input
                                type="text"
                                value={st.value || ''}
                                onChange={(e) => {
                                  const stats = [...widget.stats!];
                                  stats[sIdx].value = e.target.value;
                                  updateWidgetProp(widget.id, 'stats', stats);
                                }}
                                className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs font-bold"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Label Description</label>
                            <input
                              type="text"
                              value={st.label || ''}
                              onChange={(e) => {
                                const stats = [...widget.stats!];
                                stats[sIdx].label = e.target.value;
                                updateWidgetProp(widget.id, 'stats', stats);
                              }}
                              className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs font-semibold"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mythic Loot Showcase Widget Special editors */}
                {widget.type === 'showcase' && (
                  <div className="space-y-4 text-left">
                    <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl space-y-2">
                      <label className="block text-[9.5px] font-black uppercase text-gray-400 font-mono">Showcase Mode</label>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { mode: 'synced_product', label: 'Single Product', icon: ShoppingBag },
                          { mode: 'collection', label: 'Collection Grid', icon: Layout },
                          { mode: 'relic', label: 'Custom Relic', icon: Shield }
                        ].map(opt => (
                          <button
                            key={opt.mode}
                            onClick={() => updateWidgetProp(widget.id, 'showcaseMode', opt.mode)}
                            className={cn(
                              "p-2 rounded-xl border flex flex-col items-center gap-1 text-[8.5px] font-bold transition-all cursor-pointer",
                              (widget.showcaseMode || 'synced_product') === opt.mode
                                ? "bg-cyan-50 border-cyan-300 text-cyan-900"
                                : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                            )}
                          >
                            <opt.icon size={12} />
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Single Product Showcase Editor */}
                    {(widget.showcaseMode === 'synced_product' || !widget.showcaseMode) && (
                      <div className="space-y-4">
                        <div className="bg-cyan-50/10 border border-cyan-100/50 p-4 rounded-2xl space-y-3">
                          <h5 className="text-[10px] font-black uppercase text-cyan-950 font-heading">Link Store Product</h5>
                          <div>
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Choose Synced Product</label>
                            {shopProducts.length === 0 ? (
                              <p className="text-xs text-amber-600 font-medium animate-pulse">Loading synced products from store catalog...</p>
                            ) : (
                              <select
                                value={widget.productId || ''}
                                onChange={(e) => {
                                  const prodId = parseInt(e.target.value) || undefined;
                                  updateWidgetProp(widget.id, 'productId', prodId);
                                  // Auto-fill defaults from selected product
                                  const selectedProd = shopProducts.find(p => p.id === prodId);
                                  if (selectedProd) {
                                    updateWidgetProp(widget.id, 'title', selectedProd.name);
                                    updateWidgetProp(widget.id, 'imageUrl', selectedProd.thumbnail_url);
                                  }
                                }}
                                className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-bold focus:outline-none focus:border-cyan-500"
                              >
                                <option value="">-- Select Product --</option>
                                {shopProducts.map(prod => {
                                  const isHidden = getLocalHiddenProductIds().includes(String(prod.id));
                                  return (
                                    <option key={prod.id} value={prod.id}>
                                      {prod.name}{isHidden ? ' [Hidden Item - Secret Only]' : ''}
                                    </option>
                                  );
                                })}
                              </select>
                            )}
                          </div>
                        </div>

                        {/* Custom visual customizations for Single Product */}
                        <div className="bg-slate-50/50 border border-slate-200 p-4 rounded-2xl space-y-3">
                          <h5 className="text-[10px] font-black uppercase text-gray-600 font-heading">Showcase Settings</h5>
                          
                          <div>
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Custom Badge (e.g. "Guild Exclusive")</label>
                            <input
                              type="text"
                              value={widget.customBadge || ''}
                              placeholder="e.g. Guild Exclusive"
                              onChange={(e) => updateWidgetProp(widget.id, 'customBadge', e.target.value)}
                              className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-semibold"
                            />
                          </div>

                          <div>
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Discount Code / Promo text</label>
                            <input
                              type="text"
                              value={widget.discountCode || ''}
                              placeholder="e.g. HERO15 (15% OFF)"
                              onChange={(e) => updateWidgetProp(widget.id, 'discountCode', e.target.value)}
                              className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-semibold"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={widget.showBuyButton !== false}
                                onChange={(e) => updateWidgetProp(widget.id, 'showBuyButton', e.target.checked)}
                                className="rounded text-cyan-600 focus:ring-cyan-500"
                              />
                              Buy Now Button
                            </label>
                            <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={widget.showVariants !== false}
                                onChange={(e) => updateWidgetProp(widget.id, 'showVariants', e.target.checked)}
                                className="rounded text-cyan-600 focus:ring-cyan-500"
                              />
                              Show Variants
                            </label>
                          </div>

                          {(widget.showBuyButton !== false) && (
                            <div>
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Buy Button Label</label>
                              <input
                                type="text"
                                value={widget.buyButtonText || 'Buy Now'}
                                onChange={(e) => updateWidgetProp(widget.id, 'buyButtonText', e.target.value)}
                                className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-semibold"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Collection Showcase Editor */}
                    {widget.showcaseMode === 'collection' && (
                      <div className="space-y-4">
                        <div className="bg-cyan-50/10 border border-cyan-100/50 p-4 rounded-2xl space-y-3">
                          <h5 className="text-[10px] font-black uppercase text-cyan-950 font-heading">Link Store Collection</h5>
                          <div>
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Choose Collection</label>
                            <select
                              value={widget.collectionId || 'All'}
                              onChange={(e) => {
                                updateWidgetProp(widget.id, 'collectionId', e.target.value);
                                updateWidgetProp(widget.id, 'title', `Epic Collection: ${e.target.value}`);
                              }}
                              className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-bold focus:outline-none focus:border-cyan-500"
                            >
                              <option value="All">All Synced Catalog</option>
                              <option value="Guild Masters">Guild Masters (Adults)</option>
                              <option value="Apprentices">Apprentices (Youth & Kids)</option>
                              <option value="Initiates">Initiates (Toddlers)</option>
                              <option value="Newborn Halflings">Newborn Halflings (Babies)</option>
                              <option value="Loot & Artifacts">Loot & Artifacts (Bags, Mugs, Caps)</option>
                            </select>
                          </div>
                        </div>

                        {/* Collection Visual Customizations */}
                        <div className="bg-slate-50/50 border border-slate-200 p-4 rounded-2xl space-y-3">
                          <h5 className="text-[10px] font-black uppercase text-gray-600 font-heading">Collection Display Settings</h5>
                          
                          <div>
                            <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Discount Code / Promo text</label>
                            <input
                              type="text"
                              value={widget.discountCode || ''}
                              placeholder="e.g. FORGE10 (10% OFF)"
                              onChange={(e) => updateWidgetProp(widget.id, 'discountCode', e.target.value)}
                              className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-semibold"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={widget.showBuyButton !== false}
                                onChange={(e) => updateWidgetProp(widget.id, 'showBuyButton', e.target.checked)}
                                className="rounded text-cyan-600 focus:ring-cyan-500"
                              />
                              Buy Now Button
                            </label>
                            <label className="flex items-center gap-1.5 text-xs font-bold text-gray-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={widget.showVariants !== false}
                                onChange={(e) => updateWidgetProp(widget.id, 'showVariants', e.target.checked)}
                                className="rounded text-cyan-600 focus:ring-cyan-500"
                              />
                              Show Variants
                            </label>
                          </div>

                          {(widget.showBuyButton !== false) && (
                            <div>
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Buy Button Label</label>
                              <input
                                type="text"
                                value={widget.buyButtonText || 'Buy Now'}
                                onChange={(e) => updateWidgetProp(widget.id, 'buyButtonText', e.target.value)}
                                className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-semibold"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Custom Relic / Legacy Mode Editor */}
                    {widget.showcaseMode === 'relic' && (
                      <div className="space-y-4 animate-fadeIn">
                        <div className="bg-cyan-50/10 border border-cyan-100/50 p-4 rounded-2xl space-y-3">
                          <h5 className="text-[10px] font-black uppercase text-cyan-950 font-heading">Mythic Relic Specifications</h5>
                          
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Item Level</label>
                              <input
                                type="number"
                                value={widget.itemLevel || 85}
                                onChange={(e) => updateWidgetProp(widget.id, 'itemLevel', parseInt(e.target.value) || 1)}
                                className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-bold"
                              />
                            </div>

                            <div>
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Durability</label>
                              <input
                                type="text"
                                value={widget.durability || '150/150'}
                                onChange={(e) => updateWidgetProp(widget.id, 'durability', e.target.value)}
                                className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-bold"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5">
                            <div>
                              <label className="block text-[8px] font-black uppercase text-gray-400 font-mono mb-1">Loot Rarity Tier</label>
                              <select
                                value={widget.rarity || 'Legendary'}
                                onChange={(e) => updateWidgetProp(widget.id, 'rarity', e.target.value)}
                                className="w-full bg-white border border-gray-250 rounded-lg p-1.5 text-xs font-bold focus:outline-none focus:border-cyan-500"
                              >
                                <option value="Common">Common (Gray)</option>
                                <option value="Uncommon">Uncommon (Green)</option>
                                <option value="Rare">Rare (Blue)</option>
                                <option value="Epic">Epic (Purple)</option>
                                <option value="Legendary">Legendary (Orange)</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        {/* Attributes Array Editor */}
                        <div className="space-y-3">
                          <div className="flex justify-between items-center">
                            <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Magic Attributes list ({widget.attributes?.length || 0})</label>
                            <button
                              onClick={() => {
                                const attributes = widget.attributes || [];
                                updateWidgetProp(widget.id, 'attributes', [...attributes, "+10 Mana Regeneration"]);
                              }}
                              className="text-[10px] font-black text-cyan-600 hover:text-cyan-805 hover:underline flex items-center gap-1 cursor-pointer bg-cyan-50 px-2 py-1 rounded-lg transition-all"
                            >
                              <Plus size={10} /> Add Attribute
                            </button>
                          </div>

                          <div className="flex flex-col gap-2 max-h-[180px] overflow-y-auto pr-1">
                            {(widget.attributes || []).map((attr, aIdx) => (
                              <div key={aIdx} className="flex gap-2 items-center bg-gray-50 border border-gray-200 p-1.5 rounded-xl">
                                <input
                                  type="text"
                                  value={attr || ''}
                                  onChange={(e) => {
                                    const attributes = [...widget.attributes!];
                                    attributes[aIdx] = e.target.value;
                                    updateWidgetProp(widget.id, 'attributes', attributes);
                                  }}
                                  className="flex-1 bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs font-mono font-bold"
                                />
                                <button
                                  onClick={() => {
                                    const attributes = (widget.attributes || []).filter((_, idx) => idx !== aIdx);
                                    updateWidgetProp(widget.id, 'attributes', attributes);
                                  }}
                                  className="text-red-500 hover:text-red-750 cursor-pointer p-1"
                                >
                                  <Trash2 size={10} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Showcase Image Upload */}
                        <div className="space-y-2">
                          <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Relic Graphic Image</label>
                          <input
                            type="text"
                            placeholder="https://images.unsplash.com/..."
                            value={widget.imageUrl || ''}
                            onChange={(e) => updateWidgetProp(widget.id, 'imageUrl', e.target.value)}
                            className="w-full bg-gray-50 border border-gray-250 rounded-xl px-3 py-2 text-xs font-mono font-semibold"
                          />
                          <div className="p-4 border-2 border-dashed border-gray-250 rounded-xl text-center relative bg-gray-50/30">
                            <span className="text-[10px] text-gray-400 block font-bold">Drag & Drop Image here to upload</span>
                            <input 
                              type="file" 
                              accept="image/*"
                              onChange={(ev) => {
                                const fl = ev.target.files?.[0];
                                if (fl) handleWidgetImageUpload(widget.id, fl);
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer" 
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Chronicles Saga Timeline Event editors */}
                {widget.type === 'timeline' && (
                  <div className="space-y-4 text-left">
                    <div className="flex justify-between items-center">
                      <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Saga Chronology Events ({widget.events?.length || 0})</label>
                      <button
                        onClick={() => {
                          const events = widget.events || [];
                          const newEvent = {
                            year: "New Sun Cycle",
                            title: "Enchanted Armory Milestone",
                            desc: "Uncovered the secret recipe for Smelt-Forge runic plates."
                          };
                          updateWidgetProp(widget.id, 'events', [...events, newEvent]);
                        }}
                        className="text-[10px] font-black text-violet-600 hover:text-violet-805 hover:underline flex items-center gap-1 cursor-pointer bg-violet-50 px-2 py-1 rounded-lg transition-all"
                      >
                        <Plus size={10} /> Add Event
                      </button>
                    </div>

                    <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto pr-1">
                      {(widget.events || []).map((ev, eIdx) => (
                        <div key={eIdx} className="p-3 bg-violet-50/10 border border-violet-100/50 rounded-xl space-y-2.5 relative">
                          <div className="flex justify-between items-center">
                            <span className="text-[9.5px] font-black text-violet-600 font-mono">Milestone #{eIdx + 1}</span>
                            {(widget.events || []).length > 1 && (
                              <button
                                onClick={() => {
                                  const events = (widget.events || []).filter((_, idx) => idx !== eIdx);
                                  updateWidgetProp(widget.id, 'events', events);
                                }}
                                className="text-red-500 hover:text-red-750 cursor-pointer p-1 rounded hover:bg-red-50"
                              >
                                <Trash2 size={10} />
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div className="space-y-1 col-span-1">
                              <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Year / Era</label>
                              <input
                                type="text"
                                value={ev.year || ''}
                                onChange={(e) => {
                                  const events = [...widget.events!];
                                  events[eIdx].year = e.target.value;
                                  updateWidgetProp(widget.id, 'events', events);
                                }}
                                className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs font-mono text-center font-bold"
                              />
                            </div>

                            <div className="space-y-1 col-span-2">
                              <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Milestone Title</label>
                              <input
                                type="text"
                                value={ev.title || ''}
                                onChange={(e) => {
                                  const events = [...widget.events!];
                                  events[eIdx].title = e.target.value;
                                  updateWidgetProp(widget.id, 'events', events);
                                }}
                                className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs font-bold"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="block text-[7.5px] font-black uppercase text-gray-400 font-mono">Event Narrative Description</label>
                            <textarea
                              value={ev.desc || ''}
                              onChange={(e) => {
                                const events = [...widget.events!];
                                events[eIdx].desc = e.target.value;
                                updateWidgetProp(widget.id, 'events', events);
                              }}
                              className="w-full bg-white border border-gray-250 rounded-lg px-2 py-1 text-xs min-h-[50px] resize-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Form Creator Widget Inspector */}
                {widget.type === 'form' && (
                  <div className="space-y-4 text-left">
                    {/* Preset Template Selector */}
                    <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-2xl space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-amber-950 dark:text-amber-200 font-mono flex items-center gap-1.5">
                          <FileText size={13} className="text-amber-600" />
                          <span>Load Form Preset</span>
                        </span>
                        <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold">
                          7 Templates
                        </span>
                      </div>
                      <select
                        value={widget.formPreset || 'contact_support'}
                        onChange={(e) => {
                          const presetKey = e.target.value;
                          const preset = FORM_PRESETS[presetKey];
                          if (preset) {
                            updateWidgetProp(widget.id, 'formPreset', presetKey);
                            updateWidgetProp(widget.id, 'title', preset.title);
                            updateWidgetProp(widget.id, 'subtitle', preset.subtitle);
                            updateWidgetProp(widget.id, 'submitButtonText', preset.submitButtonText);
                            updateWidgetProp(widget.id, 'successMessage', preset.successMessage);
                            updateWidgetProp(widget.id, 'formSteps', preset.formSteps);
                            updateWidgetProp(widget.id, 'formFields', preset.formFields);
                          }
                        }}
                        className="w-full bg-white dark:bg-stone-900 border border-amber-300 dark:border-stone-700 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        <option value="contact_support">📬 Guild Support & Contact</option>
                        <option value="custom_order">⚔️ Custom Armor & Gear Commission</option>
                        <option value="artisan_wholesale">🏬 Artisan Wholesale & Merchant Pitch</option>
                        <option value="guild_feedback">🌟 Guild Feedback & Experience Survey</option>
                        <option value="event_rsvp">📜 Guild Quest & Event RSVP</option>
                        <option value="return_claim">🛡️ Product Return or Replacement Claim</option>
                        <option value="contest_entry">🎨 Character & Art Contest Entry</option>
                      </select>
                    </div>

                    {/* Submit Button & Confirmation Customization */}
                    <div className="bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 p-3 rounded-2xl space-y-2.5">
                      <div>
                        <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-1">Submit Button Copy</label>
                        <input
                          type="text"
                          value={widget.submitButtonText || 'Send Message Scroll'}
                          onChange={(e) => updateWidgetProp(widget.id, 'submitButtonText', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-stone-900 dark:text-stone-100 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-1">Success Toast Message</label>
                        <textarea
                          rows={2}
                          value={widget.successMessage || ''}
                          onChange={(e) => updateWidgetProp(widget.id, 'successMessage', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100 focus:outline-none resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-1">Target Notification Email</label>
                        <input
                          type="email"
                          value={widget.notificationEmail || ''}
                          placeholder="e.g. sithknight2@gmail.com or support@fantasyforge.pro"
                          onChange={(e) => updateWidgetProp(widget.id, 'notificationEmail', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none"
                        />
                        <span className="text-[9px] text-stone-400 dark:text-stone-500 block mt-0.5">
                          Specify target email where submissions for this specific form are directed.
                        </span>
                      </div>
                      <div>
                        <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-1">Notification Webhook URL (Discord / Zapier / Make)</label>
                        <input
                          type="text"
                          value={widget.webhookUrl || ''}
                          placeholder="e.g. https://discord.com/api/webhooks/..."
                          onChange={(e) => updateWidgetProp(widget.id, 'webhookUrl', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl px-2.5 py-1.5 text-xs font-mono text-stone-900 dark:text-stone-100 focus:outline-none"
                        />
                        <span className="text-[9px] text-amber-600 dark:text-amber-400 block mt-0.5 font-sans font-medium">
                          Supports Discord webhooks directly (auto-formats as rich embeds with customer details)!
                        </span>
                      </div>
                    </div>

                    {/* Assigned Email Template Auto-Responder */}
                    <div className="bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/25 p-3 rounded-2xl space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-black uppercase text-amber-950 dark:text-amber-200 font-mono flex items-center gap-1.5">
                          <Mail size={12} className="text-amber-600" />
                          <span>Assigned Auto-Responder Email</span>
                        </label>
                        {widget.assignedEmailTemplateId && (
                          <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold">
                            Active
                          </span>
                        )}
                      </div>
                      <select
                        value={widget.assignedEmailTemplateId || ''}
                        onChange={(e) => updateWidgetProp(widget.id, 'assignedEmailTemplateId', e.target.value || undefined)}
                        className="w-full bg-white dark:bg-stone-900 border border-amber-300 dark:border-stone-700 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                      >
                        <option value="">None (Do not dispatch auto-responder)</option>
                        {availableEmailTemplates.map(tpl => (
                          <option key={tpl.id} value={tpl.id}>
                            [{tpl.type.replace('_', ' ').toUpperCase()}] {tpl.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[9px] text-stone-600 dark:text-stone-300 leading-normal">
                        When visitors submit this form, they will automatically receive this customized confirmation email with a summary transcript of their responses.
                      </p>
                    </div>

                    {/* Opt-In One-Time Generated Signup Discount Code */}
                    <div className="bg-indigo-500/10 border border-indigo-500/30 dark:border-indigo-500/25 p-3 rounded-2xl space-y-2.5">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-[10px] font-black uppercase text-indigo-950 dark:text-indigo-200 font-mono flex items-center gap-1.5">
                          <Gift size={12} className="text-indigo-500" />
                          <span>Issue One-Time Signup Discount Code</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(widget.issueOneTimeCode)}
                          onChange={(e) => {
                            updateWidgetProp(widget.id, 'issueOneTimeCode', e.target.checked);
                            if (e.target.checked && !widget.oneTimeCampaignId && availableOneTimeCampaigns[0]) {
                              updateWidgetProp(widget.id, 'oneTimeCampaignId', availableOneTimeCampaigns[0].id);
                            }
                          }}
                          className="rounded border-indigo-400 text-indigo-600 focus:ring-indigo-500"
                        />
                      </label>
                      <p className="text-[9px] text-stone-600 dark:text-stone-300 leading-normal">
                        Only when enabled: generates a unique, single-use discount code upon form signup, emails the bound template, and prevents the same email from claiming multiple codes for this promotion.
                      </p>
                      {widget.issueOneTimeCode && (
                        <div>
                          <label className="block text-[9px] font-black uppercase text-indigo-800 dark:text-indigo-300 font-mono mb-1">
                            Select One-Time Promotion Campaign
                          </label>
                          <select
                            value={widget.oneTimeCampaignId || availableOneTimeCampaigns[0]?.id || ''}
                            onChange={(e) => updateWidgetProp(widget.id, 'oneTimeCampaignId', e.target.value)}
                            className="w-full bg-white dark:bg-stone-900 border border-indigo-300 dark:border-stone-700 rounded-xl px-2.5 py-2 text-xs font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                          >
                            {availableOneTimeCampaigns.map(camp => (
                              <option key={camp.id} value={camp.id}>
                                {camp.name} ({camp.codePrefix}-XXXXXX · {camp.discountType === 'percent' ? `${camp.discountValue}%` : `$${camp.discountValue}`} OFF)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Multi-step Section Stepper Manager */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="block text-[9px] font-black uppercase text-stone-400 font-mono">Wizard Steps ({widget.formSteps?.length || 0})</label>
                        <button
                          type="button"
                          onClick={() => {
                            const steps = widget.formSteps ? [...widget.formSteps] : ['Step 1'];
                            updateWidgetProp(widget.id, 'formSteps', [...steps, `Step ${steps.length + 1}`]);
                          }}
                          className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          <Plus size={10} /> Add Step
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {(widget.formSteps || ['Contact Info', 'Message Details']).map((stepName, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-2 bg-stone-50 dark:bg-stone-850 p-2 rounded-xl border border-stone-200 dark:border-stone-800">
                            <span className="text-[9px] font-mono font-bold text-amber-600 shrink-0">#{sIdx + 1}</span>
                            <input
                              type="text"
                              value={stepName}
                              onChange={(e) => {
                                const steps = [...(widget.formSteps || [])];
                                steps[sIdx] = e.target.value;
                                updateWidgetProp(widget.id, 'formSteps', steps);
                              }}
                              className="flex-1 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none"
                            />
                            {(widget.formSteps || []).length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const steps = (widget.formSteps || []).filter((_, idx) => idx !== sIdx);
                                  updateWidgetProp(widget.id, 'formSteps', steps);
                                }}
                                className="text-rose-500 hover:text-rose-700 p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title="Delete Step"
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Visual Form Field Builder */}
                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center">
                        <label className="block text-[9px] font-black uppercase text-stone-400 font-mono">Form Fields ({widget.formFields?.length || 0})</label>
                        <button
                          type="button"
                          onClick={() => {
                            const fields = widget.formFields ? [...widget.formFields] : [];
                            const newField: FormFieldConfig = {
                              id: `f_${Date.now().toString(36)}`,
                              label: 'New Field',
                              type: 'text',
                              placeholder: 'Enter response...',
                              required: false,
                              stepIndex: 0
                            };
                            updateWidgetProp(widget.id, 'formFields', [...fields, newField]);
                          }}
                          className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-1 rounded-lg cursor-pointer flex items-center gap-1 shadow-2xs"
                        >
                          <Plus size={11} /> + Add Field
                        </button>
                      </div>

                      <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                        {(widget.formFields || []).map((field, fIdx) => (
                          <div key={field.id || fIdx} className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-3 space-y-2 shadow-2xs">
                            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[9px] font-mono font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                                  #{fIdx + 1}
                                </span>
                                <span className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                                  {field.label || 'Untitled Field'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {fIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const fields = [...(widget.formFields || [])];
                                      const temp = fields[fIdx - 1];
                                      fields[fIdx - 1] = fields[fIdx];
                                      fields[fIdx] = temp;
                                      updateWidgetProp(widget.id, 'formFields', fields);
                                    }}
                                    className="p-1 hover:bg-stone-100 dark:hover:bg-stone-800 rounded text-stone-500 cursor-pointer"
                                    title="Move Up"
                                  >
                                    <MoveUp size={11} />
                                  </button>
                                )}
                                {fIdx < (widget.formFields || []).length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const fields = [...(widget.formFields || [])];
                                      const temp = fields[fIdx + 1];
                                      fields[fIdx + 1] = fields[fIdx];
                                      fields[fIdx] = temp;
                                      updateWidgetProp(widget.id, 'formFields', fields);
                                    }}
                                    className="p-1 hover:bg-stone-100 dark:hover:bg-stone-800 rounded text-stone-500 cursor-pointer"
                                    title="Move Down"
                                  >
                                    <MoveDown size={11} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const fields = (widget.formFields || []).filter((_, idx) => idx !== fIdx);
                                    updateWidgetProp(widget.id, 'formFields', fields);
                                  }}
                                  className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                                  title="Delete Field"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-0.5">Field Label</label>
                                <input
                                  type="text"
                                  value={field.label}
                                  onChange={(e) => {
                                    const fields = [...(widget.formFields || [])];
                                    fields[fIdx].label = e.target.value;
                                    updateWidgetProp(widget.id, 'formFields', fields);
                                  }}
                                  className="w-full bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-0.5">Field Type</label>
                                <select
                                  value={field.type}
                                  onChange={(e) => {
                                    const fields = [...(widget.formFields || [])];
                                    fields[fIdx].type = e.target.value as any;
                                    updateWidgetProp(widget.id, 'formFields', fields);
                                  }}
                                  className="w-full bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none"
                                >
                                  <option value="text">Text Input</option>
                                  <option value="email">Email</option>
                                  <option value="phone">Phone</option>
                                  <option value="textarea">Text Area</option>
                                  <option value="select">Dropdown Select</option>
                                  <option value="checkbox">Checkboxes</option>
                                  <option value="radio">Radio Buttons</option>
                                  <option value="file">File Upload</option>
                                  <option value="date">Date Picker</option>
                                  <option value="rating">Star Rating (1-5)</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-0.5">Assigned Wizard Step</label>
                                <select
                                  value={field.stepIndex || 0}
                                  onChange={(e) => {
                                    const fields = [...(widget.formFields || [])];
                                    fields[fIdx].stepIndex = parseInt(e.target.value);
                                    updateWidgetProp(widget.id, 'formFields', fields);
                                  }}
                                  className="w-full bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none"
                                >
                                  {(widget.formSteps || ['Step 1']).map((st, idx) => (
                                    <option key={idx} value={idx}>Step #{idx + 1}: {st}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="flex items-end pb-1">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={field.required !== false}
                                    onChange={(e) => {
                                      const fields = [...(widget.formFields || [])];
                                      fields[fIdx].required = e.target.checked;
                                      updateWidgetProp(widget.id, 'formFields', fields);
                                    }}
                                    className="rounded text-amber-600 focus:ring-amber-500"
                                  />
                                  Required Field
                                </label>
                              </div>
                            </div>

                            {['select', 'checkbox', 'radio'].includes(field.type) && (
                              <div>
                                <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-0.5">Dropdown / Choice Options (Comma Separated)</label>
                                <input
                                  type="text"
                                  value={(field.options || []).join(', ')}
                                  placeholder="Option 1, Option 2, Option 3"
                                  onChange={(e) => {
                                    const opts = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
                                    const fields = [...(widget.formFields || [])];
                                    fields[fIdx].options = opts;
                                    updateWidgetProp(widget.id, 'formFields', fields);
                                  }}
                                  className="w-full bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-mono focus:outline-none"
                                />
                              </div>
                            )}

                            <div>
                              <label className="block text-[8px] font-black uppercase text-stone-400 font-mono mb-0.5">Placeholder / Subtext Note</label>
                              <input
                                type="text"
                                value={field.placeholder || field.helpText || ''}
                                placeholder="Helpful hint or placeholder..."
                                onChange={(e) => {
                                  const fields = [...(widget.formFields || [])];
                                  fields[fIdx].placeholder = e.target.value;
                                  fields[fIdx].helpText = e.target.value;
                                  updateWidgetProp(widget.id, 'formFields', fields);
                                }}
                                className="w-full bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Content text fallback for generic widgets with content */}
                {widget.content !== undefined && widget.type !== 'text' && (
                  <div className="text-left">
                    <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider mb-1.5 font-mono">Rich Text Content Block</label>
                    <textarea
                      value={widget.content}
                      onChange={(e) => updateWidgetProp(widget.id, 'content', e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-gray-900 min-h-[140px] focus:outline-none focus:border-brand-soft focus:bg-white"
                    />
                  </div>
                )}

                {/* Newsletter Widget Dedicated Inspector */}
                {widget.type === 'newsletter' && (
                  <div className="flex flex-col gap-4 text-left bg-stone-50/80 dark:bg-stone-850/60 p-4 rounded-2xl border border-stone-200 dark:border-stone-800">
                    <div className="flex items-center justify-between pb-2 border-b border-stone-200 dark:border-stone-800">
                      <div className="flex items-center gap-1.5">
                        <Mail size={14} className="text-amber-500" />
                        <h4 className="text-xs font-black uppercase tracking-wider font-heading text-stone-900 dark:text-stone-100">
                          Newsletter Widget Settings
                        </h4>
                      </div>
                      <span className="text-[9px] font-mono text-amber-600 dark:text-amber-400 font-bold bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-900/50">
                        Lead Capture
                      </span>
                    </div>

                    {/* Optional Tag Badge */}
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                        Optional Tag Badge (Leave blank for no badge)
                      </label>
                      <input
                        type="text"
                        value={widget.rewardBadgeText || ''}
                        placeholder="Leave empty for no tag badge"
                        onChange={(e) => updateWidgetProp(widget.id, 'rewardBadgeText', e.target.value)}
                        className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-gray-950 dark:text-stone-100 focus:outline-none focus:border-brand-soft"
                      />
                      <p className="text-[8px] text-stone-400 mt-0.5">By default, no tag badge is shown. Enter text here only if you want a custom tag pill.</p>
                    </div>

                    {/* Email Input Placeholder */}
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                        Email Box Placeholder Text
                      </label>
                      <input
                        type="text"
                        value={widget.emailPlaceholder ?? ''}
                        placeholder="Your Email"
                        onChange={(e) => updateWidgetProp(widget.id, 'emailPlaceholder', e.target.value)}
                        className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-gray-950 dark:text-stone-100 focus:outline-none focus:border-brand-soft"
                      />
                      <p className="text-[8px] text-stone-400 mt-0.5">Default is "Your Email". Customize to any text you prefer.</p>
                    </div>

                    {/* Primary & Secondary Buttons */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                          Primary Button Text
                        </label>
                        <input
                          type="text"
                          value={widget.buttonText || ''}
                          placeholder={widget.showDollarDiscount ? "Claim $5.00 Off & Subscribe" : "Subscribe"}
                          onChange={(e) => updateWidgetProp(widget.id, 'buttonText', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-gray-950 dark:text-stone-100 focus:outline-none focus:border-brand-soft"
                        />
                      </div>

                      <div>
                        <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                          Secondary Button Text (Optional)
                        </label>
                        <input
                          type="text"
                          value={widget.secondaryButtonText || ''}
                          placeholder="e.g. Browse Catalog"
                          onChange={(e) => updateWidgetProp(widget.id, 'secondaryButtonText', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-gray-950 dark:text-stone-100 focus:outline-none focus:border-brand-soft"
                        />
                      </div>
                    </div>

                    {widget.secondaryButtonText && (
                      <div>
                        <TargetLinkSelector
                          label="Secondary Button Destination"
                          value={widget.secondaryButtonLink || 'catalog'}
                          onChange={(val) => updateWidgetProp(widget.id, 'secondaryButtonLink', val)}
                        />
                      </div>
                    )}

                    {/* Bullet Points Manager */}
                    <div className="border border-stone-200 dark:border-stone-750 bg-white dark:bg-stone-900/90 rounded-2xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h5 className="text-[10px] font-black uppercase tracking-wider text-stone-900 dark:text-stone-100 font-heading">
                            Feature Bullet Points
                          </h5>
                          <p className="text-[8px] text-stone-400">Add benefits, features, or perks with accompanying text</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const currentBullets = widget.bulletPoints || [];
                            const newBullet = {
                              id: `bullet-${Date.now()}`,
                              title: "VIP Benefit:",
                              text: "Instant early access to limited armor drops"
                            };
                            updateWidgetProp(widget.id, 'bulletPoints', [...currentBullets, newBullet]);
                          }}
                          className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[9px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus size={11} />
                          <span>Add Bullet</span>
                        </button>
                      </div>

                      {(!widget.bulletPoints || widget.bulletPoints.length === 0) ? (
                        <div className="text-center py-4 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl text-stone-400 text-xs">
                          No bullet points added yet. Click "+ Add Bullet" to list perks or benefits!
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {widget.bulletPoints.map((bullet, bIdx) => (
                            <div key={bullet.id || bIdx} className="p-2.5 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200 dark:border-stone-700 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] font-mono font-bold text-amber-600 dark:text-amber-400">
                                  Bullet #{bIdx + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = (widget.bulletPoints || []).filter((_, i) => i !== bIdx);
                                    updateWidgetProp(widget.id, 'bulletPoints', next);
                                  }}
                                  className="p-1 text-rose-500 hover:text-rose-700 dark:hover:text-rose-400 cursor-pointer"
                                  title="Remove bullet"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={bullet.title || ''}
                                  onChange={(e) => {
                                    const next = [...(widget.bulletPoints || [])];
                                    next[bIdx] = { ...next[bIdx], title: e.target.value };
                                    updateWidgetProp(widget.id, 'bulletPoints', next);
                                  }}
                                  placeholder="Bold Prefix (e.g. VIP Access:)"
                                  className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-stone-900 dark:text-stone-100"
                                />
                                <input
                                  type="text"
                                  value={bullet.text}
                                  onChange={(e) => {
                                    const next = [...(widget.bulletPoints || [])];
                                    next[bIdx] = { ...next[bIdx], text: e.target.value };
                                    updateWidgetProp(widget.id, 'bulletPoints', next);
                                  }}
                                  placeholder="Accompanying text description..."
                                  className="sm:col-span-2 w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-stone-800 dark:text-stone-200"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Dollar Discount & Loyalty Embers Explainer Settings */}
                    <div className="border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 rounded-2xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={widget.showDollarDiscount ?? true}
                            onChange={(e) => updateWidgetProp(widget.id, 'showDollarDiscount', e.target.checked)}
                            className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                          />
                          <span>Show Dollar Discounts (Instead of Embers)</span>
                        </label>
                        <span className="text-[8px] font-mono text-amber-600 dark:text-amber-400 font-bold uppercase bg-amber-100 dark:bg-amber-900/40 px-1.5 py-0.5 rounded">
                          Launch Default
                        </span>
                      </div>

                      {(widget.showDollarDiscount ?? true) && (
                        <div>
                          <label className="block text-[8.5px] font-black uppercase text-stone-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                            Dollar Discount Display Label
                          </label>
                          <input
                            type="text"
                            value={widget.dollarDiscountText || ''}
                            placeholder="$5.00 Instant Store Credit"
                            onChange={(e) => updateWidgetProp(widget.id, 'dollarDiscountText', e.target.value)}
                            className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
                          />
                        </div>
                      )}

                      {/* Opt-In One-Time Generated Signup Discount Code for Newsletter Widget */}
                      <div className="pt-2 border-t border-amber-200/60 dark:border-amber-900/40 space-y-2">
                        <label className="text-xs font-bold text-stone-900 dark:text-stone-100 flex items-center justify-between gap-2 cursor-pointer">
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={Boolean(widget.issueOneTimeCode)}
                              onChange={(e) => {
                                updateWidgetProp(widget.id, 'issueOneTimeCode', e.target.checked);
                                if (e.target.checked && !widget.oneTimeCampaignId && availableOneTimeCampaigns[0]) {
                                  updateWidgetProp(widget.id, 'oneTimeCampaignId', availableOneTimeCampaigns[0].id);
                                }
                              }}
                              className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                            />
                            <span>Generate & Email One-Time Discount Code on Signup</span>
                          </span>
                          <span className="text-[8px] font-mono text-indigo-600 dark:text-indigo-300 font-bold uppercase bg-indigo-100 dark:bg-indigo-900/40 px-1.5 py-0.5 rounded">
                            Opt-In Only
                          </span>
                        </label>
                        <p className="text-[8px] text-stone-500 dark:text-stone-400">
                          When enabled, signing up on this widget generates a unique single-use code, emails the bound template, and blocks duplicate codes for the same email.
                        </p>
                        {widget.issueOneTimeCode && (
                          <div className="space-y-1.5 pt-1">
                            <label className="block text-[8.5px] font-black uppercase text-stone-500 dark:text-stone-400 tracking-wider font-mono">
                              One-Time Promotion Campaign
                            </label>
                            <select
                              value={widget.oneTimeCampaignId || availableOneTimeCampaigns[0]?.id || ''}
                              onChange={(e) => updateWidgetProp(widget.id, 'oneTimeCampaignId', e.target.value)}
                              className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
                            >
                              {availableOneTimeCampaigns.map(camp => (
                                <option key={camp.id} value={camp.id}>
                                  {camp.name} ({camp.codePrefix}-XXXXXX · {camp.discountType === 'percent' ? `${camp.discountValue}%` : `$${camp.discountValue}`} OFF)
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      {/* Explainer Box Toggle & Text */}
                      <div className="pt-2 border-t border-amber-200/60 dark:border-amber-900/40 space-y-2">
                        <label className="text-xs font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={widget.showEmbersExplainer !== false}
                            onChange={(e) => updateWidgetProp(widget.id, 'showEmbersExplainer', e.target.checked)}
                            className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                          />
                          <span>Show Loyalty Embers Explainer Box</span>
                        </label>
                        <p className="text-[8px] text-stone-500 dark:text-stone-400">
                          Provides customers with a quick and small explanation on what Loyalty Embers are for future knowledge.
                        </p>

                        {widget.showEmbersExplainer !== false && (
                          <textarea
                            value={widget.embersExplainerText || ''}
                            placeholder="Every 10 Forge Embers = $1.00 USD store credit at checkout. Your 50 Embers give you an instant $5.00 off! Keep earning Embers on every future order to unlock bigger savings."
                            onChange={(e) => updateWidgetProp(widget.id, 'embersExplainerText', e.target.value)}
                            className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl p-2.5 text-xs text-stone-800 dark:text-stone-200 min-h-[60px] resize-none"
                          />
                        )}
                      </div>
                    </div>

                    {/* Terms & Disclaimers */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                          Terms / One-Time Perk Note
                        </label>
                        <input
                          type="text"
                          value={widget.termsNote || ''}
                          placeholder="One-time welcome perk: $5.00 store credit (50 Forge Embers) is limited to 1 claim per customer."
                          onChange={(e) => updateWidgetProp(widget.id, 'termsNote', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft"
                        />
                      </div>

                      <div>
                        <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                          Privacy & Unsubscribe Disclaimer Text
                        </label>
                        <input
                          type="text"
                          value={widget.disclaimerText || ''}
                          placeholder="🔒 Privacy First. We respect your inbox. Unsubscribe in 1-click anytime."
                          onChange={(e) => updateWidgetProp(widget.id, 'disclaimerText', e.target.value)}
                          className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Party Adventure Kit Widget Dedicated Inspector */}
                {widget.type === 'party_kit' && (
                  <div className="flex flex-col gap-4 text-left bg-indigo-50/80 dark:bg-indigo-950/30 p-4 rounded-2xl border border-indigo-200 dark:border-indigo-900/40">
                    <div className="flex items-center justify-between pb-2 border-b border-indigo-200 dark:border-indigo-900/40">
                      <div className="flex items-center gap-1.5">
                        <Users size={14} className="text-indigo-600 dark:text-indigo-400" />
                        <h4 className="text-xs font-black uppercase tracking-wider font-heading text-stone-900 dark:text-stone-100">
                          Party Adventure Kit Settings
                        </h4>
                      </div>
                      <span className="text-[9px] font-mono text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-100 dark:bg-indigo-900/50 px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
                        Bundle & Save
                      </span>
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                        Kit Widget Title
                      </label>
                      <input
                        type="text"
                        value={widget.title || ''}
                        placeholder="Build Your Party Adventurer Set"
                        onChange={(e) => updateWidgetProp(widget.id, 'title', e.target.value)}
                        className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:border-brand-soft"
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 tracking-wider mb-1 font-mono">
                        Kit Subtitle / Description
                      </label>
                      <textarea
                        value={widget.subtitle || ''}
                        placeholder="Curated bundle kits for your game master, campaign party..."
                        onChange={(e) => updateWidgetProp(widget.id, 'subtitle', e.target.value)}
                        className="w-full bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-xl p-2.5 text-xs text-stone-800 dark:text-stone-200 min-h-[60px] resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* Launch Gate Widget Dedicated Inspector */}
                {widget.type === 'launch_gate' && activePage && (
                  <div className="flex flex-col gap-3.5 text-left bg-amber-50/80 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-200 dark:border-amber-800/50">
                    <div className="flex items-center justify-between pb-2 border-b border-amber-200 dark:border-amber-800/50">
                      <div className="flex items-center gap-1.5">
                        <Flame size={14} className="text-amber-600 fill-amber-500" />
                        <h4 className="text-xs font-black uppercase tracking-wider font-heading text-stone-900 dark:text-stone-100">
                          Launch Gate & Expiration Settings
                        </h4>
                      </div>
                      <span className="text-[9px] font-mono text-amber-700 dark:text-amber-300 font-bold bg-amber-100 dark:bg-amber-900/50 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                        Early Access
                      </span>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-black uppercase text-stone-500 dark:text-stone-400 font-mono">
                        Partner / Co-Brand Badge
                      </label>
                      <input
                        type="text"
                        value={widget.partnerBadge || activePage.partnerBadge || ''}
                        placeholder="Exclusive Guild Founder Release"
                        onChange={(e) => updateWidgetProp(widget.id, 'partnerBadge', e.target.value)}
                        className="w-full bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-700 rounded-xl px-3 py-2 text-xs font-bold text-stone-900 dark:text-stone-100"
                      />
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-amber-200/70 dark:border-amber-800/50">
                      <div className="flex items-center justify-between">
                        <label className="text-[9px] font-black uppercase text-amber-950 dark:text-amber-200 font-mono flex items-center gap-1">
                          <Clock size={12} className="text-amber-600" />
                          <span>Page Expiration Date & Time (Stop Showing)</span>
                        </label>
                        {activePage.launchExpiresAt && (
                          <button
                            type="button"
                            onClick={() => {
                              setPages(prev => prev.map(p => p.id === activePage.id ? {
                                ...p,
                                launchExpirationEnabled: false,
                                launchExpiresAt: ''
                              } : p));
                            }}
                            className="text-[9px] font-mono font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <input
                        type="datetime-local"
                        value={toDatetimeLocalInput(activePage.launchExpiresAt)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const iso = raw ? new Date(raw).toISOString() : '';
                          setPages(prev => prev.map(p => p.id === activePage.id ? {
                            ...p,
                            isLaunchPage: true,
                            launchExpirationEnabled: Boolean(iso),
                            launchExpiresAt: iso
                          } : p));
                        }}
                        className="w-full bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-stone-900 dark:text-stone-100"
                      />
                      {activePage.launchExpiresAt && activePage.launchExpirationEnabled !== false && (
                        <p className={cn(
                          "text-[10px] font-mono font-bold",
                          isLaunchPageExpired(activePage) ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"
                        )}>
                          {isLaunchPageExpired(activePage)
                            ? `Expired on ${formatLaunchExpirationLabel(activePage.launchExpiresAt)}`
                            : `Stops showing on ${formatLaunchExpirationLabel(activePage.launchExpiresAt)}`}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Styled Newsletter/Promo Block background color */}
                {widget.backgroundColor !== undefined && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider mb-1.5 font-mono">Background color</label>
                      <input
                        type="color"
                        value={widget.backgroundColor}
                        onChange={(e) => updateWidgetProp(widget.id, 'backgroundColor', e.target.value)}
                        className="w-full h-8 rounded-lg outline-none cursor-pointer border border-gray-200"
                      />
                    </div>
                    {widget.textColor !== undefined && (
                      <div>
                        <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider mb-1.5 font-mono">Text theme color</label>
                        <input
                          type="color"
                          value={widget.textColor}
                          onChange={(e) => updateWidgetProp(widget.id, 'textColor', e.target.value)}
                          className="w-full h-8 rounded-lg outline-none cursor-pointer border border-gray-200"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Column bento boxes settings */}
                {widget.columns !== undefined && (
                  <div className="border border-stone-200 dark:border-stone-750 bg-white dark:bg-stone-900/90 rounded-2xl p-3.5 space-y-3 text-left">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">Bento Highlights List</label>
                        <p className="text-[8px] text-stone-400">Edit titles, subtitles, emojis, and add or remove column cards</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const cols = widget.columns || [];
                          const newCol = { title: "New Feature", subtitle: "Highlight key product perk...", icon: "⚡", bg: "#B45309" };
                          updateWidgetProp(widget.id, 'columns', [...cols, newCol]);
                        }}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[9px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus size={11} />
                        <span>Add Card</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-3">
                      {widget.columns.map((col, cIdx) => (
                        <div key={cIdx} className="p-3 bg-gray-50/70 dark:bg-stone-800/70 rounded-xl border border-gray-200 dark:border-stone-700 flex flex-col gap-2">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-gray-400 uppercase font-mono">Card #{cIdx+1}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const nextCols = (widget.columns || []).filter((_, i) => i !== cIdx);
                                updateWidgetProp(widget.id, 'columns', nextCols);
                              }}
                              className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                              title="Delete card"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={col.icon}
                              onChange={(e) => {
                                const cols = [...widget.columns!];
                                cols[cIdx].icon = e.target.value;
                                updateWidgetProp(widget.id, 'columns', cols);
                              }}
                              className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-lg text-xs"
                              placeholder="Emoji"
                            />
                            <input
                              type="text"
                              value={col.title}
                              onChange={(e) => {
                                const cols = [...widget.columns!];
                                cols[cIdx].title = e.target.value;
                                updateWidgetProp(widget.id, 'columns', cols);
                              }}
                              className="col-span-2 w-full px-2 py-1 bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-lg text-xs font-bold"
                              placeholder="Title"
                            />
                          </div>
                          <input
                            type="text"
                            value={col.subtitle}
                            onChange={(e) => {
                              const cols = [...widget.columns!];
                              cols[cIdx].subtitle = e.target.value;
                              updateWidgetProp(widget.id, 'columns', cols);
                            }}
                            className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-700 rounded-lg text-xs"
                            placeholder="Description"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="pt-2 border-t border-gray-100 flex justify-between text-[11px] text-gray-400">
                  <span className="font-mono">ID: {widget.id.slice(0, 10)}...</span>
                  <span>Changes apply live on preview</span>
                </div>
              </motion.div>
            );
          })()
        ) : builderMode === 'posts' && activePost ? (
          <div className="bg-white rounded-3xl p-5 border border-stone-200/80 flex flex-col gap-4 shadow-sm text-left">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <span className="p-1 px-2.5 bg-amber-500/10 text-amber-800 rounded-lg text-[10px] font-black uppercase font-mono tracking-tight">
                  Article Body & Sections
                </span>
                <h3 className="text-xs font-black text-stone-900 truncate max-w-[180px]">{activePost.title}</h3>
              </div>
              {onNavigateToPost && (
                <button
                  type="button"
                  onClick={() => onNavigateToPost(activePost.id)}
                  className="text-[10px] font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200/60 transition-colors cursor-pointer"
                >
                  <Eye size={11} />
                  <span>View on Blog</span>
                </button>
              )}
            </div>

            {/* Quick action to add sections or edit article text */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[9px] font-black uppercase tracking-wider text-stone-400 font-mono">
                  Full Article Body (Markdown / Text)
                </label>
                <span className="text-[8px] font-mono text-stone-400">Supports # headings, **bold**, lists</span>
              </div>
              <textarea
                value={activePost.content || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setBlogPosts(prev => prev.map(p => p.id === activePost.id ? { ...p, content: val } : p));
                }}
                rows={10}
                placeholder="Write your article scroll text here, or click section templates above (Hero, Bento, Testimonials, CTA) to embed visual blocks..."
                className="w-full bg-stone-50 border border-stone-200 rounded-2xl p-3 text-xs font-medium text-stone-800 focus:outline-none focus:border-amber-500 focus:bg-white resize-y font-mono leading-relaxed"
              />
            </div>

            {/* Visual Sections list */}
            <div className="bg-stone-50/70 border border-stone-200/70 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-wider text-stone-500 font-mono">
                  Visual Layout Sections ({(activePost.sections || []).length})
                </span>
                <span className="text-[8px] text-stone-400">Click section above to edit</span>
              </div>
              {(activePost.sections || []).length === 0 ? (
                <p className="text-[10px] text-stone-400 italic">No visual widgets attached yet. Click any section template from the left library to embed heroes, products, or reviews into this post.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {(activePost.sections || []).map((sec: any) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedWidgetId(sec.id)}
                      className="px-2.5 py-1 rounded-xl bg-white border border-stone-200 text-stone-700 text-[10px] font-bold hover:border-amber-400 hover:text-amber-800 transition-all flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <span className="capitalize">{sec.type}</span>
                      <span className="text-[8px] text-stone-400 truncate max-w-[80px]">({sec.title || 'Untitled'})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (activePage?.isLandingPage || activePage?.isLaunchPage) ? (
          /* Dedicated Landing & Launch Page Inspector Panel */
          <div className="bg-white rounded-3xl p-5 border border-indigo-100 flex-1 flex flex-col gap-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-indigo-50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
                  <Rocket size={16} />
                </div>
                <div>
                  <h3 className="text-xs font-black text-indigo-950 font-heading">Landing Page Settings</h3>
                  <p className="text-[10px] text-indigo-600 font-medium font-mono">/landing/{activePage.slug || activePage.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyLandingUrl(activePage.slug || activePage.id)}
                  className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold border border-indigo-200/60 cursor-pointer flex items-center gap-1 transition-all"
                  title="Copy direct shareable landing link"
                >
                  {copiedLandingSlug === (activePage.slug || activePage.id) ? (
                    <>
                      <Check size={11} className="text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={11} /> Copy URL
                    </>
                  )}
                </button>
                <a
                  href={`/landing/${activePage.slug || activePage.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[10px] font-bold border border-stone-200 cursor-pointer flex items-center gap-1 transition-all"
                  title="Open live landing page in new browser tab"
                >
                  <ExternalLink size={11} /> Open
                </a>
              </div>
            </div>

            {/* URL & Page Name */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-[9px] font-black uppercase text-gray-500 font-mono">Page Title</label>
                <input
                  type="text"
                  value={activePage.name}
                  onChange={(e) => {
                    const newName = e.target.value;
                    setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, name: newName } : p));
                  }}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-black uppercase text-gray-500 font-mono">Dedicated URL Slug</label>
                <div className="flex items-center rounded-xl border border-gray-200 bg-gray-50 overflow-hidden focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500">
                  <span className="px-2.5 py-1.5 text-xs font-mono font-bold text-gray-400 bg-gray-100 border-r border-gray-200 shrink-0">
                    /landing/
                  </span>
                  <input
                    type="text"
                    value={activePage.slug || activePage.id}
                    onChange={(e) => {
                      const newSlug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
                      setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, slug: newSlug } : p));
                    }}
                    className="w-full bg-transparent px-2.5 py-1.5 text-xs font-mono font-bold text-indigo-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Launch Page & Early Access Gate Configuration */}
              <div className="p-3.5 bg-gradient-to-br from-amber-50 to-rose-50/30 dark:bg-amber-950/20 rounded-2xl border border-amber-200/80 dark:border-amber-800/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Flame size={14} className="text-amber-600 fill-amber-500" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-950 dark:text-amber-200 font-mono">
                      Launch Page & Early Access
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activePage.isLaunchPage ?? false}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPages(prev => prev.map(p => p.id === activePage.id ? { 
                          ...p, 
                          isLaunchPage: checked,
                          earlyAccessEnabled: checked ? (p.earlyAccessEnabled ?? true) : p.earlyAccessEnabled,
                          earlyAccessRewardEmbers: p.earlyAccessRewardEmbers || 50,
                          partnerBadge: p.partnerBadge || 'Exclusive Physical Brand Launch'
                        } : p));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3.5 after:transition-all peer-checked:bg-amber-600"></div>
                  </label>
                </div>

                {activePage.isLaunchPage && (
                  <div className="space-y-2.5 pt-2 border-t border-amber-200/60 dark:border-amber-800/40">
                    <label className="flex items-center gap-2 text-xs text-stone-800 dark:text-stone-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={activePage.earlyAccessEnabled ?? true}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, earlyAccessEnabled: checked } : p));
                        }}
                        className="rounded text-amber-600 focus:ring-amber-500"
                      />
                      <span className="font-bold text-[11px] text-amber-950 dark:text-amber-200">Require Email to Unlock (Early Access Gate)</span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-[8px] font-black uppercase text-stone-500 dark:text-stone-400 font-mono">Embers Bounty</label>
                        <div className="flex items-center bg-white dark:bg-stone-900 rounded-lg border border-amber-300 dark:border-amber-700 px-2 py-1">
                          <Flame size={12} className="text-amber-500 mr-1" />
                          <input
                            type="number"
                            min="0"
                            max="500"
                            value={activePage.earlyAccessRewardEmbers ?? 50}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, earlyAccessRewardEmbers: val } : p));
                            }}
                            className="w-full text-xs font-mono font-bold text-amber-900 dark:text-amber-200 focus:outline-none bg-transparent"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[8px] font-black uppercase text-stone-500 dark:text-stone-400 font-mono">Launch Countdown</label>
                        <input
                          type="datetime-local"
                          value={toDatetimeLocalInput(activePage.launchDate)}
                          onChange={(e) => {
                            const val = e.target.value ? new Date(e.target.value).toISOString() : '';
                            setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, launchDate: val } : p));
                          }}
                          className="w-full bg-white dark:bg-stone-900 rounded-lg border border-amber-300 dark:border-amber-700 px-2 py-1 text-[10px] font-mono font-bold text-stone-800 dark:text-stone-200 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Launch Page Expiration Date & Time (Stop Showing Up) */}
                    <div className="p-2.5 rounded-xl bg-white/80 dark:bg-stone-900/80 border border-amber-300/80 dark:border-amber-700/60 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-950 dark:text-amber-200 font-mono cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={activePage.launchExpirationEnabled !== false && Boolean(activePage.launchExpiresAt || activePage.launchExpirationEnabled)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setPages(prev => prev.map(p => {
                                if (p.id !== activePage.id) return p;
                                const defaultExp = p.launchExpiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
                                return {
                                  ...p,
                                  launchExpirationEnabled: checked,
                                  launchExpiresAt: checked ? defaultExp : p.launchExpiresAt
                                };
                              }));
                            }}
                            className="rounded text-amber-600 focus:ring-amber-500"
                          />
                          <Clock size={12} className="text-amber-600 dark:text-amber-400" />
                          <span>Expiration Date & Time (Stop Showing)</span>
                        </label>
                        {activePage.launchExpiresAt && activePage.launchExpirationEnabled !== false && (
                          <button
                            type="button"
                            onClick={() => {
                              setPages(prev => prev.map(p => p.id === activePage.id ? {
                                ...p,
                                launchExpirationEnabled: false,
                                launchExpiresAt: ''
                              } : p));
                            }}
                            className="text-[9px] font-mono font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <p className="text-[9px] text-stone-500 dark:text-stone-400 leading-snug">
                        Set a date and time for when this Launch Page will automatically expire and stop showing up on the website.
                      </p>

                      <input
                        type="datetime-local"
                        value={toDatetimeLocalInput(activePage.launchExpiresAt)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          const iso = raw ? new Date(raw).toISOString() : '';
                          setPages(prev => prev.map(p => p.id === activePage.id ? {
                            ...p,
                            launchExpirationEnabled: Boolean(iso),
                            launchExpiresAt: iso
                          } : p));
                        }}
                        className="w-full bg-amber-50/50 dark:bg-stone-950 rounded-lg border border-amber-300 dark:border-amber-700 px-2.5 py-1.5 text-xs font-mono font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-600"
                      />

                      {/* Quick Presets */}
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[8px] font-mono uppercase text-stone-400 mr-0.5">Quick set:</span>
                        {[
                          { label: '+24h', hours: 24 },
                          { label: '+3 Days', hours: 72 },
                          { label: '+7 Days', hours: 168 },
                          { label: '+14 Days', hours: 336 },
                          { label: '+30 Days', hours: 720 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              const targetIso = new Date(Date.now() + preset.hours * 60 * 60 * 1000).toISOString();
                              setPages(prev => prev.map(p => p.id === activePage.id ? {
                                ...p,
                                launchExpirationEnabled: true,
                                launchExpiresAt: targetIso
                              } : p));
                            }}
                            className="px-1.5 py-0.5 rounded bg-amber-100/80 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900 text-amber-900 dark:text-amber-200 border border-amber-300/60 dark:border-amber-800 text-[9px] font-mono font-bold cursor-pointer transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      {/* Expiration Status Indicator */}
                      {activePage.launchExpirationEnabled !== false && activePage.launchExpiresAt ? (
                        isLaunchPageExpired(activePage) ? (
                          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-[10px] font-semibold flex items-center gap-1.5">
                            <AlertCircle size={12} className="shrink-0 text-rose-600 dark:text-rose-400" />
                            <span>
                              <strong>Expired:</strong> Stopped showing to visitors on {formatLaunchExpirationLabel(activePage.launchExpiresAt)}.
                            </span>
                          </div>
                        ) : (
                          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold flex items-center gap-1.5">
                            <CheckCircle2 size={12} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>
                              <strong>Scheduled:</strong> Will stop showing on {formatLaunchExpirationLabel(activePage.launchExpiresAt)}.
                            </span>
                          </div>
                        )
                      ) : (
                        <div className="text-[9px] font-mono text-stone-400">
                          No expiration set — Launch Page stays visible until manually hidden.
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[8px] font-black uppercase text-stone-500 dark:text-stone-400 font-mono">Partner / Co-Brand Badge</label>
                      <input
                        type="text"
                        value={activePage.partnerBadge ?? ''}
                        placeholder="e.g. Exclusive Physical Brand Launch"
                        onChange={(e) => {
                          const val = e.target.value;
                          setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, partnerBadge: val } : p));
                        }}
                        className="w-full bg-white dark:bg-stone-900 rounded-lg border border-amber-300 dark:border-amber-700 px-2 py-1 text-xs text-stone-800 dark:text-stone-200 focus:outline-none font-medium"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[8px] font-black uppercase text-stone-500 dark:text-stone-400 font-mono">Gate Headline</label>
                      <input
                        type="text"
                        value={activePage.earlyAccessHeadline ?? ''}
                        placeholder="Unlock Early Access: The Limited Founder Collection"
                        onChange={(e) => {
                          const val = e.target.value;
                          setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, earlyAccessHeadline: val } : p));
                        }}
                        className="w-full bg-white dark:bg-stone-900 rounded-lg border border-amber-300 dark:border-amber-700 px-2 py-1 text-xs text-stone-800 dark:text-stone-200 focus:outline-none font-medium"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[8px] font-black uppercase text-stone-500 dark:text-stone-400 font-mono">Gate Subtitle</label>
                      <textarea
                        rows={2}
                        value={activePage.earlyAccessSubtitle ?? ''}
                        placeholder="Enter your email to access the collection early and claim +50 Forge Embers..."
                        onChange={(e) => {
                          const val = e.target.value;
                          setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, earlyAccessSubtitle: val } : p));
                        }}
                        className="w-full bg-white dark:bg-stone-900 rounded-lg border border-amber-300 dark:border-amber-700 px-2 py-1 text-xs text-stone-800 dark:text-stone-200 focus:outline-none font-medium resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Conversion Toggles */}
              <div className="p-3 bg-indigo-50/40 rounded-2xl border border-indigo-100/80 space-y-2">
                <span className="text-[9px] font-black uppercase tracking-wider text-indigo-900 font-mono block">
                  Conversion & Layout Mode
                </span>
                <label className="flex items-center gap-2 text-xs text-stone-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={activePage.hideNavbar ?? false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, hideNavbar: checked } : p));
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="font-semibold text-[11px]">Distraction-Free: Hide storefront header navbar</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-stone-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={activePage.hideFooter ?? false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, hideFooter: checked } : p));
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="font-semibold text-[11px]">Hide storefront footer</span>
                </label>
              </div>

              {/* SEO Meta */}
              <div className="space-y-2 pt-1 border-t border-gray-100">
                <span className="text-[9px] font-black uppercase tracking-wider text-gray-500 font-mono block">
                  Search Engine & Social Card
                </span>
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[8px] font-bold text-gray-400 uppercase font-mono">Meta Title</label>
                    <button
                      type="button"
                      onClick={() => {
                        const bName = brand?.companyName || 'Fantasy Forge Creations';
                        setPages(prev => prev.map(p => p.id === activePage.id ? { 
                          ...p, 
                          metaTitle: `${activePage.name} | Exclusive Offer - ${bName}` 
                        } : p));
                      }}
                      className="text-[8px] font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Suggest
                    </button>
                  </div>
                  <input
                    type="text"
                    value={activePage.metaTitle || ''}
                    placeholder={`${activePage.name} | Special Event`}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, metaTitle: val } : p));
                    }}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500 font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[8px] font-bold text-gray-400 uppercase font-mono">Meta Description</label>
                    <span className="text-[8px] text-gray-400 font-mono">{(activePage.metaDescription || '').length}/160</span>
                  </div>
                  <textarea
                    rows={2}
                    value={activePage.metaDescription || ''}
                    placeholder="Enter an enticing description for search engine crawlers and social share cards..."
                    onChange={(e) => {
                      const val = e.target.value;
                      setPages(prev => prev.map(p => p.id === activePage.id ? { ...p, metaDescription: val } : p));
                    }}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500 font-medium resize-none"
                  />
                </div>
              </div>

              {/* Sections list on this landing page */}
              <div className="pt-2 border-t border-gray-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black uppercase tracking-wider text-gray-500 font-mono">
                    Active Sections ({activePage.sections.length})
                  </span>
                  <span className="text-[8px] text-gray-400">Select above or drag left widgets</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activePage.sections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedWidgetId(sec.id)}
                      className="px-2.5 py-1 rounded-xl bg-gray-50 hover:bg-indigo-50 border border-gray-200 hover:border-indigo-300 text-stone-700 hover:text-indigo-900 text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <span className="capitalize">{sec.type}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-8 border border-gray-200/50 dark:border-stone-800 text-center flex-1 flex flex-col items-center justify-center gap-4">
            <Layout size={32} className="stroke-1 text-gray-300 dark:text-stone-600" />
            <div className="space-y-1">
              <h3 className="text-xs font-black text-gray-950 dark:text-stone-100">No Section Selected</h3>
              <p className="text-[11px] text-gray-500 dark:text-stone-400 max-w-xs leading-relaxed">
                Click any element inside the left active list or on the pages manager structure to customize its properties.
              </p>
            </div>
            {activePage && !['home', 'catalog', 'gallery'].includes(activePage.id) && (
              <button
                type="button"
                onClick={() => {
                  setPages(prev => prev.map(p => p.id === activePage.id ? {
                    ...p,
                    isLaunchPage: true,
                    earlyAccessEnabled: p.earlyAccessEnabled ?? true,
                    earlyAccessRewardEmbers: p.earlyAccessRewardEmbers || 50,
                    launchDate: p.launchDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
                  } : p));
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Flame size={14} className="text-amber-500 fill-amber-500" />
                <span>Configure as Launch Page & Set Expiration</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Editor Right Wing (Live Sandbox Web Preview) */}
      <div className="lg:col-span-3 bg-white dark:bg-stone-900 p-4 flex flex-col flex-1 border-t lg:border-t-0 border-gray-100 dark:border-stone-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 font-mono flex items-center gap-1">
            <Eye size={11} className="text-gray-400 dark:text-stone-500" /> Dynamic Live Preview
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            {activePage?.isLaunchPage && (
              <div className="flex items-center gap-1 bg-amber-500/10 dark:bg-amber-950/40 p-1 rounded-xl border border-amber-500/30">
                <button
                  type="button"
                  onClick={() => setPreviewGateMode(true)}
                  className={cn(
                    "px-2.5 py-1 text-[9px] font-mono font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1",
                    previewGateMode ? "bg-amber-600 text-white shadow-xs" : "text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
                  )}
                  title="Preview the Early Access email gate that visitors see"
                >
                  <Lock size={10} />
                  <span>Gate Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewGateMode(false)}
                  className={cn(
                    "px-2.5 py-1 text-[9px] font-mono font-bold rounded-lg cursor-pointer transition-all flex items-center gap-1",
                    !previewGateMode ? "bg-amber-600 text-white shadow-xs" : "text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
                  )}
                  title="Preview the full unlocked page with products"
                >
                  <Unlock size={10} />
                  <span>Unlocked Content</span>
                </button>
              </div>
            )}
            <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl border border-stone-200/80 dark:border-stone-700">
              <button
                type="button"
                onClick={() => setViewportMode('desktop')}
                className={cn(
                  "px-2.5 py-1 text-[9px] font-mono font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1",
                  viewportMode === 'desktop'
                    ? "bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs"
                    : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                )}
              >
                <span>💻 Desktop (1440px)</span>
              </button>
              <button
                type="button"
                onClick={() => setViewportMode('tablet')}
                className={cn(
                  "px-2.5 py-1 text-[9px] font-mono font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1",
                  viewportMode === 'tablet'
                    ? "bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs"
                    : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                )}
              >
                <span>📱 Tablet (768px)</span>
              </button>
              <button
                type="button"
                onClick={() => setViewportMode('mobile')}
                className={cn(
                  "px-2.5 py-1 text-[9px] font-mono font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1",
                  viewportMode === 'mobile'
                    ? "bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs"
                    : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                )}
              >
                <span>📱 Mobile (375px)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Outer Responsive Sandbox shell container */}
        <div className={cn(
          "flex-1 rounded-[24px] border border-gray-200 dark:border-stone-800 bg-gray-100 dark:bg-stone-950 overflow-hidden shadow-inner flex flex-col max-h-[680px] transition-all duration-300 mx-auto",
          viewportMode === 'desktop' ? "w-full max-w-full" : viewportMode === 'tablet' ? "w-[680px] max-w-full" : "w-[360px] max-w-full"
        )}>
          {/* Virtual Address Bar */}
          <div className="p-2.5 bg-gray-200/60 dark:bg-stone-850 border-b border-gray-200 dark:border-stone-800 flex items-center justify-between">
            <div className="w-1.5 h-1.5 bg-red-400 rounded-full" />
            <span className="text-[9px] font-mono text-gray-550 dark:text-stone-400 max-w-[170px] truncate font-semibold">
              {builderMode === 'posts' && activePost 
                ? `${(brand?.companyName || 'fantasyforge').toLowerCase().replace(/\s+/g, '')}.co/blog/${activePost.id || 'article'}`
                : activePage?.isLandingPage
                  ? `${(brand?.companyName || 'fantasyforge').toLowerCase().replace(/\s+/g, '')}.co/landing/${activePage.slug || activePage.id}`
                  : `${(brand?.companyName || 'fantasyforge').toLowerCase().replace(/\s+/g, '')}.co/${selectedPageId}`
              }
            </span>
            <div className="w-3" />
          </div>

          {/* Website frame sandbox */}
          <div className="flex-1 overflow-y-auto bg-white flex flex-col text-gray-900 leading-normal scrollbar-none">
            {/* Nav Header Mock */}
            {!activePage?.hideNavbar ? (
              <header className="border-b border-gray-100 bg-white p-3 shrink-0 flex justify-between items-center select-none">
                <div className="h-6 flex items-center gap-1.5">
                  {brand?.logoUrl ? (
                    <LogoImage src={brand.logoUrl} className="h-5 object-contain" />
                  ) : (
                    <div className="w-5 h-5 bg-amber-600 rounded-full shrink-0 flex items-center justify-center text-[9px] text-white font-black">F</div>
                  )}
                  <span className="text-[10px] font-heading font-black tracking-tight" style={{ color: brand?.primaryColor || '#B24900' }}>
                    {(brand?.companyName || 'Fantasy Forge Creations').slice(0, 16)}
                  </span>
                </div>
                <div className="flex gap-2 text-[9px] text-gray-400 font-bold">
                  <span>Shop</span>
                  <span>Cart</span>
                </div>
              </header>
            ) : (
              <div className="bg-indigo-900/10 border-b border-indigo-200/40 px-3 py-1.5 flex items-center justify-between text-[8px] font-mono text-indigo-700">
                <span className="flex items-center gap-1 font-bold">
                  <Rocket size={10} /> Navbar Hidden (Distraction-Free Landing)
                </span>
              </div>
            )}

            {/* Expired Launch Page Admin Warning Banner */}
            {activePage && isLaunchPageExpired(activePage) && (
              <div className="bg-rose-50 border-b border-rose-200 px-3 py-2 flex items-center justify-between gap-2 text-[9px] font-mono text-rose-800 shrink-0">
                <span className="flex items-center gap-1.5 font-bold">
                  <AlertCircle size={12} className="text-rose-600 shrink-0" />
                  <span>
                    EXPIRED ({formatLaunchExpirationLabel(activePage.launchExpiresAt)}): Hidden from storefront visitors. Update or clear expiration to re-enable.
                  </span>
                </span>
              </div>
            )}

            {/* Sandbox Canvas Elements render */}
            {activePage?.isLaunchPage && previewGateMode ? (
              <div className="flex-1 overflow-y-auto">
                <LaunchEarlyAccessGate
                  pageId={activePage.id}
                  pageTitle={activePage.name}
                  headline={activePage.earlyAccessHeadline}
                  subtitle={activePage.earlyAccessSubtitle}
                  launchDate={activePage.launchDate}
                  embersReward={activePage.earlyAccessRewardEmbers || 50}
                  partnerBadge={activePage.partnerBadge}
                  isAdminPreview={true}
                  onUnlocked={() => setPreviewGateMode(false)}
                />
              </div>
            ) : (
            <div 
              className="flex-1 flex flex-col gap-4 p-3 bg-gray-50/20 select-none"
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              {activePage.sections.length === 0 && builderMode === 'posts' && activePost && (
                <div className="bg-white rounded-2xl border border-dashed border-amber-200/80 p-4 text-center space-y-3 shadow-2xs">
                  {activePost.coverImage && (
                    <img src={activePost.coverImage} className="w-full h-28 object-cover rounded-xl border border-stone-100" />
                  )}
                  <div className="space-y-1 text-left">
                    <span className="text-[8px] font-bold uppercase text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      {activePost.category || 'Guild Guides'}
                    </span>
                    <h4 className="text-xs font-heading font-black text-stone-900 line-clamp-2 mt-1">{activePost.title}</h4>
                    <p className="text-[9px] text-stone-500 line-clamp-3 leading-relaxed">{activePost.excerpt}</p>
                  </div>
                  {activePost.content && (
                    <div 
                      className="text-[9px] text-stone-700 text-left line-clamp-6 leading-relaxed border-t border-stone-100 pt-2 font-serif"
                      dangerouslySetInnerHTML={{ __html: formatMarkdownToHtml(activePost.content) }}
                    />
                  )}
                  <div className="text-[8px] text-amber-800 font-medium bg-amber-50/80 p-2 rounded-xl border border-amber-100">
                    💡 Tip: Click any widget above (Hero, Bento, Testimonials, CTA) to add visual interactive blocks to this article!
                  </div>
                </div>
              )}
              {activePage.sections.map((section, idx) => {
                const isActive = selectedWidgetId === section.id;
                const isBeingDragged = draggedWidgetId === section.id;
                
                return (
                  <div
                    key={section.id}
                    data-section-id={section.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, section.id)}
                    onDragOver={(e) => handleDragOver(e, section.id)}
                    onDragEnd={handleDragEnd}
                    onClick={() => setSelectedWidgetId(section.id)}
                    className={cn(
                      "rounded-2xl overflow-hidden border transition-all cursor-pointer relative group",
                      isActive 
                        ? "border-teal-400 ring-2 ring-teal-400/20" 
                        : isBeingDragged
                          ? "border-amber-400 ring-2 ring-amber-400/40 opacity-50 bg-amber-50/30 scale-[0.99]"
                          : "border-gray-200/50 hover:border-gray-300"
                    )}
                  >
                    {/* Targeting scope badge on the canvas item itself */}
                    {section.targetPlacement && section.targetPlacement !== 'all' && (
                      <div className={cn(
                        "absolute left-2 top-2 z-20 text-[7px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shadow-xs border select-none",
                        section.targetPlacement === 'site_only' ? "bg-blue-600 text-white border-blue-500" : "bg-amber-600 text-white border-amber-500"
                      )}>
                        📍 {section.targetPlacement === 'site_only' ? "Site Only" : "Blog Only"}
                      </div>
                    )}

                    {/* Floating Canvas Actions Overlay with Touch Drag Handle */}
                    <div className="absolute right-2 top-2 z-20 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity bg-white/95 backdrop-blur-md px-2 py-1 rounded-xl shadow-md border border-gray-100">
                      <div
                        onTouchStart={(e) => {
                          e.stopPropagation();
                          handleTouchStart(e, section.id);
                        }}
                        className="p-1 hover:bg-stone-100 rounded text-stone-500 touch-none cursor-grab active:cursor-grabbing flex items-center justify-center mr-0.5"
                        title="Touch & Drag handle"
                      >
                        <GripVertical size={13} className="text-amber-700" />
                      </div>

                      <span className="text-[7.5px] font-black uppercase text-gray-500 font-mono tracking-wider mr-1 select-none">
                        {section.type === 'google_reviews' ? 'Google Reviews' : section.type}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          handleMoveWidget(section.id, 'up'); 
                        }}
                        disabled={idx === 0}
                        className="p-1 rounded bg-gray-100/80 text-gray-700 hover:text-gray-900 disabled:opacity-25 cursor-pointer border border-gray-200/60"
                        title="Move Up"
                      >
                        <MoveUp size={10} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          handleMoveWidget(section.id, 'down'); 
                        }}
                        disabled={idx === activePage.sections.length - 1}
                        className="p-1 rounded bg-gray-100/80 text-gray-700 hover:text-gray-900 disabled:opacity-25 cursor-pointer border border-gray-200/60"
                        title="Move Down"
                      >
                        <MoveDown size={10} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          handleRemoveWidget(section.id, e); 
                        }}
                        className="p-1 rounded bg-rose-50 text-rose-500 hover:text-rose-700 cursor-pointer border border-rose-100/80"
                        title="Delete Widget"
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                    {/* Hero sandbox */}
                    {section.type === 'hero' && (() => {
                      const style = section.layoutStyle || 'classic-center';
                      const defaultBg = section.backgroundColor || '#FAF8F0';
                      const defaultText = section.textColor || '#254152';

                      if (style === 'split-left') {
                        return (
                          <div className="p-3 text-left transition-all duration-300" style={{ backgroundColor: defaultBg, color: defaultText }}>
                            <div className="grid grid-cols-2 gap-2 items-center">
                              <div>
                                <h4 className="text-[10px] font-heading font-black leading-tight mb-1" style={{ color: defaultText }}>
                                  {section.title || "Custom Title"}
                                </h4>
                                <p className="text-[7px] leading-tight opacity-80 mb-1.5 line-clamp-2" style={{ color: defaultText }}>
                                  {section.subtitle}
                                </p>
                                <button className="text-[7px] px-2 py-0.5 text-white font-bold rounded" style={{ backgroundColor: brand.primaryColor }}>
                                  {section.buttonText}
                                </button>
                              </div>
                              {section.imageUrl && (
                                <img src={section.imageUrl} className="w-full h-14 object-cover rounded-lg border border-gray-100/30" />
                              )}
                            </div>
                          </div>
                        );
                      }

                      if (style === 'split-right') {
                        return (
                          <div className="p-3 text-left transition-all duration-300" style={{ backgroundColor: defaultBg, color: defaultText }}>
                            <div className="grid grid-cols-2 gap-2 items-center">
                              {section.imageUrl && (
                                <img src={section.imageUrl} className="w-full h-14 object-cover rounded-lg border border-gray-100/30" />
                              )}
                              <div>
                                <h4 className="text-[10px] font-heading font-black leading-tight mb-1" style={{ color: defaultText }}>
                                  {section.title || "Custom Title"}
                                </h4>
                                <p className="text-[7px] leading-tight opacity-80 mb-1.5 line-clamp-2" style={{ color: defaultText }}>
                                  {section.subtitle}
                                </p>
                                <button className="text-[7px] px-2 py-0.5 text-white font-bold rounded" style={{ backgroundColor: brand.primaryColor }}>
                                  {section.buttonText}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'minimal-stark') {
                        return (
                          <div className="p-4 text-center transition-all duration-300" style={{ backgroundColor: defaultBg, color: defaultText }}>
                            <span className="text-[6px] uppercase font-mono tracking-wider px-1 bg-black/5 rounded mb-1 inline-block">Featured</span>
                            <h4 className="text-xs font-heading font-black leading-tight mb-1" style={{ color: defaultText }}>
                              {section.title || "Custom Title"}
                            </h4>
                            <p className="text-[8px] leading-relaxed opacity-80 mb-2 max-w-[150px] mx-auto" style={{ color: defaultText }}>
                              {section.subtitle}
                            </p>
                            <button className="text-[7px] px-2.5 py-0.5 text-white font-bold rounded" style={{ backgroundColor: brand.primaryColor }}>
                              {section.buttonText}
                            </button>
                          </div>
                        );
                      }

                      if (style === 'bg-image-overlay') {
                        return (
                          <div 
                            className="p-4 text-center relative overflow-hidden bg-cover bg-center text-white min-h-[90px] flex flex-col justify-center items-center transition-all duration-300"
                            style={{ backgroundImage: section.imageUrl ? `url(${section.imageUrl})` : 'none', backgroundColor: '#333' }}
                          >
                            <div className="absolute inset-x-0 inset-y-0 bg-black/45 z-0" />
                            <div className="relative z-10">
                              <h4 className="text-[10px] font-heading font-black leading-tight mb-0.5 text-white shadow-sm">
                                {section.title || "Custom Title"}
                              </h4>
                              <p className="text-[7px] opacity-90 mb-1.5 max-w-[160px] mx-auto line-clamp-1">
                                {section.subtitle}
                              </p>
                              <button className="text-[6px] px-2 py-0.5 text-white font-bold rounded" style={{ backgroundColor: brand.primaryColor }}>
                                {section.buttonText}
                              </button>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'glass-card-left') {
                        return (
                          <div 
                            className="p-3 text-left relative overflow-hidden bg-cover bg-center text-white min-h-[90px] flex items-center transition-all duration-300"
                            style={{ backgroundImage: section.imageUrl ? `url(${section.imageUrl})` : 'none', backgroundColor: '#333' }}
                          >
                            <div className="absolute inset-0 bg-black/25 z-0" />
                            <div className="relative z-10 bg-black/40 backdrop-blur-sm p-1.5 rounded-lg border border-white/10 max-w-[110px]">
                              <h4 className="text-[8px] font-heading font-black leading-tight mb-0.5 text-white">
                                {section.title || "Custom Title"}
                              </h4>
                              <p className="text-[6px] opacity-80 mb-1 max-w-[100px] line-clamp-2 leading-tight">
                                {section.subtitle}
                              </p>
                              <button className="text-[5px] px-1.5 py-0.5 text-white font-bold rounded" style={{ backgroundColor: brand.primaryColor }}>
                                {section.buttonText}
                              </button>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'neo-brutalist') {
                        return (
                          <div className="p-3 text-left border-y-2 border-black transition-all duration-300" style={{ backgroundColor: '#FFF4E0' }}>
                            <div className="space-y-1.5">
                              <span className="inline-block bg-yellow-300 text-black border border-black font-mono text-[5px] px-1 font-bold">★ COZY STYLE ★</span>
                              <h4 className="text-[10px] font-heading font-bold text-black leading-tight border-b border-black pb-0.5">
                                {section.title}
                              </h4>
                              <p className="text-[7px] text-black font-mono leading-tight line-clamp-2">
                                {section.subtitle}
                              </p>
                              <button className="text-[6px] font-mono font-bold text-black bg-[#FF9F9F] border border-black px-1.5 py-0.5 shadow-[1px_1px_0px_rgba(0,0,0,1)]">
                                {section.buttonText}
                              </button>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'editorial-serif') {
                        return (
                          <div className="p-3 text-center transition-all duration-300" style={{ backgroundColor: '#FAF5EE' }}>
                            <div className="space-y-1.5">
                              <span className="text-[5px] font-mono text-gray-400 block font-bold">ESTD WITH CARE</span>
                              <h4 className="text-[10px] font-serif text-gray-900 font-bold italic leading-tight">
                                {section.title}
                              </h4>
                              <p className="text-[7px] text-gray-600 font-serif leading-tight line-clamp-1 max-w-[150px] mx-auto">
                                {section.subtitle}
                              </p>
                              <button className="text-[6px] px-2 py-0.5 text-white bg-[#4A5D4E] rounded-none">
                                {section.buttonText}
                              </button>
                              {section.imageUrl && (
                                <img src={section.imageUrl} className="w-16 h-12 object-cover mx-auto rounded-t-xl border border-white mt-1 shadow-sm" />
                              )}
                            </div>
                          </div>
                        );
                      }

                      if (style === 'asymmetric-modern') {
                        return (
                          <div className="p-3 text-left transition-all duration-300" style={{ backgroundColor: '#FDFBF7' }}>
                            <div className="grid grid-cols-12 gap-1.5 items-center">
                              <div className="col-span-8 space-y-1">
                                <span className="text-[5px] bg-rose-50 text-rose-500 font-bold px-1 rounded inline-block">Cozy</span>
                                <h4 className="text-[9px] font-heading font-black leading-tight" style={{ color: defaultText }}>
                                  {section.title}
                                </h4>
                                <p className="text-[6.5px] leading-tight text-gray-500 line-clamp-2">
                                  {section.subtitle}
                                </p>
                                <button className="text-[6px] px-2 py-0.5 text-white bg-[#75BDD0] rounded-full">
                                  {section.buttonText}
                                </button>
                              </div>
                              <div className="col-span-4 relative rotate-3">
                                {section.imageUrl && (
                                  <img src={section.imageUrl} className="w-full h-11 object-cover rounded-lg border border-gray-100 shadow-sm" />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'curved-wave-bottom') {
                        return (
                          <div className="p-3 text-center relative overflow-hidden transition-all duration-300" style={{ backgroundColor: defaultBg, color: defaultText }}>
                            <h4 className="text-[10px] font-heading font-black leading-tight mb-0.5" style={{ color: defaultText }}>
                              {section.title}
                            </h4>
                            <p className="text-[7px] opacity-80 leading-tight mb-1 max-w-[150px] mx-auto line-clamp-1" style={{ color: defaultText }}>
                              {section.subtitle}
                            </p>
                            <button className="text-[6px] px-2 py-0.5 text-white rounded-full font-bold" style={{ backgroundColor: brand.primaryColor }}>
                              {section.buttonText}
                            </button>
                            {section.imageUrl && (
                              <img src={section.imageUrl} className="w-full h-8 object-cover rounded-lg border mt-1.5" />
                            )}
                            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white opacity-40 blur-[1px]" />
                          </div>
                        );
                      }

                      if (style === 'bento-collage') {
                        return (
                          <div className="p-3 transition-all duration-300" style={{ backgroundColor: defaultBg, color: defaultText }}>
                            <div className="grid grid-cols-3 gap-1">
                              <div className="col-span-2 p-1.5 bg-white rounded-lg border text-left flex flex-col justify-center">
                                <h4 className="text-[8px] font-heading font-black leading-tight mb-0.5 text-gray-900">{section.title}</h4>
                                <p className="text-[6px] opacity-80 line-clamp-1 mb-1 text-gray-500">{section.subtitle}</p>
                                <button className="text-[5px] px-1.5 py-0.5 text-white rounded w-fit" style={{ backgroundColor: brand.primaryColor }}>{section.buttonText}</button>
                              </div>
                              <div className="space-y-1">
                                <div className="bg-[#F17E65] p-1 rounded-md text-[5px] text-center text-white font-bold leading-tight">Perks</div>
                                {section.imageUrl && <img src={section.imageUrl} className="w-full h-6 object-cover rounded-md border" />}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'two-tone-staggered') {
                        return (
                          <div className="grid grid-cols-2 items-stretch min-h-[70px] transition-all duration-300">
                            <div className="p-2 text-left flex flex-col justify-center" style={{ backgroundColor: defaultBg, color: defaultText }}>
                              <h4 className="text-[9px] font-heading font-black leading-tight mb-0.5" style={{ color: defaultText }}>{section.title}</h4>
                              <p className="text-[6.5px] opacity-85 leading-tight line-clamp-2 max-w-[70px]" style={{ color: defaultText }}>{section.subtitle}</p>
                              <button className="text-[5px] px-1.5 py-0.5 text-white rounded-full mt-1 w-fit" style={{ backgroundColor: brand.primaryColor }}>{section.buttonText}</button>
                            </div>
                            <div className="p-1 flex items-center justify-center bg-gray-50">
                              {section.imageUrl && (
                                <img src={section.imageUrl} className="w-5/6 h-9 object-cover rounded-md border -rotate-2" />
                              )}
                            </div>
                          </div>
                        );
                      }

                      if (style === 'carousel-editorial-split') {
                        const img = (section.imageUrls && section.imageUrls[0]) || section.imageUrl || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=800';
                        return (
                          <div className="grid grid-cols-12 items-stretch bg-[#0d0b0a] text-white min-h-[96px] overflow-hidden">
                            <div className="col-span-6 p-2.5 flex flex-col justify-center text-left space-y-1">
                              <h4 className="text-[8.5px] font-heading font-black leading-tight text-white line-clamp-2">{section.title || 'Custom Title'}</h4>
                              <p className="text-[6px] text-stone-300 line-clamp-2">{section.subtitle}</p>
                              <button className="text-[5.5px] px-1.5 py-0.5 text-white font-bold rounded w-fit" style={{ backgroundColor: brand.primaryColor }}>{section.buttonText || 'Shop Now'}</button>
                              <div className="flex items-center gap-1 pt-0.5">
                                <div className="w-3 h-1 bg-white rounded-full" />
                                <div className="w-1 h-1 bg-white/40 rounded-full" />
                              </div>
                            </div>
                            <div className="col-span-6 relative">
                              <img src={img} className="w-full h-full object-cover" />
                              <div className="absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#0d0b0a] to-transparent" />
                            </div>
                          </div>
                        );
                      }

                      if (style === 'carousel-lookbook-mosaic') {
                        const imgs = (section.imageUrls && section.imageUrls.length > 0 ? section.imageUrls : [section.imageUrl || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=800']);
                        return (
                          <div className="p-2.5 grid grid-cols-12 gap-2 items-center min-h-[96px]" style={{ backgroundColor: defaultBg, color: defaultText }}>
                            <div className="col-span-5 text-left space-y-1">
                              <span className="text-[5px] uppercase tracking-wider opacity-60 block">Lookbook · {imgs.length}</span>
                              <h4 className="text-[8px] font-heading font-black leading-tight line-clamp-2">{section.title || 'Custom Title'}</h4>
                              <button className="text-[5.5px] px-1.5 py-0.5 text-white font-bold rounded" style={{ backgroundColor: brand.primaryColor }}>{section.buttonText || 'Shop'}</button>
                            </div>
                            <div className="col-span-7 grid grid-cols-12 gap-1 h-[74px]">
                              <img src={imgs[0]} className="col-span-8 w-full h-full object-cover rounded-md" />
                              <div className="col-span-4 flex flex-col gap-1">
                                <img src={imgs[1] || imgs[0]} className="w-full h-[35px] object-cover rounded-md" />
                                <img src={imgs[2] || imgs[0]} className="w-full h-[35px] object-cover rounded-md" />
                              </div>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'carousel-gallery-triptych') {
                        const imgs = (section.imageUrls && section.imageUrls.length > 0 ? section.imageUrls : [section.imageUrl || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=800']);
                        return (
                          <div className="p-2.5 bg-[#12100E] text-white space-y-1.5 min-h-[98px]">
                            <div className="flex items-center justify-between gap-2 text-left">
                              <h4 className="text-[8px] font-heading font-black leading-tight truncate">{section.title || 'Custom Title'}</h4>
                              <button className="text-[5px] px-1.5 py-0.5 text-white font-bold rounded shrink-0" style={{ backgroundColor: brand.primaryColor }}>{section.buttonText || 'Shop'}</button>
                            </div>
                            <div className="grid grid-cols-12 gap-1 h-[58px]">
                              <img src={imgs[1] || imgs[0]} className="col-span-3 w-full h-full object-cover rounded opacity-70" />
                              <img src={imgs[0]} className="col-span-6 w-full h-full object-cover rounded border border-white/30" />
                              <img src={imgs[2] || imgs[1] || imgs[0]} className="col-span-3 w-full h-full object-cover rounded opacity-70" />
                            </div>
                          </div>
                        );
                      }

                      if (style === 'carousel-atelier-frame') {
                        const imgs = (section.imageUrls && section.imageUrls.length > 0 ? section.imageUrls : [section.imageUrl || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=800']);
                        return (
                          <div className="p-2.5 grid grid-cols-12 gap-2 items-center min-h-[96px]" style={{ backgroundColor: defaultBg, color: defaultText }}>
                            <div className="col-span-6 space-y-1">
                              <div className="p-1 bg-white rounded-lg border border-stone-200 shadow-xs">
                                <img src={imgs[0]} className="w-full h-14 object-cover rounded" />
                              </div>
                              <div className="flex gap-1">
                                {imgs.slice(0, 3).map((u, idx) => (
                                  <img key={idx} src={u} className="w-4 h-4 object-cover rounded border border-stone-300" />
                                ))}
                              </div>
                            </div>
                            <div className="col-span-6 text-left space-y-1">
                              <span className="text-[5px] opacity-60 block">Original Edition</span>
                              <h4 className="text-[8px] font-heading font-black leading-tight line-clamp-2">{section.title || 'Custom Title'}</h4>
                              <p className="text-[6px] opacity-75 line-clamp-2">{section.subtitle}</p>
                              <button className="text-[5.5px] px-1.5 py-0.5 text-white font-bold rounded" style={{ backgroundColor: brand.primaryColor }}>{section.buttonText || 'Shop'}</button>
                            </div>
                          </div>
                        );
                      }

                      if (style === 'carousel-cinema-captionbar') {
                        const img = (section.imageUrls && section.imageUrls[0]) || section.imageUrl || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=800';
                        return (
                          <div
                            className="relative overflow-hidden bg-cover bg-top text-white min-h-[98px] flex flex-col justify-end p-2.5"
                            style={{ backgroundImage: `url(${img})` }}
                          >
                            <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/90 via-black/60 to-transparent" />
                            <div className="relative z-10 flex items-end justify-between gap-2 text-left">
                              <div className="min-w-0">
                                <h4 className="text-[8px] font-heading font-black leading-tight text-white truncate">{section.title || 'Custom Title'}</h4>
                                <p className="text-[6px] text-stone-200 truncate">{section.subtitle}</p>
                              </div>
                              <button className="text-[5px] px-1.5 py-0.5 text-white font-bold rounded shrink-0" style={{ backgroundColor: brand.primaryColor }}>{section.buttonText || 'Shop'}</button>
                            </div>
                          </div>
                        );
                      }

                      if (style.startsWith('carousel-')) {
                        const img = (section.imageUrls && section.imageUrls[0]) || section.imageUrl || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=800';
                        const count = (section.imageUrls && section.imageUrls.length) || 3;
                        return (
                          <div 
                            className="p-3 text-center relative overflow-hidden bg-cover bg-center text-white min-h-[95px] flex flex-col justify-center items-center transition-all duration-300"
                            style={{ backgroundImage: `url(${img})` }}
                          >
                            <div className="absolute inset-0 bg-black/55 z-0" />
                            <div className="relative z-10 space-y-1">
                              <span className="inline-block px-1.5 py-0.5 rounded-full bg-amber-500/30 text-amber-200 text-[5px] font-black uppercase">
                                🎠 Carousel • {count} Slides Cycling
                              </span>
                              <h4 className="text-[9px] font-heading font-black leading-tight text-white shadow-sm">
                                {section.title || "Custom Title"}
                              </h4>
                              <p className="text-[6.5px] opacity-90 max-w-[150px] mx-auto line-clamp-1">
                                {section.subtitle}
                              </p>
                              <div className="flex items-center justify-center gap-1 pt-0.5">
                                <div className="w-3 h-1 bg-amber-400 rounded-full" />
                                <div className="w-1 h-1 bg-white/40 rounded-full" />
                                <div className="w-1 h-1 bg-white/40 rounded-full" />
                              </div>
                            </div>
                          </div>
                        );
                      }

                      // Classic center fallback
                      return (
                        <div className="p-4 text-center transition-all duration-300" style={{ backgroundColor: defaultBg, color: defaultText }}>
                          <div className="max-w-[170px] mx-auto">
                            <h4 className="text-xs font-heading font-black tracking-tight mb-1" style={{ color: defaultText }}>
                              {section.title || "Custom Title"}
                            </h4>
                            <p className="text-[9px] leading-relaxed opacity-80 mb-2" style={{ color: defaultText }}>
                              {section.subtitle}
                            </p>
                            <button 
                              className="text-[9px] px-2.5 py-1 text-white font-black rounded"
                              style={{ backgroundColor: brand.primaryColor }}
                            >
                              {section.buttonText}
                            </button>
                          </div>
                          {section.imageUrl && (
                            <img src={section.imageUrl} className="w-full h-20 object-cover mt-2.5 rounded-lg border" />
                          )}
                        </div>
                      );
                    })()}

                    {/* Bento Column sandbox */}
                    {section.type === 'bento' && (
                      <div className="p-3 bg-white">
                        <h4 className="text-[10px] font-black text-gray-800 tracking-tight text-center">{section.title}</h4>
                        <div className="grid grid-cols-3 gap-1 mt-2">
                          {(section.columns || []).map((col, cIdx) => (
                            <div key={cIdx} className="p-1 rounded bg-gray-50 border border-gray-100 flex flex-col items-center justify-center text-center">
                              <span className="text-xs">{col.icon}</span>
                              <span className="text-[8px] font-black tracking-tight block max-w-full truncate text-gray-800">{col.title}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Catalog Section Sandbox */}
                    {section.type === 'catalog' && (
                      <div className="p-3 bg-white">
                        <h4 className="text-[10px] font-black text-gray-800 tracking-tight">{section.title}</h4>
                        <p className="text-[8px] text-gray-400 leading-normal mb-2">{section.subtitle}</p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[1, 2].map(i => (
                            <div key={i} className="border border-gray-100 p-1.5 rounded-lg">
                              <div className="h-10 bg-gray-100 rounded mb-1 bg-gradient-to-br from-gray-100 to-gray-50" />
                              <div className="w-12 h-1 bg-gray-200 rounded mb-1" />
                              <div className="w-6 h-1 bg-gray-150 rounded" />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Gallery Sandbox */}
                    {section.type === 'gallery' && (
                      <div className="p-3 bg-white">
                        <div className="flex justify-between items-center mb-2">
                          <h4 className="text-[10px] font-black text-gray-800" style={{ color: brand.secondaryColor }}>
                            {section.title}
                          </h4>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {[1, 2, 3].map(i => (
                            <div key={i} className="aspect-square bg-slate-100 rounded-lg overflow-hidden border flex items-center justify-center">
                              <span className="text-gray-300 text-[10px]">📷</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* narrative Sandbox */}
                    {section.type === 'text' && (
                      <div className="p-3 bg-white text-left">
                        <div className="flex justify-between items-center mb-1 border-b border-gray-50 pb-1">
                          <span className="text-[9px] font-black uppercase text-teal-500 font-mono flex items-center gap-1">📖 Rich Narrative</span>
                          <span className="text-[8px] text-gray-400 font-mono">Text</span>
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-[10px] font-black text-gray-950">{section.title}</h4>
                          {section.subtitle && <p className="text-[8px] font-bold text-amber-600 mt-0.5">{section.subtitle}</p>}
                          {/<[a-z][\s\S]*>/i.test(section.content || '') ? (
                            <div 
                              className="text-[8px] text-gray-655 leading-relaxed mt-1 line-clamp-5 text-gray-500 prose max-w-none [&_ul]:list-disc [&_ul]:pl-3 [&_ol]:list-decimal [&_ol]:pl-3 [&_blockquote]:border-l-2 [&_blockquote]:border-amber-500 [&_blockquote]:pl-2 [&_blockquote]:italic [&_blockquote]:my-1 [&_blockquote]:text-stone-500 [&_img]:my-2 [&_img]:rounded-md [&_img]:border [&_img]:border-stone-100 [&_h1]:text-[12px] [&_h1]:font-black [&_h2]:text-[11px] [&_h2]:font-black [&_h3]:text-[10px] [&_h3]:font-black [&_h4]:text-[9px] [&_h4]:font-bold [&_h5]:text-[8.5px] [&_h5]:font-bold [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-stone-200 [&_th]:px-2 [&_th]:py-0.5 [&_td]:border [&_td]:border-stone-200 [&_td]:px-2 [&_td]:py-0.5 [&_hr]:border-stone-200 [&_hr]:my-1" 
                              dangerouslySetInnerHTML={{ __html: sanitizeHtml(section.content || '') }} 
                            />
                          ) : (
                            <p className="text-[8px] text-gray-650 leading-relaxed whitespace-pre-line mt-1 line-clamp-5 text-gray-500">
                              {section.content}
                            </p>
                          )}
                          {section.showButton && (
                            <div className="pt-1.5">
                              <button className="text-[7px] font-black px-2 py-0.5 rounded text-white bg-teal-600 inline-block w-fit shadow-xs">
                                {section.buttonText || 'Click Here'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Download Sandbox */}
                    {section.type === 'download' && (
                      <div className="p-3.5 bg-gradient-to-br from-stone-900 to-stone-950 text-white text-left rounded-xl border border-amber-500/30">
                        <div className="flex items-center justify-between pb-1.5 border-b border-stone-800">
                          <span className="text-[8px] font-mono font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
                            🗺️ Downloadable {section.assetType || 'Map'}
                          </span>
                          <span className="text-[7px] font-mono text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">
                            Free Asset
                          </span>
                        </div>
                        <div className="grid grid-cols-12 gap-2 items-center mt-2">
                          <div className="col-span-8 space-y-1">
                            <h4 className="text-[9.5px] font-heading font-black text-stone-100 line-clamp-1">{section.title}</h4>
                            <p className="text-[7px] text-stone-400 line-clamp-2 leading-relaxed">{section.subtitle}</p>
                            <div className="flex items-center gap-2 pt-0.5">
                              <span className="text-[6.5px] font-mono text-amber-400">{section.resolution || '4K UHD'}</span>
                              <span className="text-[6.5px] font-mono text-stone-500">•</span>
                              <span className="text-[6.5px] font-mono text-stone-400 truncate max-w-[120px]">{section.downloadFileName || 'map.png'}</span>
                            </div>
                            <div className="pt-1">
                              <span className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[7.5px] font-black inline-flex items-center gap-1">
                                <span>📥 {section.buttonText || 'Download Map'}</span>
                              </span>
                            </div>
                          </div>
                          <div className="col-span-4">
                            {section.imageUrl && (
                              <img src={section.imageUrl} className="w-full h-14 object-cover rounded-lg border border-stone-800" alt="Map preview" />
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Newsletter Sandbox */}
                    {section.type === 'newsletter' && (
                      <div className="p-4 bg-slate-900 rounded-2xl text-left border border-white/10 shadow-sm" style={{ backgroundColor: section.backgroundColor, color: section.textColor }}>
                        <div className="text-center space-y-1 mb-2.5">
                          {section.rewardBadgeText ? (
                            <span className="inline-block text-[7.5px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-amber-300 border border-white/15">
                              {section.rewardBadgeText}
                            </span>
                          ) : null}
                          <h4 className="text-[10px] font-black leading-tight">{section.title || "Join the Adventurer Guild"}</h4>
                          <p className="text-[8px] opacity-80 leading-normal max-w-xs mx-auto">{section.subtitle || "Subscribe to unlock first-look armor drops and claim your founder rewards."}</p>
                        </div>

                        {/* Bullets Preview */}
                        {section.bulletPoints && section.bulletPoints.length > 0 && (
                          <div className="space-y-1 mb-2.5 max-w-xs mx-auto">
                            {section.bulletPoints.map((bp, bIdx) => (
                              <div key={bp.id || bIdx} className="flex items-center gap-1.5 text-[7.5px] bg-black/25 px-2 py-1 rounded-lg border border-white/10">
                                <span className="text-amber-400 font-bold shrink-0">✓</span>
                                <span className="truncate">
                                  {bp.title && <strong className="font-bold mr-1 text-white">{bp.title}</strong>}
                                  <span className="opacity-90">{bp.text}</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Explainer Preview */}
                        {section.showEmbersExplainer !== false && (
                          <div className="mb-2 p-1.5 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[7px] leading-tight text-amber-200/90 max-w-xs mx-auto">
                            <span className="font-bold font-mono text-amber-300">💡 Loyalty Embers: </span>
                            <span>{section.embersExplainerText || "10 Embers = $1.00 store credit. 50 bonus Embers give you $5.00 off at checkout!"}</span>
                          </div>
                        )}

                        {/* Form Inputs & Buttons Preview */}
                        <div className="space-y-1.5 max-w-xs mx-auto">
                          <div className="bg-white/10 border border-white/20 rounded-lg px-2.5 py-1 text-[8px] text-white/50 font-mono">
                            {section.emailPlaceholder || "Your Email"}
                          </div>
                          <div className="flex gap-1.5">
                            <div 
                              className="flex-1 py-1 px-2 rounded-lg text-white text-[8px] font-black text-center truncate shadow-sm"
                              style={{ backgroundColor: brand.secondaryColor }}
                            >
                              {section.buttonText || (section.showDollarDiscount ? "Claim $5.00 Off & Subscribe" : "Subscribe")}
                            </div>
                            {section.secondaryButtonText && (
                              <div className="px-2 py-1 rounded-lg bg-white/10 border border-white/20 text-white text-[7.5px] font-bold text-center truncate">
                                {section.secondaryButtonText}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Carousel sandbox */}
                    {section.type === 'carousel' && (
                      <div className="p-3 bg-white border border-gray-100 rounded-xl overflow-hidden relative">
                        <div className="flex justify-between items-center mb-1.5 border-b border-gray-50 pb-1">
                          <span className="text-[9px] font-black uppercase text-pink-500 font-mono flex items-center gap-1">✨ Carousel Slider</span>
                          <span className="text-[8px] text-gray-400 font-mono">{(section.slides || []).length} Slides</span>
                        </div>
                        <div className="relative rounded-lg overflow-hidden h-28 bg-gray-900 flex items-center justify-center">
                          {section.slides && section.slides.length > 0 ? (
                            <>
                              <div 
                                className="w-full h-full relative overflow-hidden"
                                style={{
                                  transformOrigin: `${section.slides[0].focalX ?? 50}% ${section.slides[0].focalY ?? 50}%`,
                                  transform: section.slides[0].zoom && section.slides[0].zoom !== 1 ? `scale(${section.slides[0].zoom})` : undefined
                                }}
                              >
                                {section.slides[0].objectFit === 'contain' && (
                                  <img 
                                    src={section.slides[0].imageUrl} 
                                    alt="" 
                                    aria-hidden="true"
                                    className="w-full h-full object-cover blur-md opacity-40 scale-110 absolute inset-0 pointer-events-none select-none"
                                  />
                                )}
                                <img 
                                  src={section.slides[0].imageUrl} 
                                  className={cn(
                                    "w-full h-full",
                                    section.slides[0].objectFit === 'contain' ? "object-contain relative z-1" : "object-cover"
                                  )}
                                  style={{
                                    objectPosition: `${section.slides[0].focalX ?? 50}% ${section.slides[0].focalY ?? 50}%`
                                  }}
                                  alt="Slide preview"
                                />
                              </div>
                              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2 flex flex-col justify-end text-white text-left z-10 pointer-events-none">
                                <div className="bg-gradient-to-t from-black/80 to-black/40 backdrop-blur-[1px] p-1.5 rounded-md border border-white/10 shadow">
                                  <h5 className="text-[9px] font-black leading-tight text-white">{section.slides[0].title}</h5>
                                  <p className="text-[7px] opacity-90 truncate text-stone-200">{section.slides[0].subtitle}</p>
                                </div>
                              </div>
                            </>
                          ) : (
                            <span className="text-[9px] text-gray-405">No slides configured</span>
                          )}
                          <div className="absolute left-1 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white/80 flex items-center justify-center text-[8px] font-bold shadow-sm">‹</div>
                          <div className="absolute right-1 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white/80 flex items-center justify-center text-[8px] font-bold shadow-sm">›</div>
                          <div className="absolute bottom-1 left-1/2 flex gap-1 -translate-x-1/2 z-10">
                            {(section.slides || []).map((_, sI) => (
                              <div key={sI} className={cn("w-1 h-1 rounded-full", sI === 0 ? "bg-white" : "bg-white/40")} />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Testimonials sandbox */}
                    {section.type === 'testimonials' && (
                      <div className="p-3 bg-white border border-gray-100 rounded-xl">
                        <div className="flex justify-between items-center mb-1.5 border-b border-gray-50 pb-1">
                          <span className="text-[9px] font-black uppercase text-indigo-500 font-mono">🌟 Verified Reviews</span>
                          <span className="text-[8px] text-gray-400 font-mono">Feedback Wall</span>
                        </div>
                        <h4 className="text-[9px] font-bold text-gray-800 text-center mb-1.5 truncate">{section.title}</h4>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(section.reviews || []).slice(0, 2).map((rev: any, rIdx: number) => (
                            <div key={rIdx} className="bg-gray-50 p-2 rounded-lg border border-gray-100 text-left flex flex-col justify-between">
                              <div>
                                <div className="flex text-amber-400 text-[6px] gap-0.5 mb-1">
                                  {Array.from({ length: rev.rating || 5 }).map((_, st) => <Star key={st} size={6} fill="currentColor" className="text-amber-400 shrink-0" />)}
                                </div>
                                <p className="text-[7px] text-gray-550 leading-tight italic line-clamp-2 mb-1.5 text-gray-500">"{rev.quote}"</p>
                              </div>
                              <div className="flex items-center gap-1 border-t border-gray-100/60 pt-1 mt-1">
                                {rev.avatarUrl ? (
                                  <img src={rev.avatarUrl} className="w-3.5 h-3.5 rounded-full object-cover shrink-0" />
                                ) : (
                                  <div className="w-3.5 h-3.5 rounded-full bg-gray-200 shrink-0" />
                                )}
                                <div className="leading-none min-w-0">
                                  <span className="text-[7px] font-bold block text-gray-850 truncate text-gray-800">{rev.author}</span>
                                  <span className="text-[6px] text-gray-450 block truncate text-gray-450">{rev.role}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* FAQ Sandbox */}
                    {section.type === 'faq' && (
                      <div className="p-3 bg-white border border-gray-100 rounded-xl text-left">
                        <div className="flex justify-between items-center mb-1 border-b border-gray-50 pb-1">
                          <span className="text-[9px] font-black uppercase text-emerald-500 font-mono flex items-center gap-1">📜 Quest scroll Q&A</span>
                          <span className="text-[8px] text-gray-400 font-mono">Answers Scroll</span>
                        </div>
                        <h4 className="text-[10px] font-black text-gray-800 mb-1">{section.title}</h4>
                        <p className="text-[8px] text-gray-400 leading-normal mb-2">{section.subtitle}</p>
                        <div className="space-y-1">
                          {(section.faqs || []).map((faq: any, fIdx: number) => (
                            <div key={fIdx} className="border border-gray-50 p-1.5 rounded-lg bg-gray-50/50">
                              <div className="text-[9px] font-bold text-gray-800 flex justify-between items-center">
                                <span>{faq.question}</span>
                                <span className="text-[7px]">▼</span>
                              </div>
                              <p className="text-[8px] text-gray-550 mt-1 leading-relaxed text-gray-500">{faq.answer}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Stats Sandbox */}
                    {section.type === 'stats' && (
                      <div className="p-3 bg-white border border-gray-100 rounded-xl text-center">
                        <div className="flex justify-between items-center mb-1 border-b border-gray-50 pb-1">
                          <span className="text-[9px] font-black uppercase text-amber-500 font-mono flex items-center gap-1">🏆 Guild Accomplishments</span>
                          <span className="text-[8px] text-gray-400 font-mono">Counters</span>
                        </div>
                        <h4 className="text-[10px] font-black text-gray-800 mb-1">{section.title}</h4>
                        <p className="text-[8px] text-gray-400 leading-normal mb-2">{section.subtitle}</p>
                        <div className="grid grid-cols-3 gap-1">
                          {(section.stats || []).map((st: any, sIdx: number) => (
                            <div key={sIdx} className="bg-amber-50/20 border border-amber-100/50 p-1.5 rounded-lg">
                              <span className="text-xs block">{st.icon}</span>
                              <span className="text-[11px] font-black block text-amber-700 leading-none mt-0.5">{st.value}</span>
                              <span className="text-[7px] font-bold text-gray-500 block leading-tight mt-0.5">{st.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {section.type === 'showcase' && (
                      <div className="p-3 bg-white border border-gray-100 rounded-xl text-left space-y-2.5">
                        <div className="flex justify-between items-center border-b border-gray-50 pb-1.5">
                          <span className="text-[9px] font-black uppercase text-cyan-600 font-mono flex items-center gap-1">
                            {section.showcaseMode === 'collection' ? '📦 Synced Store Collection' : '⚔️ Product Showcase'}
                          </span>
                          <span className="text-[8.5px] font-bold text-gray-400 font-mono">
                            {section.showcaseMode === 'collection' 
                              ? (section.collectionId || 'All') 
                              : section.showcaseMode === 'relic' 
                                ? `Item Lvl ${section.itemLevel || 85}` 
                                : 'Synced Single Item'}
                          </span>
                        </div>

                        {/* Custom Relic / Legacy Mode */}
                        {section.showcaseMode === 'relic' && (
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <div className="col-span-8 space-y-1">
                              <span className="text-[7px] font-black bg-cyan-100 text-cyan-700 px-1 py-0.5 rounded uppercase font-mono">{section.rarity || 'Legendary'}</span>
                              <h4 className="text-[10px] font-black text-gray-950 leading-tight">{section.title}</h4>
                              <p className="text-[8px] text-gray-500 leading-normal line-clamp-2">{section.subtitle}</p>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {(section.attributes || []).map((attr: string, aIdx: number) => (
                                  <span key={aIdx} className="text-[7px] bg-slate-100 text-slate-700 px-1 py-0.5 rounded font-bold font-mono">{attr}</span>
                                ))}
                              </div>
                            </div>
                            <div className="col-span-4 shrink-0">
                              {section.imageUrl ? (
                                <img src={section.imageUrl} className="w-full h-14 object-cover rounded-lg border shadow-xs" />
                              ) : (
                                <div className="w-full h-14 bg-slate-100 border rounded-lg flex items-center justify-center text-xs">🛡️</div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Single Synced Product Mode */}
                        {(section.showcaseMode === 'synced_product' || !section.showcaseMode) && (() => {
                          const product = shopProducts.find(p => p.id === section.productId);
                          const title = section.title || product?.name || 'Epic Showcase Item';
                          const img = section.imageUrl || product?.thumbnail_url || 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=400';
                          const defaultPrice = product?.variants?.[0]?.price || '24.99';
                          
                          return (
                            <div className="space-y-2">
                              {section.customBadge && (
                                <span className="inline-block text-[7.5px] font-black bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded uppercase font-mono">
                                  ✨ {section.customBadge}
                                </span>
                              )}
                              <div className="grid grid-cols-12 gap-2.5 items-center">
                                <div className="col-span-4 shrink-0">
                                  <img src={img} className="w-full h-16 object-cover rounded-lg border shadow-xs bg-slate-50" />
                                </div>
                                <div className="col-span-8 space-y-1">
                                  <h4 className="text-[10px] font-black text-gray-950 leading-tight line-clamp-2">{title}</h4>
                                  <p className="text-[9px] font-black text-cyan-600 font-mono">${defaultPrice}</p>
                                  
                                  {/* Color/variant dots placeholder */}
                                  {section.showVariants !== false && product?.variants && product.variants.length > 0 && (
                                    <div className="flex gap-1 items-center mt-1">
                                      {product.variants.slice(0, 4).map((v, vIdx) => v.color_code ? (
                                        <span 
                                          key={vIdx} 
                                          className="w-2.5 h-2.5 rounded-full border border-gray-200 block" 
                                          style={{ backgroundColor: v.color_code }}
                                          title={v.color}
                                        />
                                      ) : null)}
                                      {product.variants.length > 4 && (
                                        <span className="text-[7px] text-gray-400 font-bold font-mono">+{product.variants.length - 4}</span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {section.discountCode && (
                                <div className="bg-red-50/70 border border-red-105 text-red-700 text-[7.5px] font-black font-mono p-1 rounded text-center">
                                  🔥 PROMO: Use code <span className="underline">{section.discountCode}</span>
                                </div>
                              )}

                              {section.showBuyButton !== false && (
                                <button className="w-full py-1 bg-cyan-600 text-white rounded-lg text-[8.5px] font-black uppercase tracking-wider hover:bg-cyan-700 transition-colors">
                                  🛒 {section.buyButtonText || 'Buy Now'}
                                </button>
                              )}
                            </div>
                          );
                        })()}

                        {/* Collection Grid Mode */}
                        {section.showcaseMode === 'collection' && (() => {
                          const category = section.collectionId || 'All';
                          const filtered = shopProducts.filter(product => {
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

                          const displayList = filtered.slice(0, 3);

                          return (
                            <div className="space-y-2">
                              <h4 className="text-[10px] font-black text-gray-900 leading-tight">
                                {section.title || `Epic Collection: ${category}`}
                              </h4>
                              
                              {displayList.length === 0 ? (
                                <p className="text-[8px] text-gray-400 italic">No items found in this collection category yet.</p>
                              ) : (
                                <div className="grid grid-cols-3 gap-1.5 mt-1">
                                  {displayList.map(prod => {
                                    const defaultPrice = prod.variants?.[0]?.price || '24.99';
                                    return (
                                      <div key={prod.id} className="border border-gray-105 p-1 rounded bg-slate-50/50 flex flex-col justify-between">
                                        <img src={prod.thumbnail_url} className="w-full h-10 object-cover rounded" />
                                        <span className="text-[7.5px] font-bold text-gray-800 line-clamp-1 block mt-1">{prod.name}</span>
                                        <span className="text-[7px] font-black text-cyan-600 font-mono block">${defaultPrice}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {section.discountCode && (
                                <div className="bg-red-50/70 border border-red-105 text-red-700 text-[7.5px] font-black font-mono p-1 rounded text-center">
                                  🎟️ Collection Code: {section.discountCode}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Timeline Sandbox */}
                    {section.type === 'timeline' && (
                      <div className="p-3 bg-white border border-gray-100 rounded-xl text-left">
                        <div className="flex justify-between items-center mb-1 border-b border-gray-50 pb-1">
                          <span className="text-[9px] font-black uppercase text-violet-500 font-mono flex items-center gap-1">⏳ Chronicles & Sagas</span>
                          <span className="text-[8px] text-gray-400 font-mono">Quest Timeline</span>
                        </div>
                        <h4 className="text-[10px] font-black text-gray-800 mb-1">{section.title}</h4>
                        <p className="text-[8px] text-gray-400 leading-normal mb-2">{section.subtitle}</p>
                        <div className="space-y-2 border-l border-violet-100 pl-2 ml-1 relative">
                          {(section.events || []).map((ev: any, eIdx: number) => (
                            <div key={eIdx} className="relative">
                              <div className="absolute -left-[11px] top-1 w-1.5 h-1.5 rounded-full bg-violet-400 ring-2 ring-white" />
                              <span className="text-[8px] font-black font-mono text-violet-600 block">{ev.year}</span>
                              <span className="text-[9px] font-black text-gray-800 block leading-tight">{ev.title}</span>
                              <span className="text-[8px] text-gray-505 block leading-normal line-clamp-2 text-gray-500">{ev.desc}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Blogs Sandbox */}
                    {section.type === 'blogs' && (
                      <div className="p-3 bg-white border border-gray-100 rounded-xl text-left">
                        <div className="flex justify-between items-center mb-1 border-b border-gray-50 pb-1">
                          <span className="text-[9px] font-black uppercase text-rose-500 font-mono flex items-center gap-1">📖 Featured Guild Chronicles</span>
                          <span className="text-[8px] text-gray-400 font-mono">Blog Feed</span>
                        </div>
                        <h4 className="text-[10px] font-black text-gray-800 mb-0.5">{section.title || "Featured Blog Posts"}</h4>
                        <p className="text-[8px] text-gray-400 leading-normal mb-2">{section.subtitle || "Recent chronicles from the forge."}</p>
                        <div className="space-y-1.5">
                          {section.curationMode === 'curated' ? (
                            <div className="text-[7.5px] text-amber-600 font-semibold mb-1">Curation Mode: Curated List</div>
                          ) : (
                            <div className="text-[7.5px] text-stone-500 font-semibold mb-1">Curation Mode: All Posts</div>
                          )}
                          <div className="grid grid-cols-2 gap-1.5">
                            {/* Render two mock blogs in the builder sandbox */}
                            <div className="bg-stone-50 p-1.5 rounded-lg border border-stone-100">
                              <div className="h-10 bg-stone-200 rounded object-cover mb-1 shrink-0" />
                              <span className="text-[6.5px] font-mono text-stone-400">June 12 &bull; Torvald</span>
                              <span className="text-[8.5px] font-black block text-stone-900 leading-tight line-clamp-1">Steeled Armor Guide</span>
                            </div>
                            <div className="bg-stone-50 p-1.5 rounded-lg border border-stone-100">
                              <div className="h-10 bg-stone-200 rounded object-cover mb-1 shrink-0" />
                              <span className="text-[6.5px] font-mono text-stone-400">June 10 &bull; Genevieve</span>
                              <span className="text-[8.5px] font-black block text-stone-900 leading-tight line-clamp-1">Royal Tavern Festivities</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Google Reviews Sandbox */}
                    {section.type === 'google_reviews' && (
                      <div className="p-3 bg-white dark:bg-stone-900 border border-amber-500/25 rounded-xl text-left shadow-sm">
                        <div className="flex justify-between items-center mb-2 border-b border-stone-100 dark:border-stone-800 pb-1.5">
                          <div className="flex items-center gap-1.5">
                            <GoogleGIcon className="w-3.5 h-3.5" />
                            <span className="text-[9px] font-black uppercase text-amber-600 dark:text-amber-400 font-mono tracking-wider">
                              {section.badgeText || 'Google Customer Reviews'}
                            </span>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          </div>
                          {section.showRatingSummary !== false && (
                            <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded text-[8px] font-bold text-amber-700 dark:text-amber-300">
                              <Star size={8} className="fill-amber-400 text-amber-400" />
                              <span>{builderGoogleReviewsSettings.googleRating.toFixed(1)}</span>
                              <span className="text-[7px] text-stone-400 font-normal">({builderGoogleReviewsSettings.totalReviewCount}+)</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div>
                            <h4 className="text-[10px] font-black text-stone-900 dark:text-stone-100 truncate">
                              {section.title || "Chronicled on Google"}
                            </h4>
                            <p className="text-[8px] text-stone-500 dark:text-stone-400 line-clamp-1">
                              {section.subtitle || "Authentic reviews from adventurers across the realm."}
                            </p>
                          </div>
                          {section.showReviewButton !== false && (
                            <div className="shrink-0 px-2 py-1 rounded bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-[7.5px] font-bold flex items-center gap-1">
                              <GoogleGIcon className="w-2.5 h-2.5" />
                              <span>Review Us</span>
                            </div>
                          )}
                        </div>

                        {/* Review cards in builder preview */}
                        {section.googleReviewsLayout === 'compact' ? (
                          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                            {(section.filterFeaturedOnly ? builderGoogleReviews.filter(r => r.featured) : builderGoogleReviews)
                              .slice(0, section.maxReviewsToShow ? Math.min(section.maxReviewsToShow, 3) : 3)
                              .map((rev, rIdx) => (
                                <div key={rev.id || rIdx} className="w-48 shrink-0 p-2 rounded-lg bg-stone-50 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-[8px] font-bold text-stone-900 dark:text-stone-100 truncate">{rev.authorName}</span>
                                      <div className="flex text-amber-400 gap-0.5">
                                        {[...Array(rev.rating || 5)].map((_, i) => (
                                          <Star key={i} size={6} className="fill-amber-400 text-amber-400" />
                                        ))}
                                      </div>
                                    </div>
                                    <p className="text-[7.5px] text-stone-600 dark:text-stone-400 line-clamp-2 italic">"{rev.text}"</p>
                                  </div>
                                  <div className="mt-1 text-[6.5px] text-stone-400 font-mono">{rev.relativeTimeDescription || 'Verified'}</div>
                                </div>
                              ))}
                          </div>
                        ) : section.googleReviewsLayout === 'badge' ? (
                          <div className="p-2 rounded-lg bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-800 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <GoogleGIcon className="w-4 h-4" />
                              <div>
                                <div className="flex items-center gap-1">
                                  <span className="text-[9px] font-black text-stone-900 dark:text-stone-100">{builderGoogleReviewsSettings.googleRating.toFixed(1)}</span>
                                  <div className="flex text-amber-400 gap-0.5">
                                    {[...Array(5)].map((_, i) => (
                                      <Star key={i} size={7} className="fill-amber-400 text-amber-400" />
                                    ))}
                                  </div>
                                </div>
                                <span className="text-[7px] text-stone-500 font-mono">Based on {builderGoogleReviewsSettings.totalReviewCount}+ verified customer reviews</span>
                              </div>
                            </div>
                            <span className="text-[7.5px] font-bold text-amber-600 dark:text-amber-400">Google Verified</span>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5">
                            {(section.filterFeaturedOnly ? builderGoogleReviews.filter(r => r.featured) : builderGoogleReviews)
                              .slice(0, section.maxReviewsToShow ? Math.min(section.maxReviewsToShow, 2) : 2)
                              .map((rev, rIdx) => (
                                <div key={rev.id || rIdx} className="bg-stone-50 dark:bg-stone-800/40 p-2 rounded-lg border border-stone-100 dark:border-stone-800 text-left flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <div className="flex text-amber-400 gap-0.5">
                                        {[...Array(rev.rating || 5)].map((_, i) => (
                                          <Star key={i} size={6} className="fill-amber-400 text-amber-400" />
                                        ))}
                                      </div>
                                      <span className="text-[6.5px] text-stone-400 font-mono">{rev.relativeTimeDescription || 'Verified'}</span>
                                    </div>
                                    <p className="text-[7px] text-stone-600 dark:text-stone-400 leading-tight italic line-clamp-3 mb-1.5">
                                      "{rev.text}"
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 border-t border-stone-200/60 dark:border-stone-700/60 pt-1 mt-1">
                                    {rev.authorPhotoUrl ? (
                                      <img src={rev.authorPhotoUrl} className="w-3.5 h-3.5 rounded-full object-cover shrink-0" alt={rev.authorName} />
                                    ) : (
                                      <div className="w-3.5 h-3.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[6.5px] font-black flex items-center justify-center shrink-0">
                                        {rev.authorName.charAt(0)}
                                      </div>
                                    )}
                                    <div className="leading-none min-w-0">
                                      <span className="text-[7px] font-bold block text-stone-800 dark:text-stone-200 truncate">
                                        {rev.authorName}
                                      </span>
                                      <span className="text-[6px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                                        Google Verified
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Young Artists Showcase Sandbox */}
                    {section.type === 'young_artists' && (
                      <div className="p-4 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-rose-500/10 border border-amber-500/30 rounded-2xl text-left shadow-xs">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-1.5">
                            <span className="p-1 rounded-md bg-amber-500 text-white font-bold text-[10px]">🎨</span>
                            <h4 className="text-[11px] font-black uppercase text-amber-900 dark:text-amber-200 font-mono tracking-wider">
                              {section.title || "Little Forgers, Big Imaginations"}
                            </h4>
                          </div>
                          <a
                            href="/collections/young-artists"
                            className="text-[9px] font-bold text-amber-700 dark:text-amber-300 underline font-mono"
                          >
                            Explore Collection &rarr;
                          </a>
                        </div>
                        <p className="text-[9px] text-stone-600 dark:text-stone-300 mb-3 italic">
                          {section.subtitle || "Explore custom gear forged from raw kid drawings! 100% of profits support young artist college & creative funds."}
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { name: 'Maya', age: 8, item: 'Starlight Dragon Hoodie', price: '$48.00' },
                            { name: 'Leo', age: 6, item: 'Cyber T-Rex Canvas', price: '$34.00' },
                            { name: 'Chloe', age: 10, item: 'Potion Bottle Mug', price: '$22.00' }
                          ].map((kid, kIdx) => (
                            <div key={kIdx} className="bg-white dark:bg-stone-900 p-2 rounded-xl border border-stone-200/80 dark:border-stone-800 text-center space-y-1">
                              <span className="text-[8px] font-mono font-bold text-amber-600 dark:text-amber-400 block">
                                {kid.name} (Age {kid.age})
                              </span>
                              <span className="text-[9px] font-bold block text-stone-900 dark:text-stone-100 truncate">
                                {kid.item}
                              </span>
                              <span className="text-[8px] font-black text-emerald-600 dark:text-emerald-400 block">
                                {kid.price}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Form Creator Interactive Sandbox */}
                    {section.type === 'form' && (
                      <div className="p-1">
                        <FormWidgetRenderer widget={section} pageId={selectedPageId} />
                      </div>
                    )}

                    {/* Launch Gate Interactive Sandbox */}
                    {section.type === 'launch_gate' && (
                      <div className="p-1">
                        <LaunchEarlyAccessGate
                          pageId={selectedPageId}
                          pageTitle={section.title || activePage?.name || 'Founder Launch'}
                          headline={section.title}
                          subtitle={section.subtitle}
                          partnerBadge={section.partnerBadge || 'Exclusive Guild Founder Release'}
                          embersReward={section.bonusPoints || 50}
                          onUnlocked={() => {}}
                          isAdminPreview={true}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}

            {/* Mock website footer */}
            <footer 
              className="p-5 select-none mt-4 border-t transition-colors text-left"
              style={{
                backgroundColor: brand.footerBgColor || '#111827',
                color: brand.footerTextColor || '#9CA3AF'
              }}
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 select-none">
                <div className="col-span-1 md:col-span-2">
                  <div className="flex items-center gap-1.5 mb-2">
                    {brand.logoUrl ? (
                      <LogoImage src={brand.logoUrl} className="h-4 object-contain" />
                    ) : (
                      <div className="w-4 h-4 bg-amber-500 rounded-full flex items-center justify-center text-[7px] text-white font-black">F</div>
                    )}
                    <span 
                      className="text-[9px] font-black tracking-tight"
                      style={{ color: brand.primaryColor || '#D97706' }}
                    >
                      {brand.companyName || 'Fantasy Forge Creations'}
                    </span>
                  </div>
                  <p className="text-[7.5px] opacity-70 leading-relaxed max-w-[150px]">
                    {brand.footerAboutText || 'Epic custom gear, forged in fire.'}
                  </p>
                  
                  {/* Mock Social Links */}
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {brand.footerSocialFb && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">facebook</div>}
                    {brand.footerSocialInsta && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">instagram</div>}
                    {brand.footerSocialTwitter && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">twitter</div>}
                    {brand.footerSocialYoutube && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">youtube</div>}
                    {brand.footerSocialTiktok && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">tiktok</div>}
                    {brand.footerSocialPinterest && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">pinterest</div>}
                    {(brand.footerSocialThreads !== undefined ? brand.footerSocialThreads : 'https://www.threads.net/@fantasyforge.pro') && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">threads</div>}
                    {(brand.footerSocialLinkedin !== undefined ? brand.footerSocialLinkedin : 'https://www.linkedin.com/company/fantasy-forge-creations') && <div className="px-1.5 py-0.5 rounded-md bg-white/10 text-white text-[7px] font-bold">linkedin</div>}
                  </div>
                </div>

                <div className="col-span-1 md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(brand.footerColumns || DEFAULT_FOOTER_COLUMNS).map((col, cIdx) => (
                    <div key={cIdx}>
                      <h5 className="text-[7.5px] font-black uppercase tracking-wider mb-1.5 text-white">{col.title}</h5>
                      <ul className="space-y-1 text-[7px] opacity-70">
                        {col.links.map((link, lIdx) => (
                          <li key={lIdx} className="hover:underline cursor-pointer">
                            {link.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border-t border-white/5 pt-3.5 flex justify-between items-center text-[7px] opacity-50">
                <span>{brand.footerCopyright || `© 2026 ${brand.companyName}. All rights reserved.`}</span>
                <div className="flex gap-3">
                  <span className="hover:underline cursor-pointer">Privacy</span>
                  <span className="hover:underline cursor-pointer">Terms</span>
                </div>
              </div>
            </footer>
          </div>
        </div>
      </div>

      {/* Backup Import/Export Modal */}
      <AnimatePresence>
        {showBackupModal && (
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-stone-900 rounded-[2.5rem] p-6 max-w-xl w-full shadow-2xl border border-gray-100 dark:border-stone-800 flex flex-col gap-4 text-left"
            >
              <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-stone-800">
                <span className="text-sm font-black text-gray-900 dark:text-stone-100 font-heading tracking-tight flex items-center gap-1.5">
                  <Sparkles size={16} className="text-indigo-500 dark:text-indigo-400" />
                  <span>Design Configuration Backup</span>
                </span>
                <button
                  onClick={() => setShowBackupModal(false)}
                  className="w-7 h-7 rounded-full bg-gray-50 dark:bg-stone-800 flex items-center justify-center text-xs font-black text-gray-400 dark:text-stone-400 hover:bg-gray-100 dark:hover:bg-stone-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-gray-500 dark:text-stone-400 leading-relaxed font-semibold">
                {backupMsg}
              </p>

              <textarea
                value={backupInput}
                onChange={(e) => setBackupInput(e.target.value)}
                placeholder="Paste JSON syntax layout code block here..."
                rows={10}
                className="w-full font-mono text-[10px] bg-slate-50 dark:bg-stone-950 border border-slate-200 dark:border-stone-800 text-stone-900 dark:text-stone-100 rounded-2xl p-4 focus:outline-none focus:border-indigo-500"
              />

              {backupStatus === 'success' && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 rounded-xl text-xs font-bold leading-relaxed">
                  ✓ {backupMsg}
                </div>
              )}

              {backupStatus === 'error' && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50 rounded-xl text-xs font-bold leading-relaxed">
                  ⚠️ {backupMsg}
                </div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(backupInput);
                    setBackupStatus('success');
                    setBackupMsg('Copied configuration to clipboard successfully!');
                  }}
                  className="bg-slate-50 dark:bg-stone-800 hover:bg-slate-100 dark:hover:bg-stone-700 border border-slate-200 dark:border-stone-700 text-slate-700 dark:text-stone-200 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Copy All Code
                </button>
                <button
                  onClick={handleImportConfig}
                  className="bg-indigo-650 hover:bg-indigo-700 bg-brand-soft text-white px-5 py-2.5 rounded-xl text-xs font-semibold hover:scale-[1.01] active:scale-95 transition-all cursor-pointer"
                >
                  Apply Import
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Global Builder Confirmation Modals */}
      <AnimatePresence>
        {builderModal.type !== null && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-stone-900 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-2xl p-6 max-w-md w-full space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "p-2 rounded-2xl shrink-0",
                  builderModal.type === 'alert' ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400" :
                  builderModal.type === 'add-landing-page' ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400" :
                  builderModal.type === 'add-page' ? "bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400" :
                  builderModal.type === 'add-post' ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400" : "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                )}>
                  {builderModal.type === 'alert' && <Sparkles size={20} />}
                  {builderModal.type === 'add-landing-page' && <Rocket size={20} />}
                  {builderModal.type === 'add-page' && <FileText size={20} />}
                  {builderModal.type === 'add-post' && <BookOpen size={20} />}
                  {(builderModal.type === 'delete-section' || builderModal.type === 'delete-page' || builderModal.type === 'delete-post' || builderModal.type === 'reset-confirm') && <Trash2 size={20} />}
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-gray-900 dark:text-stone-100 font-heading">
                    {builderModal.type === 'alert' && "Notice"}
                    {builderModal.type === 'add-landing-page' && "Create Dedicated Landing Page"}
                    {builderModal.type === 'add-page' && "Add New Custom Page"}
                    {builderModal.type === 'add-post' && "Write New Article"}
                    {builderModal.type === 'delete-section' && "Delete Section?"}
                    {builderModal.type === 'delete-page' && "Delete Page?"}
                    {builderModal.type === 'delete-post' && "Delete Article?"}
                    {builderModal.type === 'reset-confirm' && "Reset Layout settings?"}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-stone-400 leading-relaxed font-semibold">
                    {builderModal.type === 'alert' && builderModal.meta?.message}
                    {builderModal.type === 'add-landing-page' && "Build a standalone landing page with its own unique URL to link in ad campaigns, newsletters, or social drops."}
                    {builderModal.type === 'add-page' && "Create a fully functional navigation tab page. You can drag widgets from the sidebar to customize it."}
                    {builderModal.type === 'add-post' && "Draft a brand new legendary chronicle of your quests or guild findings."}
                    {builderModal.type === 'delete-section' && "Are you sure you want to remove this section from your active canvas? This cannot be undone."}
                    {builderModal.type === 'delete-page' && `Are you sure you want to completely delete the page "${builderModal.meta?.title}"?`}
                    {builderModal.type === 'delete-post' && `Are you sure you want to completely delete the blog post "${builderModal.meta?.title}"? This cannot be undone.`}
                    {builderModal.type === 'reset-confirm' && "This will revert all pages, widgets, colors, logos, and custom copy back to system original settings. Your current custom build will be wiped."}
                  </p>
                </div>
              </div>

              {builderModal.type === 'add-landing-page' && (
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 font-mono">Landing Page Title</label>
                    <input
                      type="text"
                      value={landingPageName}
                      onChange={(e) => {
                        const name = e.target.value;
                        setLandingPageName(name);
                        if (!landingPageSlug || landingPageSlug === landingPageName.toLowerCase().replace(/[^a-z0-9]+/g, '-')) {
                          setLandingPageSlug(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
                        }
                      }}
                      placeholder="e.g., Summer Guild Drop, VIP Loot Pass"
                      className="w-full bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-indigo-500 text-gray-900 dark:text-stone-100"
                      autoFocus
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 font-mono">Dedicated URL Slug</label>
                    <div className="flex items-center rounded-xl border border-gray-200 dark:border-stone-800 bg-gray-50 dark:bg-stone-950 overflow-hidden focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500">
                      <span className="px-3 py-2 text-xs font-mono font-bold text-gray-400 dark:text-stone-400 bg-gray-100 dark:bg-stone-800 border-r border-gray-200 dark:border-stone-800 shrink-0">
                        /landing/
                      </span>
                      <input
                        type="text"
                        value={landingPageSlug}
                        onChange={(e) => setLandingPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                        placeholder="summer-drop"
                        className="w-full bg-transparent px-3 py-2 text-xs font-mono font-bold text-indigo-900 dark:text-indigo-300 focus:outline-none"
                      />
                    </div>
                    <p className="text-[9px] text-stone-500 dark:text-stone-400 font-medium">
                      Live URL: <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{typeof window !== 'undefined' ? `${window.location.origin}/landing/${landingPageSlug || 'your-slug'}` : `/landing/${landingPageSlug || 'your-slug'}`}</span>
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 font-mono">Starter Template</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => setLandingPageTemplate('launch')}
                        className={cn(
                          "p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col gap-1",
                          landingPageTemplate === 'launch' ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-950 dark:text-amber-200 shadow-2xs ring-1 ring-amber-500" : "bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-750 hover:bg-gray-50 dark:hover:bg-stone-800 text-gray-700 dark:text-stone-300"
                        )}
                      >
                        <span className="text-xs font-bold flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <Flame size={13} className="fill-amber-500 text-amber-500" />
                          <span>Launch Page</span>
                        </span>
                        <span className="text-[8px] text-gray-500 dark:text-stone-400 leading-tight">Early Access Gate + 50 Embers Reward</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLandingPageTemplate('promo')}
                        className={cn(
                          "p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col gap-1",
                          landingPageTemplate === 'promo' ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 text-indigo-950 dark:text-indigo-200 shadow-2xs" : "bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-750 hover:bg-gray-50 dark:hover:bg-stone-800 text-gray-700 dark:text-stone-300"
                        )}
                      >
                        <span className="text-xs font-bold">🚀 Campaign Promo</span>
                        <span className="text-[8px] text-gray-500 dark:text-stone-400 leading-tight">Hero, Features, Catalog, Reviews</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLandingPageTemplate('lead')}
                        className={cn(
                          "p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col gap-1",
                          landingPageTemplate === 'lead' ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 text-indigo-950 dark:text-indigo-200 shadow-2xs" : "bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-750 hover:bg-gray-50 dark:hover:bg-stone-800 text-gray-700 dark:text-stone-300"
                        )}
                      >
                        <span className="text-xs font-bold">💎 VIP Lead</span>
                        <span className="text-[8px] text-gray-500 dark:text-stone-400 leading-tight">Hero, VIP Signup, Perks Bento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLandingPageTemplate('blank')}
                        className={cn(
                          "p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col gap-1",
                          landingPageTemplate === 'blank' ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 text-indigo-950 dark:text-indigo-200 shadow-2xs" : "bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-750 hover:bg-gray-50 dark:hover:bg-stone-800 text-gray-700 dark:text-stone-300"
                        )}
                      >
                        <span className="text-xs font-bold">📄 Blank Canvas</span>
                        <span className="text-[8px] text-gray-500 dark:text-stone-400 leading-tight">Clean start with custom hero</span>
                      </button>
                    </div>
                  </div>

                  {/* Expiration Date & Time option in Create Landing / Launch Page Modal */}
                  <div className="p-3 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl border border-amber-200/80 dark:border-amber-800/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black uppercase text-amber-950 dark:text-amber-300 font-mono flex items-center gap-1">
                        <Clock size={11} className="text-amber-600 dark:text-amber-400" />
                        <span>Expiration Date & Time (Stop Showing After)</span>
                      </span>
                      {landingExpiresAt && (
                        <button
                          type="button"
                          onClick={() => setLandingExpiresAt('')}
                          className="text-[9px] font-mono font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <p className="text-[9px] text-stone-500 dark:text-stone-400">
                      Optional: Choose when this Launch Page will automatically expire and stop showing up on the website.
                    </p>
                    <input
                      type="datetime-local"
                      value={toDatetimeLocalInput(landingExpiresAt)}
                      onChange={(e) => setLandingExpiresAt(e.target.value)}
                      className="w-full bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
                    />
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[8px] font-mono uppercase text-stone-400 mr-0.5">Presets:</span>
                      {[
                        { label: '+24h', hours: 24 },
                        { label: '+3 Days', hours: 72 },
                        { label: '+7 Days', hours: 168 },
                        { label: '+14 Days', hours: 336 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            const iso = new Date(Date.now() + preset.hours * 60 * 60 * 1000).toISOString();
                            setLandingExpiresAt(toDatetimeLocalInput(iso));
                          }}
                          className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 hover:bg-amber-200 text-amber-900 dark:text-amber-200 text-[9px] font-mono font-bold cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-xl border border-indigo-100 dark:border-indigo-900/40 space-y-2">
                    <span className="text-[9px] font-black uppercase text-indigo-900 dark:text-indigo-300 font-mono block">Conversion Optimization</span>
                    <label className="flex items-center gap-2 text-xs text-stone-800 dark:text-stone-200 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={landingHideNavbar}
                        onChange={(e) => setLandingHideNavbar(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Hide storefront header navbar (Distraction-free mode)</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-stone-800 dark:text-stone-200 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={landingHideFooter}
                        onChange={(e) => setLandingHideFooter(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Hide storefront footer</span>
                    </label>
                  </div>
                </div>
              )}

              {builderModal.type === 'add-page' && (
                <div className="space-y-2">
                  <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Page Name / Header Tab Title</label>
                  <input
                    type="text"
                    value={modalInputVal}
                    onChange={(e) => setModalInputVal(e.target.value)}
                    placeholder="e.g., About Us, Size Guides, Drops"
                    className="w-full bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-teal-500 text-gray-900 dark:text-stone-100"
                    autoFocus
                  />
                  {modalInputVal.trim() && (
                    <p className="text-[9px] font-mono font-bold text-gray-400 dark:text-stone-400">
                      Slug/ID: <span className="text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-1 py-0.5 rounded">/{modalInputVal.trim().toLowerCase().replace(/[^a-z0-9]/g, '-')}</span>
                    </p>
                  )}
                </div>
              )}

              {builderModal.type === 'add-post' && (
                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                  <div className="space-y-1">
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Article Title</label>
                    <input
                      type="text"
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      placeholder="e.g., Guide to Smelting Damascus Steel"
                      className="w-full bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                      autoFocus
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Excerpt / Intro</label>
                    <textarea
                      value={postExcerpt}
                      onChange={(e) => setPostExcerpt(e.target.value)}
                      placeholder="A short punchy preview of your article..."
                      rows={2}
                      className="w-full bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100 resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Author Name</label>
                      <input
                        type="text"
                        value={postAuthor}
                        onChange={(e) => setPostAuthor(e.target.value)}
                        placeholder="Guild Scribe"
                        className="w-full bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Category</label>
                      <select
                        value={postCategory}
                        onChange={(e) => setPostCategory(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-500 text-gray-950 dark:text-stone-100"
                      >
                        <option value="Blacksmithing">Blacksmithing</option>
                        <option value="Guild Guides">Guild Guides</option>
                        <option value="Tavern Life">Tavern Life</option>
                        <option value="Enchantments">Enchantments</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[8px] font-black uppercase text-gray-400 dark:text-stone-400 font-mono">Cover Image</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={postCoverImage}
                        onChange={(e) => setPostCoverImage(e.target.value)}
                        placeholder="Paste image URL or click upload"
                        className="flex-1 bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-gray-900 dark:text-stone-100"
                      />
                      <label className="p-2 rounded-xl border border-gray-200 dark:border-stone-800 bg-white dark:bg-stone-950 hover:bg-gray-50 dark:hover:bg-stone-900 cursor-pointer flex items-center justify-center shrink-0" title="Upload cover image file">
                        <Upload size={14} className="text-gray-500 dark:text-stone-400" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              try {
                                let finalUrl = '';
                                try {
                                  const item = await uploadMediaAsset(file, {
                                    category: 'blog_covers',
                                    tags: ['blog-cover'],
                                    title: postTitle ? `${postTitle} - Cover` : file.name.replace(/\.[^/.]+$/, '')
                                  });
                                  if (item && item.url) {
                                    finalUrl = item.url;
                                  }
                                } catch {
                                  finalUrl = await compressImage(file, 1600, 1600, 0.9);
                                }
                                setPostCoverImage(finalUrl);
                              } catch (err) {
                                console.error('Error uploading cover:', err);
                              }
                            }
                          }}
                        />
                      </label>
                    </div>
                    {postCoverImage && (
                      <div className="relative mt-1.5 rounded-xl overflow-hidden border border-stone-200 dark:border-stone-800 h-24 bg-stone-100 dark:bg-stone-900">
                        <img src={postCoverImage} alt="Cover preview" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>

                  {/* Status & Timing selector */}
                  <div className="space-y-2 p-2.5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/50">
                    <label className="block text-[8px] font-black uppercase text-amber-900 dark:text-amber-300 font-mono">Publishing Status & Timing</label>
                    
                    <div className="grid grid-cols-3 gap-1 bg-white dark:bg-stone-900 p-1 rounded-xl border border-stone-200 dark:border-stone-800">
                      <button
                        type="button"
                        onClick={() => {
                          setPostPublishMode('published');
                          if (!postScheduledAt || new Date(postScheduledAt).getTime() > Date.now()) {
                            setPostScheduledAt(new Date().toISOString());
                          }
                        }}
                        className={cn(
                          "py-1.5 px-1 rounded-lg text-[9px] font-black cursor-pointer transition-all",
                          postPublishMode === 'published' ? "bg-emerald-600 text-white shadow-xs" : "text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                        )}
                      >
                        🟢 Publish Live
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPostPublishMode('scheduled');
                          if (!postScheduledAt || new Date(postScheduledAt).getTime() <= Date.now()) {
                            setPostScheduledAt(new Date(Date.now() + 86400000).toISOString());
                          }
                        }}
                        className={cn(
                          "py-1.5 px-1 rounded-lg text-[9px] font-black cursor-pointer transition-all",
                          postPublishMode === 'scheduled' ? "bg-indigo-600 text-white shadow-xs" : "text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                        )}
                      >
                        ⏰ Schedule Future
                      </button>

                      <button
                        type="button"
                        onClick={() => setPostPublishMode('draft')}
                        className={cn(
                          "py-1.5 px-1 rounded-lg text-[9px] font-black cursor-pointer transition-all",
                          postPublishMode === 'draft' ? "bg-amber-600 text-white shadow-xs" : "text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                        )}
                      >
                        🟡 Draft
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[8px] font-black uppercase text-stone-600 dark:text-stone-400 font-mono flex items-center gap-1">
                          <Calendar size={10} className="text-amber-700 dark:text-amber-400" />
                          <span>Publish Date & Time</span>
                        </label>
                        <span className="text-[8px] font-mono text-amber-800 dark:text-amber-300 font-bold">
                          {postScheduledAt ? formatScheduledDateTime(postScheduledAt) : 'Current Time'}
                        </span>
                      </div>
                      <input
                        type="datetime-local"
                        value={toDatetimeLocalString(postScheduledAt || new Date())}
                        onChange={(e) => {
                          const val = e.target.value;
                          const d = new Date(val);
                          if (!isNaN(d.getTime())) {
                            setPostScheduledAt(d.toISOString());
                            if (d.getTime() > Date.now()) {
                              setPostPublishMode('scheduled');
                            }
                          }
                        }}
                        className="w-full bg-white dark:bg-stone-900 border border-amber-200 dark:border-amber-800/60 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    {/* Quick Presets */}
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPostScheduledAt(new Date().toISOString());
                          setPostPublishMode('published');
                        }}
                        className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-750 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 cursor-pointer"
                      >
                        ⚡ Publish Now
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPostScheduledAt(new Date(Date.now() + 86400000).toISOString());
                          setPostPublishMode('scheduled');
                        }}
                        className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-100/70 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900 cursor-pointer"
                      >
                        ⏰ Tomorrow (+1D)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPostScheduledAt(new Date(Date.now() - 30 * 86400000).toISOString());
                          setPostPublishMode('published');
                        }}
                        className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-100/70 dark:bg-purple-950/60 text-purple-900 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900 cursor-pointer"
                      >
                        📜 Backdate (-1M)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setBuilderModal({ type: null })}
                  className="bg-gray-50 dark:bg-stone-800 hover:bg-gray-100 dark:hover:bg-stone-700 border border-gray-200 dark:border-stone-700 text-gray-750 dark:text-stone-300 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {builderModal.type === 'alert' ? "Dismiss" : "Cancel"}
                </button>
                {builderModal.type !== 'alert' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (builderModal.type === 'add-landing-page') {
                        confirmAddNewLandingPage();
                      } else if (builderModal.type === 'add-page') {
                        confirmAddNewPage(modalInputVal);
                      } else if (builderModal.type === 'add-post') {
                        confirmAddNewPost();
                      } else if (builderModal.type === 'delete-page') {
                        confirmRemovePage(builderModal.meta?.id || '');
                      } else if (builderModal.type === 'delete-post') {
                        confirmRemovePost(builderModal.meta?.id || '');
                      } else if (builderModal.type === 'delete-section') {
                        confirmRemoveWidget(builderModal.meta?.sectionId || '');
                      } else if (builderModal.type === 'reset-confirm') {
                        confirmResetToDefaults();
                      }
                    }}
                    disabled={
                      (builderModal.type === 'add-page' && !modalInputVal.trim()) || 
                      (builderModal.type === 'add-landing-page' && !landingPageName.trim()) ||
                      (builderModal.type === 'add-post' && !postTitle.trim())
                    }
                    className={cn(
                      "px-5 py-2.5 rounded-xl text-xs font-semibold hover:scale-[1.01] active:scale-95 transition-all cursor-pointer text-white",
                      builderModal.type === 'add-landing-page' ? "bg-indigo-600 hover:bg-indigo-700 font-bold shadow-md shadow-indigo-600/20" :
                      builderModal.type === 'add-page' ? "bg-teal-600 hover:bg-teal-700 font-bold" :
                      builderModal.type === 'add-post' ? "bg-amber-600 hover:bg-amber-700 font-bold" : "bg-red-650 hover:bg-red-700"
                    )}
                  >
                    {builderModal.type === 'add-landing-page' ? "Launch Landing Page" :
                     builderModal.type === 'add-page' ? "Create Custom Page" :
                     builderModal.type === 'add-post' ? "Publish Article" : "Confirm"}
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Universal Article Upload & Paste Modal */}
      <UploadArticleModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        initialTab={uploadModalInitialTab}
        onArticleImported={handleArticleUploaded}
        availableCategories={['TTRPG One-Shots', 'Guild Guides', 'Blacksmithing', 'Tavern Life', 'Quest Lore']}
      />

      {/* Change Post Cover Image Modal */}
      {showPostCoverModal && activePost && (
        <ChangeCoverImageModal
          isOpen={showPostCoverModal}
          onClose={() => setShowPostCoverModal(false)}
          post={activePost}
          customPages={pages}
          onCoverUpdated={(newUrl, updatedPost) => {
            setBlogPosts(prev => prev.map(p => p.id === updatedPost.id ? updatedPost : p));
          }}
        />
      )}

      {/* Paste Spark JSON Modal Overlay */}
      {showPasteJsonModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-amber-600/40 text-stone-100 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-amber-400" />
                <h3 className="text-sm font-black text-amber-200">Import Spark Article JSON</h3>
              </div>
              <button
                onClick={() => setShowPasteJsonModal(false)}
                className="text-stone-400 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <p className="text-xs text-stone-300 leading-relaxed">
                Paste JSON from Gemini Spark or Google Apps Script. Markdown formatting (headings, bold, lists, quotes) is auto-converted to styled HTML.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPastedJsonText(JSON.stringify({
                    title: "5 Legendary Maintenance Rituals for Heavyweight Apparel",
                    excerpt: "Keep your guild apparel battle-ready with these ancient washing and care secrets.",
                    category: "Guild Guides",
                    author: "Gemini Spark AI",
                    readTime: "4 min read",
                    coverImage: "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&q=80",
                    tags: ["Apparel Care", "Guild Lore", "Maintenance"],
                    sections: [
                      {
                        type: "hero",
                        title: "5 Legendary Maintenance Rituals for Heavyweight Apparel",
                        subtitle: "Keep your guild apparel battle-ready with these ancient washing and care secrets.",
                        imageUrl: "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&q=80",
                        backgroundColor: "#1E1B18",
                        textColor: "#FFFFFF"
                      },
                      {
                        type: "text",
                        title: "Chapter 1: Cold Water Incantation",
                        subtitle: "Preserving heavy fleece and insignia threadwork",
                        content: "Always turn your heavy fleece inside out before cold washing.\n\n> **Guild Master Tip:** Avoid abrasive powders to preserve rich garment dyes.\n\n### Core Care Rules:\n- Wash inside out in cold water\n- Air dry flat on standard racks\n- Store folded to maintain fleece shape"
                      },
                      {
                        type: "catalog",
                        title: "Featured Heavyweight Apparel",
                        subtitle: "Gear up for your next raid with our artisan fleece items",
                        curationMode: "all"
                      }
                    ]
                  }, null, 2));
                }}
                className="text-[10px] bg-stone-800 hover:bg-stone-700 text-amber-400 font-mono px-2.5 py-1 rounded-lg border border-amber-500/20 whitespace-nowrap cursor-pointer ml-2 transition-all"
              >
                Insert Sample JSON
              </button>
            </div>

            <textarea
              rows={8}
              value={pastedJsonText}
              onChange={(e) => setPastedJsonText(e.target.value)}
              placeholder='Paste JSON output here... e.g. {"title": "...", "excerpt": "...", "sections": [...] }'
              className="w-full bg-stone-950 border border-stone-700 rounded-xl p-3 text-xs text-amber-100 font-mono placeholder-stone-600 focus:outline-none focus:border-amber-500 resize-none"
            />

            <div className="flex gap-2 justify-end pt-2">
              <button
                onClick={() => setShowPasteJsonModal(false)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleImportSparkJson}
                disabled={!pastedJsonText.trim()}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 text-xs font-black rounded-xl transition-all cursor-pointer shadow-md flex items-center gap-1.5"
              >
                <Sparkles size={14} />
                <span>Import Draft to Website</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Master Article Library Modal */}
      {showArticleLibraryModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-hidden">
          <div className="bg-stone-900 border border-amber-600/40 text-stone-100 rounded-3xl max-w-6xl w-full h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            
            {/* Modal Header */}
            <div className="p-4 sm:p-6 bg-stone-950 border-b border-stone-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/20 border border-amber-500/30 rounded-2xl text-amber-400">
                  <BookOpen size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-black text-amber-100 font-heading">
                      Master Article Library
                    </h2>
                    <span className="text-xs font-mono font-bold bg-amber-500 text-stone-950 px-2.5 py-0.5 rounded-full">
                      {blogPosts.length} Articles Total
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Filter, search, toggle live status, or jump straight into editing any of your articles.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handlePublish}
                  disabled={isSaving}
                  className={cn(
                    "text-xs font-black px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow",
                    saveSuccess
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-600 hover:bg-amber-500 text-white"
                  )}
                  title="Publish live blog posts and store layout"
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Publishing...</span>
                    </>
                  ) : saveSuccess ? (
                    <>
                      <CheckCircle2 size={13} />
                      <span>Published!</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} />
                      <span>Publish Live</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowArticleLibraryModal(false);
                    setPostTitle('');
                    setPostExcerpt('');
                    setPostAuthor('');
                    setPostCoverImage('');
                    setBuilderModal({ type: 'add-post' });
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow"
                >
                  <Plus size={14} /> New Article
                </button>
                <button
                  onClick={() => {
                    setShowArticleLibraryModal(false);
                    setShowPasteJsonModal(true);
                  }}
                  className="bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-700 text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>📋 Paste JSON</span>
                </button>
                <button
                  onClick={() => setShowArticleLibraryModal(false)}
                  className="p-2 text-stone-400 hover:text-white bg-stone-800/80 hover:bg-stone-700 rounded-xl transition-colors cursor-pointer ml-1"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Filter and Control Bar */}
            <div className="p-4 bg-stone-900 border-b border-stone-800 grid grid-cols-1 md:grid-cols-12 gap-3 shrink-0">
              {/* Search */}
              <div className="md:col-span-4 relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={managerSearchTerm}
                  onChange={(e) => setManagerSearchTerm(e.target.value)}
                  placeholder="Search by title, author, category..."
                  className="w-full pl-9 pr-3 py-2 bg-stone-950 border border-stone-700 rounded-xl text-xs text-amber-100 placeholder-stone-600 focus:outline-none focus:border-amber-500 font-medium"
                />
              </div>

              {/* Category Filter */}
              <div className="md:col-span-3">
                <select
                  value={managerCategoryFilter}
                  onChange={(e) => setManagerCategoryFilter(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl p-2 text-xs font-bold text-stone-200 focus:outline-none focus:border-amber-500"
                >
                  <option value="all">All Categories</option>
                  {availableCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div className="md:col-span-2">
                <select
                  value={managerStatusFilter}
                  onChange={(e) => setManagerStatusFilter(e.target.value as any)}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl p-2 text-xs font-bold text-stone-200 focus:outline-none focus:border-amber-500"
                >
                  <option value="all">All Statuses</option>
                  <option value="published">🟢 Live Only</option>
                  <option value="scheduled">⏰ Scheduled Only</option>
                  <option value="backdated">📜 Backdated Only</option>
                  <option value="draft">🟡 Drafts Only</option>
                </select>
              </div>

              {/* Sorting */}
              <div className="md:col-span-2">
                <select
                  value={managerSortOrder}
                  onChange={(e) => setManagerSortOrder(e.target.value as any)}
                  className="w-full bg-stone-950 border border-stone-700 rounded-xl p-2 text-xs font-bold text-stone-200 focus:outline-none focus:border-amber-500"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="title-asc">Title A-Z</option>
                  <option value="title-desc">Title Z-A</option>
                </select>
              </div>

              {/* Grid / Table View Switch */}
              <div className="md:col-span-1 flex items-center justify-end gap-1 bg-stone-950 border border-stone-800 rounded-xl p-1">
                <button
                  onClick={() => setManagerViewMode('grid')}
                  className={cn(
                    "p-1.5 rounded-lg text-xs transition-all cursor-pointer",
                    managerViewMode === 'grid' ? "bg-amber-500 text-stone-950 font-bold" : "text-stone-400 hover:text-white"
                  )}
                  title="Grid View"
                >
                  <Grid size={14} />
                </button>
                <button
                  onClick={() => setManagerViewMode('table')}
                  className={cn(
                    "p-1.5 rounded-lg text-xs transition-all cursor-pointer",
                    managerViewMode === 'table' ? "bg-amber-500 text-stone-950 font-bold" : "text-stone-400 hover:text-white"
                  )}
                  title="Table View"
                >
                  <List size={14} />
                </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-stone-900/50">
              {managerFilteredBlogPosts.length === 0 ? (
                <div className="h-64 border-2 border-dashed border-stone-800 rounded-2xl flex flex-col items-center justify-center text-center p-6 space-y-3">
                  <BookOpen size={36} className="text-stone-600" />
                  <p className="text-sm text-stone-400 font-medium">
                    No articles match your filters {managerSearchTerm && `("${managerSearchTerm}")`}.
                  </p>
                  <button
                    onClick={() => {
                      setManagerSearchTerm('');
                      setManagerCategoryFilter('all');
                      setManagerStatusFilter('all');
                    }}
                    className="text-xs bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : managerViewMode === 'grid' ? (
                /* GRID VIEW */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {managerFilteredBlogPosts.map(post => {
                    const isSelected = selectedBlogPostId === post.id;
                    return (
                      <div
                        key={post.id}
                        className={cn(
                          "bg-stone-950 border rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200 group hover:border-amber-500/50 hover:shadow-xl",
                          isSelected ? "border-amber-500 ring-2 ring-amber-500/20" : "border-stone-800"
                        )}
                      >
                        {/* Cover Image & Status Pill */}
                        <div className="relative h-36 bg-stone-900 overflow-hidden">
                          <img
                            src={post.coverImage || "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800&q=80"}
                            alt={post.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-80 group-hover:opacity-100"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/20 to-transparent" />
                          
                          <div className="absolute top-2.5 left-2.5">
                            <span className="text-[9px] font-mono font-black uppercase bg-stone-900/90 backdrop-blur-md text-amber-300 px-2 py-0.5 rounded-md border border-amber-500/30">
                              {post.category || 'Guild Guides'}
                            </span>
                          </div>

                          <div className="absolute top-2.5 right-2.5">
                            {(() => {
                              const timing = getArticleTimingStatus(post);
                              return (
                                <span className={cn(
                                  "text-[9px] font-mono font-black uppercase px-2 py-0.5 rounded-md backdrop-blur-md border transition-all flex items-center gap-1 shadow-sm",
                                  timing.badgeClass
                                )}>
                                  {timing.label === 'Scheduled' && '⏰ Scheduled'}
                                  {timing.label === 'Backdated' && '📜 Backdated'}
                                  {timing.label === 'Live' && '🟢 Live'}
                                  {timing.label === 'Draft' && '🟡 Draft'}
                                </span>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Title & Excerpt */}
                        <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                          <div>
                            <h3 className="text-sm font-bold text-stone-100 line-clamp-2 leading-snug font-heading group-hover:text-amber-200 transition-colors">
                              {post.title}
                            </h3>
                            <p className="text-xs text-stone-400 line-clamp-2 mt-1.5 leading-relaxed">
                              {post.excerpt || 'No summary excerpt provided.'}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-stone-800/80 flex items-center justify-between text-[10px] text-stone-400 font-mono">
                            <span>{post.author || 'Guild Scribe'}</span>
                            <span>{post.date || 'Recent'}</span>
                          </div>
                        </div>

                        {/* Card Actions */}
                        <div className="p-3 bg-stone-900/80 border-t border-stone-800/80 flex items-center justify-between gap-2">
                          <button
                            onClick={() => {
                              setSelectedBlogPostId(post.id);
                              setSelectedWidgetId(null);
                              setShowArticleLibraryModal(false);
                            }}
                            className={cn(
                              "flex-1 py-1.5 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-sm",
                              isSelected
                                ? "bg-amber-500 text-stone-950"
                                : "bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-stone-950 border border-amber-500/30"
                            )}
                          >
                            <Pencil size={12} />
                            <span>{isSelected ? "Currently Editing" : "Edit Article"}</span>
                          </button>

                          <button
                            onClick={() => setBuilderModal({ type: 'delete-post', meta: { id: post.id, title: post.title } })}
                            className="p-1.5 text-stone-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer border border-stone-800 hover:border-red-500/30"
                            title="Delete Article"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* TABLE VIEW */
                <div className="bg-stone-950 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-stone-300 border-collapse">
                      <thead className="bg-stone-900/90 text-stone-400 uppercase font-mono text-[10px] border-b border-stone-800 tracking-wider">
                        <tr>
                          <th className="py-3 px-4">Title & Excerpt</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Publish Date</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-800/80">
                        {managerFilteredBlogPosts.map(post => {
                          const isSelected = selectedBlogPostId === post.id;
                          const timing = getArticleTimingStatus(post);
                          return (
                            <tr
                              key={post.id}
                              className={cn(
                                "hover:bg-stone-900/60 transition-colors group",
                                isSelected && "bg-amber-500/10"
                              )}
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex flex-col max-w-md">
                                  <span className="font-bold text-stone-100 group-hover:text-amber-200 transition-colors line-clamp-1 text-xs">
                                    {post.title}
                                  </span>
                                  <span className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">
                                    {post.excerpt || 'No excerpt'}
                                  </span>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBlogPosts(prev => prev.map(p => {
                                      if (p.id === post.id) {
                                        const newStatus = p.status === 'published' ? 'draft' : 'published';
                                        const updatedPost = {
                                          ...p,
                                          status: newStatus as 'draft' | 'published',
                                          updatedAt: new Date().toISOString()
                                        };
                                        savePostPermanently(updatedPost, pages);
                                        if (isAdmin) {
                                          sanitizePostForFirestore(updatedPost).then(sanitized => {
                                            setDoc(doc(db, 'posts', updatedPost.id), sanitized, { merge: true }).catch(() => {});
                                          });
                                        }
                                        return updatedPost;
                                      }
                                      return p;
                                    }));
                                  }}
                                  className={cn(
                                    "text-[9px] font-mono font-black uppercase px-2.5 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 shadow-xs hover:scale-105",
                                    timing.badgeClass
                                  )}
                                  title="Click to toggle status (Draft <-> Live)"
                                >
                                  {timing.label === 'Scheduled' && '⏰ Scheduled'}
                                  {timing.label === 'Backdated' && '📜 Backdated'}
                                  {timing.label === 'Live' && '🟢 Live'}
                                  {timing.label === 'Draft' && '🟡 Draft'}
                                </button>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap text-stone-300 font-mono text-[11px]">
                                <div className="font-bold">{post.scheduledAt ? formatScheduledDate(post.scheduledAt) : (post.date || 'Recent')}</div>
                                <div className="text-[9px] text-stone-500">{post.author || 'Guild Scribe'}</div>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="text-[10px] font-mono font-semibold bg-stone-900 text-stone-300 px-2 py-0.5 rounded-md border border-stone-800">
                                  {post.category || 'Guild Guides'}
                                </span>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setSelectedBlogPostId(post.id);
                                      setSelectedWidgetId(null);
                                      setShowArticleLibraryModal(false);
                                    }}
                                    className={cn(
                                      "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1",
                                      isSelected
                                        ? "bg-amber-500 text-stone-950 font-black"
                                        : "bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-stone-200 border border-stone-700"
                                    )}
                                  >
                                    <Pencil size={12} />
                                    <span>{isSelected ? "Editing" : "Edit"}</span>
                                  </button>

                                  <button
                                    onClick={() => setBuilderModal({ type: 'delete-post', meta: { id: post.id, title: post.title } })}
                                    className="p-1.5 text-stone-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer border border-stone-800 hover:border-red-500/30"
                                    title="Delete Article"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Bar */}
            <div className="p-3 bg-stone-950 border-t border-stone-800 text-xs text-stone-400 flex items-center justify-between font-mono shrink-0">
              <span>Showing {managerFilteredBlogPosts.length} of {blogPosts.length} articles</span>
              <span className="text-[10px] text-stone-500">Tip: Click 'Edit' to jump directly into the builder canvas.</span>
            </div>
          </div>
        </div>
      )}

      {/* Guild AI Page Architect Modal */}
      <AdminAiPageArchitectModal
        isOpen={showAiArchitectModal}
        onClose={() => setShowAiArchitectModal(false)}
        currentPage={activePage}
        onApplyGeneratedPage={handleApplyGeneratedPage}
      />

      {/* AI Page Architect Success Notification Toast */}
      {aiNoticeMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-stone-900/95 text-stone-100 border border-amber-500/80 px-4 py-3 rounded-2xl shadow-2xl backdrop-blur-md flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5 duration-300 ring-1 ring-amber-500/20">
          <Sparkles size={18} className="text-amber-400 shrink-0 animate-spin-slow" />
          <span className="text-xs font-bold text-amber-100">{aiNoticeMsg}</span>
          <button 
            type="button"
            onClick={() => setAiNoticeMsg(null)} 
            className="p-1 hover:bg-stone-800 rounded-lg text-stone-400 hover:text-white transition cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

    </div>
  );
}
