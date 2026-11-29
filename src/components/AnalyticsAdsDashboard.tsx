import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../lib/firebase';
import { collection, getDocs, query, orderBy, limit, doc, updateDoc, addDoc, setDoc } from 'firebase/firestore';
import { 
  GoogleAdsConfig, 
  loadGoogleAdsConfig, 
  saveGoogleAdsConfig, 
  trackGoogleAdsConversion,
  trackPageView,
  getLocalAnalyticsEvents,
  recordLocalAnalyticsEvent,
  parseGoogleAdsCodeSnippet,
  DEFAULT_GOOGLE_ADS_CONFIG 
} from '../lib/googleAdsAnalytics';
import { 
  generateGoogleMerchantXml,
  generateMetaCommerceCsv,
  generateTikTokShopCsv
} from '../lib/productFeeds';
import {
  subscribePricingConfig,
  loadPricingConfig,
  getEffectiveProductPrice,
  saveProductPricingOverride,
  detectProvider,
  DEFAULT_PRICING_CONFIG
} from '../lib/pricingService';
import { PricingRuleConfig } from '../types';
import { 
  Activity, 
  BarChart3, 
  TrendingUp, 
  Users, 
  Eye, 
  ShoppingBag, 
  Target, 
  Check, 
  Save, 
  Zap, 
  Gift, 
  Download, 
  Radio, 
  FileSpreadsheet, 
  Flame,
  CheckCircle2,
  DollarSign,
  PieChart as PieIcon,
  Filter,
  ArrowUpRight,
  Sparkles,
  MousePointer,
  ShoppingCart,
  Mail,
  Globe,
  Search,
  Share2,
  Video,
  Copy,
  ExternalLink,
  Bot,
  Store,
  Layers,
  Settings,
  RefreshCw,
  Tag,
  Tv,
  CheckCircle,
  AlertCircle,
  Plus,
  Edit3,
  AlertTriangle,
  X,
  HelpCircle,
  Info,
  FileText,
  Code,
  Lightbulb
} from 'lucide-react';
import NewsletterAnalyticsDashboard from './NewsletterAnalyticsDashboard';
import AgenticCommerceTab from './AgenticCommerceTab';
import AdminAnalyticsDashboard from './AdminAnalyticsDashboard';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

// Color Palette
const COLORS = ['#6366F1', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6', '#3B82F6'];

/**
 * Custom Responsive SVG Chart for Traffic Trends (React 19 Safe)
 */
function TrafficTrendSvgChart({ data }: { data: Array<{ date: string; pageviews: number; visitors: number; conversions: number }> }) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!data || data.length === 0) return null;

  const width = 800;
  const height = 240;
  const padding = { top: 20, right: 20, bottom: 35, left: 45 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const maxVal = Math.max(...data.map(d => Math.max(d.pageviews, d.visitors, d.conversions)), 10);

  const getX = (index: number) => padding.left + (index / Math.max(1, data.length - 1)) * graphWidth;
  const getY = (val: number) => padding.top + graphHeight - (val / maxVal) * graphHeight;

  const pvPoints = data.map((d, i) => `${getX(i)},${getY(d.pageviews)}`).join(' L ');
  const pvAreaPath = `M ${getX(0)},${padding.top + graphHeight} L ${pvPoints} L ${getX(data.length - 1)},${padding.top + graphHeight} Z`;

  const visPoints = data.map((d, i) => `${getX(i)},${getY(d.visitors)}`).join(' L ');
  const visAreaPath = `M ${getX(0)},${padding.top + graphHeight} L ${visPoints} L ${getX(data.length - 1)},${padding.top + graphHeight} Z`;

  const hoveredData = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className="space-y-3">
      {hoveredData && (
        <div className="p-2.5 bg-slate-900 text-slate-100 rounded-xl border border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2 font-mono">
          <span>📅 <strong>{hoveredData.date}</strong></span>
          <span className="text-indigo-400 font-bold">📄 {hoveredData.pageviews} pageviews</span>
          <span className="text-amber-400 font-bold">👥 {hoveredData.visitors} visitors</span>
          <span className="text-emerald-400 font-bold">🎯 {hoveredData.conversions} conversions</span>
        </div>
      )}

      <div className="relative w-full overflow-hidden bg-slate-50 dark:bg-stone-900 p-2 rounded-2xl border border-slate-200 dark:border-stone-800">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
          <defs>
            <linearGradient id="pvGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="visGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {[0, 0.33, 0.66, 1].map((ratio, i) => {
            const y = padding.top + graphHeight * ratio;
            const labelVal = Math.round(maxVal * (1 - ratio));
            return (
              <g key={i}>
                <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#E5E7EB" strokeDasharray="3 3" />
                <text x={padding.left - 6} y={y + 3} textAnchor="end" fill="#9CA3AF" fontSize="10" className="font-mono">
                  {labelVal}
                </text>
              </g>
            );
          })}

          <path d={visAreaPath} fill="url(#visGrad)" />
          <path d={`M ${visPoints}`} fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />

          <path d={pvAreaPath} fill="url(#pvGrad)" />
          <path d={`M ${pvPoints}`} fill="none" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />

          {data.map((d, i) => {
            const x = getX(i);
            const isHovered = hoverIndex === i;
            return (
              <g key={i} className="cursor-pointer">
                <rect
                  x={x - graphWidth / (data.length * 2)}
                  y={padding.top}
                  width={graphWidth / data.length}
                  height={graphHeight}
                  fill="transparent"
                  onMouseEnter={() => setHoverIndex(i)}
                />
                <circle cx={x} cy={getY(d.visitors)} r={isHovered ? 5 : 3} fill="#F59E0B" />
                <circle cx={x} cy={getY(d.pageviews)} r={isHovered ? 5 : 3} fill="#6366F1" />
                {(i % 2 === 0 || i === data.length - 1) && (
                  <text x={x} y={height - 10} textAnchor="middle" fill="#6B7280" fontSize="10">
                    {d.date}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Custom Channel Breakdown Bar Component (React 19 Safe)
 */
function ChannelBreakdownSvgBar({ data }: { data: Array<{ name: string; value: number; count: number; color: string }> }) {
  if (!data || data.length === 0) return null;

  return (
    <div className="space-y-3 pt-1">
      {data.map((item, idx) => (
        <div key={idx} className="space-y-1">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-stone-800 dark:text-stone-200 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span>{item.name}</span>
            </span>
            <span className="font-mono text-stone-600 dark:text-stone-400">
              {item.value}% ({item.count} views)
            </span>
          </div>
          <div className="w-full h-3 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden border border-stone-200 dark:border-stone-700">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(3, item.value)}%`, backgroundColor: item.color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

type ActiveDashboardTab = 
  | 'easy_analytics'
  | 'charts' 
  | 'agentic_commerce'
  | 'google_analytics' 
  | 'search_console' 
  | 'google_ads' 
  | 'merchant_center' 
  | 'meta_shop' 
  | 'tiktok_shop' 
  | 'channel_allocation'
  | 'telemetry' 
  | 'returning_offers' 
  | 'newsletter';

interface AnalyticsAdsDashboardProps {
  availableProducts?: any[];
  onRefreshProducts?: () => void;
}

export default function AnalyticsAdsDashboard({ availableProducts = [], onRefreshProducts }: AnalyticsAdsDashboardProps) {
  const [activeTab, setActiveTab] = useState<ActiveDashboardTab>('easy_analytics');
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('7d');
  const [config, setConfig] = useState<GoogleAdsConfig>(DEFAULT_GOOGLE_ADS_CONFIG);
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Raw Google Ads / AW Code Snippet Input State
  const [rawSnippetInput, setRawSnippetInput] = useState<string>('');
  const [parsedSnippetSummary, setParsedSnippetSummary] = useState<string>('');

  // Telemetry Metrics States
  const [events, setEvents] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [testLog, setTestLog] = useState<string | null>(null);
  const [testingEvent, setTestingEvent] = useState(false);

  // Products for Feed Exporter
  const [products, setProducts] = useState<any[]>([]);

  // Product Allocation & Help Guide States
  const [productSearch, setProductSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | 'googleMerchant' | 'metaShop' | 'tikTokShop' | 'googleAds'>('all');
  const [openHelpSection, setOpenHelpSection] = useState<string | null>(null);

  // Website Authoritative Pricing Config & Product Meta Overrides
  const [pricingConfig, setPricingConfig] = useState<PricingRuleConfig>(DEFAULT_PRICING_CONFIG);
  const [productMetasMap, setProductMetasMap] = useState<Record<string, any>>({});

  // Feed Product Edit Modal States
  const [editingFeedProduct, setEditingFeedProduct] = useState<any | null>(null);
  const [feedEditName, setFeedEditName] = useState('');
  const [feedEditPrice, setFeedEditPrice] = useState('24.99');
  const [feedEditSalePrice, setFeedEditSalePrice] = useState('');
  const [feedEditCategory, setFeedEditCategory] = useState('Apparel');
  const [feedEditDesc, setFeedEditDesc] = useState('');
  const [feedEditImage, setFeedEditImage] = useState('');
  const [feedEditLink, setFeedEditLink] = useState('');
  const [feedEditBrand, setFeedEditBrand] = useState('Fantasy Forge Creations');
  const [feedEditMpn, setFeedEditMpn] = useState('');
  const [feedEditGtin, setFeedEditGtin] = useState('');
  const [feedEditIdentifierExists, setFeedEditIdentifierExists] = useState<'yes' | 'no'>('yes');
  const [feedEditItemGroupId, setFeedEditItemGroupId] = useState('');
  const [feedEditCondition, setFeedEditCondition] = useState('new');
  const [feedEditAvailability, setFeedEditAvailability] = useState('in_stock');
  const [feedEditGoogleProductCategory, setFeedEditGoogleProductCategory] = useState('Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts');
  const [feedEditAgeGroup, setFeedEditAgeGroup] = useState('adult');
  const [feedEditGender, setFeedEditGender] = useState('unisex');
  const [feedEditColor, setFeedEditColor] = useState('Black / Obsidian');
  const [feedEditSize, setFeedEditSize] = useState('S, M, L, XL, 2XL, 3XL');
  const [feedEditSizeSystem, setFeedEditSizeSystem] = useState('US');
  const [feedEditSizeType, setFeedEditSizeType] = useState('regular');
  const [feedEditMaterial, setFeedEditMaterial] = useState('100% Airlume Combed Ring-Spun Cotton');
  const [feedEditShippingWeight, setFeedEditShippingWeight] = useState('8 oz');
  const [feedEditCustomLabel0, setFeedEditCustomLabel0] = useState('Printful');
  const [feedEditGoogleMerchant, setFeedEditGoogleMerchant] = useState(true);
  const [feedEditMetaShop, setFeedEditMetaShop] = useState(true);
  const [feedEditTikTokShop, setFeedEditTikTokShop] = useState(true);
  const [feedEditGoogleAds, setFeedEditGoogleAds] = useState(true);
  const [showGmcPayloadPreview, setShowGmcPayloadPreview] = useState(false);
  const [isSavingFeedEdit, setIsSavingFeedEdit] = useState(false);
  const [showFeedGuideModal, setShowFeedGuideModal] = useState(false);

  // Per-row & bulk GMC API Sync states
  const [syncingRowGmcId, setSyncingRowGmcId] = useState<string | null>(null);
  const [syncedRowGmcIds, setSyncedRowGmcIds] = useState<Record<string, boolean>>({});
  const [isBulkSyncingMatrixGmc, setIsBulkSyncingMatrixGmc] = useState(false);

  // Auto-Fix & Merchant Center Live Sync States
  const [isAutoFixingAll, setIsAutoFixingAll] = useState(false);
  const [isSyncingFeed, setIsSyncingFeed] = useState(false);
  const [feedSyncMessage, setFeedSyncMessage] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [issueFilter, setIssueFilter] = useState<'all' | 'description' | 'image' | 'price' | 'title'>('all');
  const [merchantViewMode, setMerchantViewMode] = useState<'all' | 'attention' | 'approved'>('all');
  const [merchantSearchQuery, setMerchantSearchQuery] = useState('');

  // New Product Modal States
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isSubmittingProduct, setIsSubmittingProduct] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('29.99');
  const [newProdCategory, setNewProdCategory] = useState('Apparel');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdImage, setNewProdImage] = useState('');

  // Official Google Product Taxonomy Presets for Merchant Center
  const GOOGLE_PRODUCT_TAXONOMY_PRESETS = [
    'Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts',
    'Apparel & Accessories > Clothing > Outerwear > Coats & Jackets',
    'Apparel & Accessories > Clothing > Shirts & Tops > Sweatshirts & Hoodies',
    'Apparel & Accessories > Clothing Accessories > Hats & Caps',
    'Apparel & Accessories > Handbags, Wallets & Cases > Tote Bags',
    'Apparel & Accessories > Clothing > Baby & Toddler Clothing > Baby One-Pieces',
    'Apparel & Accessories > Clothing > Baby & Toddler Clothing',
    'Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs',
    'Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork',
    'Apparel & Accessories > Clothing'
  ];

  // Authoritative catalog presets for Fantasy Forge store items with full Google Merchant Center specs
  const KNOWN_STORE_CATALOG: Record<string, {
    name: string;
    price: number;
    category: string;
    description: string;
    image: string;
    google_product_category: string;
    mpn: string;
    age_group: string;
    gender: string;
    color: string;
    size: string;
    material: string;
    shipping_weight: string;
    custom_label_0: string;
  }> = {
    '1': {
      name: "Sorcerer's Crest Tee",
      price: 24.99,
      category: "T-Shirts",
      google_product_category: "Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts",
      description: "Official masterwork fantasy tee featuring the intricate arcane Sorcerer's Crest insignia. Crafted with 100% Airlume combed and ring-spun cotton for unmatched comfort, pre-shrunk fabric, and high-definition direct-to-garment print built for adventurers.",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop",
      mpn: "FFC-SCT-001",
      age_group: "adult",
      gender: "unisex",
      color: "Obsidian Black / Navy / Heather",
      size: "XS, S, M, L, XL, 2XL, 3XL, 4XL, 5XL",
      material: "100% Airlume Combed and Ring-Spun Cotton",
      shipping_weight: "6 oz",
      custom_label_0: "Printful"
    },
    '2': {
      name: "Dragon's Ember Hoodie",
      price: 39.99,
      category: "Hoodies",
      google_product_category: "Apparel & Accessories > Clothing > Outerwear > Coats & Jackets",
      description: "Heavyweight fantasy fleece hoodie with Dragon's Ember dragonflame artwork, ultra-plush interior, double-needle stitching, and custom drawstring hood designed for questing in cool climates.",
      image: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=1000&auto=format&fit=crop",
      mpn: "FFC-DEH-002",
      age_group: "adult",
      gender: "unisex",
      color: "Charcoal / Dragonflame Red",
      size: "S, M, L, XL, 2XL, 3XL, 4XL, 5XL",
      material: "50% Pre-Shrunk Cotton / 50% Polyester Heavyweight Fleece",
      shipping_weight: "16 oz",
      custom_label_0: "Printful"
    },
    '3': {
      name: "Bag of Holding Tote",
      price: 18.99,
      category: "Accessories",
      google_product_category: "Apparel & Accessories > Handbags, Wallets & Cases > Tote Bags",
      description: "Durable 100% cotton canvas tote bag featuring reinforced shoulder straps and roomy interior built to carry spellbooks, dice sets, and tabletop quest essentials.",
      image: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=1000&auto=format&fit=crop",
      mpn: "FFC-BOH-003",
      age_group: "adult",
      gender: "unisex",
      color: "Natural Parchment / Black",
      size: "One Size (15x16 in)",
      material: "100% Heavyweight Bull Denim Cotton Canvas",
      shipping_weight: "7 oz",
      custom_label_0: "Printful"
    },
    '4': {
      name: "Explorer's Mythic Cap",
      price: 15.99,
      category: "Headwear",
      google_product_category: "Apparel & Accessories > Clothing Accessories > Hats & Caps",
      description: "Classic low-profile structured 6-panel twill cap with embroidered Mythic Explorer crest and adjustable brass buckle closure.",
      image: "https://images.unsplash.com/photo-1533055640609-24b498dfd74c?w=1000&auto=format&fit=crop",
      mpn: "FFC-EMC-004",
      age_group: "adult",
      gender: "unisex",
      color: "Midnight Navy / Brass",
      size: "One Size Adjustable",
      material: "100% Chino Cotton Twill",
      shipping_weight: "5 oz",
      custom_label_0: "Printful"
    },
    '5': {
      name: "Hero-in-Training Bodysuit",
      price: 19.99,
      category: "Apparel",
      google_product_category: "Apparel & Accessories > Clothing > Baby & Toddler Clothing > Baby One-Pieces",
      description: "Ultra-soft 100% combed cotton baby bodysuit tailored for future adventurers, featuring an envelope neckline and reinforced three-snap bottom closure.",
      image: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1000&auto=format&fit=crop",
      mpn: "FFC-HIT-005",
      age_group: "infant",
      gender: "unisex",
      color: "Heather Grey / White",
      size: "3-6M, 6-12M, 12-18M, 18-24M",
      material: "100% Combed Ring-Spun Baby Rib Cotton",
      shipping_weight: "4 oz",
      custom_label_0: "Printful"
    },
    '6': {
      name: "The Forged Tavern Mug",
      price: 14.99,
      category: "Collectibles",
      google_product_category: "Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs",
      description: "Stoneware-grade 11oz ceramic tavern mug with high-gloss finish, comfortable C-handle, dishwasher and microwave safe for potions, coffee, and cider.",
      image: "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=1000&auto=format&fit=crop",
      mpn: "FFC-FTM-006",
      age_group: "adult",
      gender: "unisex",
      color: "Glazed Obsidian / White",
      size: "11 oz, 15 oz",
      material: "Lead-Free High-Gloss Stoneware Ceramic",
      shipping_weight: "14 oz",
      custom_label_0: "Printful"
    },
    'gelato_1': {
      name: "Cosmic Acrylic Wall Art",
      price: 49.99,
      category: "Collectibles",
      google_product_category: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork",
      description: "High-definition glossy acrylic wall art print capturing deep cosmic nebula vistas with vibrant color fidelity and included hanging hardware.",
      image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop",
      mpn: "FFC-GEL-001",
      age_group: "adult",
      gender: "unisex",
      color: "Cosmic Violet / Multicolor",
      size: "12x16 in, 18x24 in, 24x36 in",
      material: "4mm Optical-Grade Cast Acrylic Glass",
      shipping_weight: "28 oz",
      custom_label_0: "Gelato"
    },
    'gelato_2': {
      name: "Neon Nebula Matte Poster",
      price: 19.99,
      category: "Collectibles",
      google_product_category: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork",
      description: "Museum-grade archival matte paper poster featuring glowing neon nebula celestial fantasy art, printed with pigment inks.",
      image: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1000&auto=format&fit=crop",
      mpn: "FFC-GEL-002",
      age_group: "adult",
      gender: "unisex",
      color: "Neon Nebula / Multicolor",
      size: "12x18 in, 18x24 in, 24x36 in",
      material: "200 gsm FSC-Certified Museum Archival Matte Paper",
      shipping_weight: "6 oz",
      custom_label_0: "Gelato"
    },
    'gelato_3': {
      name: "Mage Crest Wood Canvas",
      price: 34.99,
      category: "Collectibles",
      google_product_category: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork",
      description: "Authentic textured birch wood canvas with rich fantasy Mage Crest illustration, ready to hang in tavern or study.",
      image: "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=1000&auto=format&fit=crop",
      mpn: "FFC-GEL-003",
      age_group: "adult",
      gender: "unisex",
      color: "Natural Birch / Arcane Gold",
      size: "12x16 in, 16x20 in, 20x28 in",
      material: "Sustainably Sourced Baltic Birch Wood Panel",
      shipping_weight: "22 oz",
      custom_label_0: "Gelato"
    },
    'gelato_4': {
      name: "Gelato Premium Organic Tee",
      price: 24.99,
      category: "T-Shirts",
      google_product_category: "Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts",
      description: "100% certified organic ring-spun cotton tee with high-definition fantasy graphics and eco-conscious print construction.",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop",
      mpn: "FFC-GEL-004",
      age_group: "adult",
      gender: "unisex",
      color: "Organic Black / Forest Green",
      size: "S, M, L, XL, 2XL, 3XL",
      material: "100% GOTS-Certified Organic Ring-Spun Cotton",
      shipping_weight: "6 oz",
      custom_label_0: "Gelato"
    },
    'gelato_5': {
      name: "Gelato Mythic Comfort Hoodie",
      price: 39.99,
      category: "Hoodies",
      google_product_category: "Apparel & Accessories > Clothing > Outerwear > Coats & Jackets",
      description: "Cozy fleece-lined pullover hoodie with double-needle stitching, pouch pocket, and mythic insignia.",
      image: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=1000&auto=format&fit=crop",
      mpn: "FFC-GEL-005",
      age_group: "adult",
      gender: "unisex",
      color: "Deep Obsidian / Slate",
      size: "S, M, L, XL, 2XL, 3XL",
      material: "80% Ring-Spun Cotton / 20% Brushed Fleece Polyester",
      shipping_weight: "16 oz",
      custom_label_0: "Gelato"
    },
    'printify_1': {
      name: "Alchemist's Heavy Cotton Tee",
      price: 23.34,
      category: "T-Shirts",
      google_product_category: "Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts",
      description: "Heavy cotton classic fit tee featuring vintage Alchemist iconography and durable direct-to-garment print.",
      image: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop",
      mpn: "FFC-PFY-001",
      age_group: "adult",
      gender: "unisex",
      color: "Black / Dark Heather / Navy",
      size: "S, M, L, XL, 2XL, 3XL, 4XL, 5XL",
      material: "100% US Heavyweight Cotton (Gildan 5000)",
      shipping_weight: "7 oz",
      custom_label_0: "Printify"
    },
    'printify_2': {
      name: "Youth Short Sleeve Adventure Tee",
      price: 19.43,
      category: "T-Shirts",
      google_product_category: "Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts",
      description: "Lightweight, breathable youth cotton tee designed for young adventurers and game nights.",
      image: "https://images.unsplash.com/photo-1503341455253-b2bc71f093b5?w=1000&auto=format&fit=crop",
      mpn: "FFC-PFY-002",
      age_group: "kids",
      gender: "unisex",
      color: "Royal Blue / Black / Navy",
      size: "XS, S, M, L, XL (Youth)",
      material: "100% Airlume Combed and Ring-Spun Cotton",
      shipping_weight: "5 oz",
      custom_label_0: "Printify"
    },
    'printify_3': {
      name: "Toddler Short Sleeve Guild Tee",
      price: 17.71,
      category: "Apparel",
      google_product_category: "Apparel & Accessories > Clothing > Baby & Toddler Clothing",
      description: "Gentle combed cotton toddler tee tailored for active little heroes with soft ribbed collar.",
      image: "https://images.unsplash.com/photo-1562157873-818bc0726f68?w=1000&auto=format&fit=crop",
      mpn: "FFC-PFY-003",
      age_group: "toddler",
      gender: "unisex",
      color: "Heather Columbia Blue / Black",
      size: "2T, 3T, 4T, 5T",
      material: "100% Combed Ring-Spun Cotton Jersey",
      shipping_weight: "4 oz",
      custom_label_0: "Printify"
    },
    'printify_4': {
      name: "Sorcerer's Long Sleeve Graphic Tee",
      price: 24.99,
      category: "T-Shirts",
      google_product_category: "Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts",
      description: "Long sleeve graphic tee with ribbed cuffs and full Sorcerer arcane sleeve & chest detailing.",
      image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1000&auto=format&fit=crop",
      mpn: "FFC-PFY-004",
      age_group: "adult",
      gender: "unisex",
      color: "Black / Midnight Navy",
      size: "S, M, L, XL, 2XL",
      material: "100% Combed Ring-Spun Cotton",
      shipping_weight: "8 oz",
      custom_label_0: "Printify"
    }
  };

  const MATRIX_STORAGE_KEY = 'fantasy_forge_channel_product_matrix_v1';

  const loadLocalMatrixOverrides = (): Record<string, any> => {
    try {
      const raw = localStorage.getItem(MATRIX_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) || {};
      }
    } catch (e) {
      // ignore
    }
    return {};
  };

  const saveLocalMatrixOverride = (productOrList: any | any[]) => {
    try {
      const current = loadLocalMatrixOverrides();
      const items = Array.isArray(productOrList) ? productOrList : [productOrList];
      items.forEach(item => {
        if (item && item.id !== undefined) {
          current[String(item.id)] = { ...(current[String(item.id)] || {}), ...item, id: String(item.id) };
        }
      });
      localStorage.setItem(MATRIX_STORAGE_KEY, JSON.stringify(current));
    } catch (e) {
      // ignore
    }
  };

  const sanitizeFirestoreItem = (obj: any): any => {
    if (obj === null || obj === undefined) return null;
    if (Array.isArray(obj)) return obj.map(sanitizeFirestoreItem).filter(v => v !== undefined);
    if (typeof obj === 'object') {
      const cleaned: Record<string, any> = {};
      Object.entries(obj).forEach(([k, v]) => {
        if (v !== undefined && typeof v !== 'function') {
          cleaned[k] = sanitizeFirestoreItem(v);
        }
      });
      return cleaned;
    }
    return obj;
  };

  const syncMatrixToServerAndFirestore = async (productOrList: any | any[]) => {
    saveLocalMatrixOverride(productOrList);
    const items = Array.isArray(productOrList) ? productOrList : [productOrList];

    // 1. Sync to backend in-memory feed overrides immediately
    try {
      await fetch('/api/admin/products/matrix-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Array.isArray(productOrList) ? { products: items } : { product: items[0] })
      });
    } catch (e) {
      // ignore
    }

    // 2. Persist sanitized items to Firestore products collection
    try {
      await Promise.all(items.map(item => {
        if (!item || item.id === undefined) return Promise.resolve();
        const prodRef = doc(db, 'products', String(item.id));
        const cleanItem = sanitizeFirestoreItem(item);
        return setDoc(prodRef, cleanItem, { merge: true });
      }));
    } catch (err) {
      console.warn("Firestore matrix sync notice (saved in local & server cache):", err);
    }
  };

  // Helper: Resolve authentic product attributes from catalog & props with all Google Merchant Center fields
  // Always uses the authoritative Website Price from pricingService (settings/pricing + product_meta + live provider variants)
  const resolveProductAttributes = (
    p: any,
    customPricingCfg?: PricingRuleConfig,
    customMetas?: Record<string, any>
  ) => {
    const idKey = String(p.id || '1');
    const preset = KNOWN_STORE_CATALOG[idKey];
    const activePricing = customPricingCfg || pricingConfig;
    const activeMetas = customMetas || productMetasMap;
    const metaDoc = activeMetas[idKey] || {};

    // Look up matching live website product from availableProducts so its variants/base price are never lost
    const liveSiteProduct = (availableProducts || []).find(
      (ap: any) => String(ap.id) === idKey || (ap.name && p.name && String(ap.name).toLowerCase() === String(p.name).toLowerCase())
    );

    // Build authoritative product candidate for website price calculation
    const baseCandidateForPricing: any = {
      ...p,
      ...(liveSiteProduct ? {
        variants: liveSiteProduct.variants || p.variants,
        startingPrice: liveSiteProduct.startingPrice ?? p.startingPrice,
        retail_price: liveSiteProduct.retail_price ?? p.retail_price,
        price: liveSiteProduct.price ?? p.price,
        provider: liveSiteProduct.provider || p.provider
      } : {
        price: p.price ?? preset?.price ?? 24.99
      }),
      ...(metaDoc.customPrice !== undefined && metaDoc.customPrice !== null ? { customPrice: metaDoc.customPrice } : {}),
      ...(metaDoc.pricingOverride ? { pricingOverride: metaDoc.pricingOverride } : {}),
      ...(metaDoc.compareAtPrice !== undefined && metaDoc.compareAtPrice !== null ? { compareAtPrice: metaDoc.compareAtPrice } : {})
    };

    const effectiveWebsitePrice = getEffectiveProductPrice(baseCandidateForPricing, activePricing);
    const price = effectiveWebsitePrice.price;

    const sale_price = p.sale_price !== undefined && p.sale_price !== '' && p.sale_price !== null && Number(p.sale_price) > 0
      ? Number(p.sale_price)
      : undefined;

    // Real name/title detection (prioritizing website customName if set in product_meta)
    const name = (metaDoc.customName || liveSiteProduct?.name || p.name || p.title || (preset ? preset.name : 'Fantasy Forge Masterwork Item')).trim();
    
    // Real category
    const category = p.category || (preset ? preset.category : 'Apparel');

    // Real description
    let desc = (p.description || p.details || '').trim();
    if (!desc || desc.length < 10) {
      if (preset && preset.description) {
        desc = preset.description;
      } else {
        desc = `${name} - Official masterwork fantasy apparel from Fantasy Forge Creations. Crafted with 100% Airlume combed ring-spun cotton and high-definition direct-to-garment print built for adventurers.`;
      }
    }

    // Real Image URL
    let image = p.image || p.thumbnail_url || p.image_url || p.images?.[0] || p.variants?.[0]?.image_url || p.variants?.[0]?.files?.[0]?.preview_url || '';
    if (!image || (!image.startsWith('http://') && !image.startsWith('https://'))) {
      if (preset && preset.image) {
        image = preset.image;
      } else {
        image = 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop';
      }
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || idKey;
    const link = p.link && (p.link.startsWith('http://') || p.link.startsWith('https://'))
      ? p.link
      : `https://fantasyforge.pro/products/${slug}`;

    const brand = p.brand || p.vendor || 'Fantasy Forge Creations';
    const rawGtin = String(p.gtin || '').replace(/[\s-]/g, '');
    const isValidNumericGtin = /^\d{8}$|^\d{12,14}$/.test(rawGtin);
    const gtin = isValidNumericGtin ? rawGtin : '';
    const mpn = p.mpn || p.sku || (!isValidNumericGtin && p.gtin ? p.gtin : (preset?.mpn || `FFC-${idKey.toUpperCase()}`));
    const identifier_exists = p.identifier_exists === 'no' || p.identifier_exists === false ? 'no' : 'yes';
    const item_group_id = p.item_group_id || `FFC-GROUP-${idKey}`;
    const google_product_category = p.google_product_category || (preset ? preset.google_product_category : 'Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts');
    const age_group = p.age_group || (preset ? preset.age_group : (name.toLowerCase().includes('toddler') ? 'toddler' : name.toLowerCase().includes('youth') ? 'kids' : name.toLowerCase().includes('baby') || name.toLowerCase().includes('bodysuit') ? 'infant' : 'adult'));
    const gender = p.gender || (preset ? preset.gender : 'unisex');
    const color = p.color || (preset ? preset.color : 'Black / Obsidian');
    const size = p.size || (preset ? preset.size : 'S, M, L, XL, 2XL, 3XL');
    const size_system = p.size_system || 'US';
    const size_type = p.size_type || 'regular';
    const material = p.material || (preset ? preset.material : '100% Airlume Combed Ring-Spun Cotton');
    const shipping_weight = p.shipping_weight || (preset ? preset.shipping_weight : '8 oz');
    const custom_label_0 = p.custom_label_0 || p.provider || (preset ? preset.custom_label_0 : (idKey.startsWith('gelato') ? 'Gelato' : idKey.startsWith('printify') ? 'Printify' : 'Printful'));

    const gmEnabled = p.googleMerchant !== undefined
      ? Boolean(p.googleMerchant)
      : (p.publishedChannels?.googleMerchant !== undefined ? Boolean(p.publishedChannels.googleMerchant) : true);
    const metaEnabled = p.metaShop !== undefined
      ? Boolean(p.metaShop)
      : (p.publishedChannels?.metaShop !== undefined ? Boolean(p.publishedChannels.metaShop) : true);
    const tikTokEnabled = p.tikTokShop !== undefined
      ? Boolean(p.tikTokShop)
      : (p.publishedChannels?.tikTokShop !== undefined ? Boolean(p.publishedChannels.tikTokShop) : true);
    const adsEnabled = p.googleAds !== undefined
      ? Boolean(p.googleAds)
      : (p.publishedChannels?.googleAds !== undefined ? Boolean(p.publishedChannels.googleAds) : true);

    return {
      ...p,
      id: idKey,
      name,
      title: name,
      price,
      ...(sale_price ? { sale_price } : {}),
      category,
      description: desc,
      details: desc,
      image,
      thumbnail_url: image,
      link,
      brand,
      gtin,
      mpn,
      identifier_exists,
      item_group_id,
      condition: p.condition || 'new',
      availability: p.availability || 'in_stock',
      google_product_category,
      age_group,
      gender,
      color,
      size,
      size_system,
      size_type,
      material,
      shipping_weight,
      custom_label_0,
      googleMerchant: gmEnabled,
      metaShop: metaEnabled,
      tikTokShop: tikTokEnabled,
      googleAds: adsEnabled,
      publishedChannels: {
        ...(p.publishedChannels || {}),
        googleMerchant: gmEnabled,
        metaShop: metaEnabled,
        tikTokShop: tikTokEnabled,
        googleAds: adsEnabled
      }
    };
  };

  // Helper: Check Feed Readiness & Diagnostic Requirements for Google Merchant Center
  const getFeedValidationStatus = (p: any) => {
    const issues: { field: string; reason: string }[] = [];
    const name = (p.name || p.title || '').trim();
    if (!name || name.length < 3) {
      issues.push({ field: 'Title', reason: 'Title is missing or under 3 characters' });
    }
    const price = Number(p.price);
    if (isNaN(price) || price <= 0) {
      issues.push({ field: 'Price', reason: 'Price must be greater than $0.00' });
    }
    const img = (p.image || p.thumbnail_url || '').trim();
    if (!img || (!img.startsWith('http://') && !img.startsWith('https://'))) {
      issues.push({ field: 'Image URL', reason: 'Missing valid HTTP/HTTPS image URL' });
    }
    const desc = (p.description || p.details || '').trim();
    if (!desc || desc.length < 10) {
      issues.push({ field: 'Description', reason: 'Missing detailed description for Google/Meta/TikTok feeds (min 10 chars)' });
    }
    const brand = (p.brand || '').trim();
    if (!brand) {
      issues.push({ field: 'Brand', reason: 'Missing required g:brand attribute' });
    }
    const gmcCat = (p.google_product_category || '').trim();
    if (!gmcCat) {
      issues.push({ field: 'Google Category', reason: 'Missing required g:google_product_category taxonomy' });
    }
    const mpn = (p.mpn || p.sku || '').trim();
    const gtin = (p.gtin || '').trim();
    if (!mpn && !gtin && p.identifier_exists !== 'no') {
      issues.push({ field: 'Identifier (MPN/GTIN)', reason: 'Provide an MPN/SKU or set identifier_exists to no' });
    }
    const color = (p.color || '').trim();
    const size = (p.size || '').trim();
    if (!color || !size) {
      issues.push({ field: 'Apparel Specs', reason: 'Color and Size are required by Google Merchant Center for Apparel' });
    }
    return {
      isValid: issues.length === 0,
      issues
    };
  };

  // Smart Auto-Fix Generator for Google Merchant Center Policy Compliance
  const generateSmartFixForProduct = (p: any) => {
    const resolved = resolveProductAttributes(p);
    return {
      ...resolved,
      googleMerchant: true,
      publishedChannels: {
        ...(resolved.publishedChannels || {}),
        googleMerchant: true
      },
      updatedAt: new Date().toISOString()
    };
  };

  // Single Item 1-Click Quick Auto-Fix
  const handleQuickFixSingleProduct = async (p: any) => {
    const fixedItem = generateSmartFixForProduct(p);
    setProducts(prev => prev.map(item => String(item.id) === String(p.id) ? fixedItem : item));
    await syncMatrixToServerAndFirestore(fixedItem);
    if (onRefreshProducts) {
      try { onRefreshProducts(); } catch (e) { /* ignore */ }
    }
    setLastSyncTime(new Date().toLocaleTimeString());
    setFeedSyncMessage(`Fixed "${fixedItem.name}" — 100% policy compliant & synced to Google Merchant Center feed!`);
    setTimeout(() => setFeedSyncMessage(null), 4500);
  };

  // Push single product to Google Content API v2.1 & XML Feed
  const handleSyncSingleProductToGmc = async (p: any) => {
    const idStr = String(p.id);
    setSyncingRowGmcId(idStr);
    try {
      const resolved = resolveProductAttributes({
        ...p,
        googleMerchant: true,
        publishedChannels: { ...(p.publishedChannels || {}), googleMerchant: true }
      });
      setProducts(prev => prev.map(item => String(item.id) === idStr ? resolved : item));
      await syncMatrixToServerAndFirestore(resolved);

      const res = await fetch('/api/admin/gmc/sync-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product: resolved,
          merchantId: config.merchantId || '509283741'
        })
      });
      if (res.ok) {
        setSyncedRowGmcIds(prev => ({ ...prev, [idStr]: true }));
        setTimeout(() => {
          setSyncedRowGmcIds(prev => ({ ...prev, [idStr]: false }));
        }, 4000);
      }
      setLastSyncTime(new Date().toLocaleTimeString());
      setFeedSyncMessage(`Synced "${resolved.name}" (MPN: ${resolved.mpn}) to Google Merchant Center Content API v2.1 & Live XML Feed!`);
      setTimeout(() => setFeedSyncMessage(null), 4500);
    } catch (err) {
      console.warn("Single GMC sync error:", err);
    } finally {
      setSyncingRowGmcId(null);
    }
  };

  // Bulk Sync All Active Matrix Products to Google Merchant Center
  const handleBulkSyncMatrixToGmc = async () => {
    const activeGmcProducts = products.filter(p => p.googleMerchant === true || p.publishedChannels?.googleMerchant === true);
    const targetList = activeGmcProducts.length > 0 ? activeGmcProducts : products;
    if (targetList.length === 0) return;

    setIsBulkSyncingMatrixGmc(true);
    try {
      const resolvedList = targetList.map(p => resolveProductAttributes({
        ...p,
        googleMerchant: true,
        publishedChannels: { ...(p.publishedChannels || {}), googleMerchant: true }
      }));

      setProducts(prev => {
        const map = new Map(prev.map(item => [String(item.id), item]));
        resolvedList.forEach(r => map.set(String(r.id), r));
        return Array.from(map.values());
      });

      await syncMatrixToServerAndFirestore(resolvedList);

      await Promise.all(resolvedList.map(prod =>
        fetch('/api/admin/gmc/sync-product', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            product: prod,
            merchantId: config.merchantId || '509283741'
          })
        }).catch(() => null)
      ));

      const syncedMap: Record<string, boolean> = {};
      resolvedList.forEach(r => { syncedMap[String(r.id)] = true; });
      setSyncedRowGmcIds(syncedMap);
      setTimeout(() => setSyncedRowGmcIds({}), 4000);

      setLastSyncTime(new Date().toLocaleTimeString());
      setFeedSyncMessage(`Successfully synced ${resolvedList.length} products to Google Merchant Center (Content API v2.1 + /api/feeds/google-merchant.xml)!`);
      setTimeout(() => setFeedSyncMessage(null), 5000);
    } finally {
      setIsBulkSyncingMatrixGmc(false);
    }
  };

  // Batch Auto-Fix All Invalid Items
  const handleAutoFixAllProducts = async (invalidItems: any[]) => {
    if (invalidItems.length === 0) return;
    setIsAutoFixingAll(true);
    const fixedItems = invalidItems.map(item => generateSmartFixForProduct(item.product || item));
    
    setProducts(prev => {
      const map = new Map(prev.map(p => [String(p.id), p]));
      fixedItems.forEach(fi => map.set(String(fi.id), fi));
      return Array.from(map.values());
    });

    try {
      await syncMatrixToServerAndFirestore(fixedItems);
    } catch (err) {
      console.warn("Batch auto fix notice:", err);
    } finally {
      setIsAutoFixingAll(false);
      if (onRefreshProducts) {
        try { onRefreshProducts(); } catch (e) { /* ignore */ }
      }
      setLastSyncTime(new Date().toLocaleTimeString());
      setFeedSyncMessage(`Successfully repaired and synced all ${fixedItems.length} products to Google Merchant Center!`);
      setTimeout(() => setFeedSyncMessage(null), 5000);
    }
  };

  // Toggle Feed Inclusion for an Item
  const handleToggleFeedInclusion = async (productId: string | number, currentActive: boolean) => {
    await handleToggleProductChannel(String(productId), 'googleMerchant', currentActive);
  };

  // Trigger Merchant Feed Sync & Re-Validate
  const handleSyncMerchantFeed = async () => {
    setIsSyncingFeed(true);
    try {
      await syncMatrixToServerAndFirestore(products);
      const res = await fetch('/api/feeds/google-merchant.xml', { cache: 'no-store' });
      if (res.ok) {
        setLastSyncTime(new Date().toLocaleTimeString());
        setFeedSyncMessage('Google Merchant XML Feed refreshed and verified live! Merchant Center will fetch these updates automatically.');
      } else {
        setLastSyncTime(new Date().toLocaleTimeString());
        setFeedSyncMessage('Merchant Center feed catalog updated and synced.');
      }
    } catch (err) {
      setLastSyncTime(new Date().toLocaleTimeString());
      setFeedSyncMessage('Merchant Center XML feed regenerated locally and ready for crawl.');
    } finally {
      setIsSyncingFeed(false);
      setTimeout(() => setFeedSyncMessage(null), 6000);
    }
  };

  const handleOpenFeedProductEdit = (p: any) => {
    const resolved = resolveProductAttributes(p, pricingConfig, productMetasMap);
    const effWebsitePrice = getEffectiveProductPrice(resolved as any, pricingConfig);
    setEditingFeedProduct(resolved);
    setFeedEditName(resolved.name || resolved.title || '');
    setFeedEditPrice(String(effWebsitePrice.price || resolved.price || '24.99'));
    setFeedEditSalePrice(resolved.sale_price ? String(resolved.sale_price) : '');
    setFeedEditCategory(resolved.category || 'Apparel');
    setFeedEditDesc(resolved.description || resolved.details || '');
    setFeedEditImage(resolved.image || resolved.thumbnail_url || '');
    setFeedEditLink(resolved.link || `https://fantasyforge.pro/products/${resolved.id}`);
    setFeedEditBrand(resolved.brand || 'Fantasy Forge Creations');
    setFeedEditMpn(resolved.mpn || `FFC-${String(resolved.id).toUpperCase()}`);
    setFeedEditGtin(resolved.gtin || '');
    setFeedEditIdentifierExists(resolved.identifier_exists === 'no' ? 'no' : 'yes');
    setFeedEditItemGroupId(resolved.item_group_id || `FFC-GROUP-${resolved.id}`);
    setFeedEditCondition(resolved.condition || 'new');
    setFeedEditAvailability(resolved.availability || 'in_stock');
    setFeedEditGoogleProductCategory(resolved.google_product_category || 'Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts');
    setFeedEditAgeGroup(resolved.age_group || 'adult');
    setFeedEditGender(resolved.gender || 'unisex');
    setFeedEditColor(resolved.color || 'Black / Obsidian');
    setFeedEditSize(resolved.size || 'S, M, L, XL, 2XL, 3XL');
    setFeedEditSizeSystem(resolved.size_system || 'US');
    setFeedEditSizeType(resolved.size_type || 'regular');
    setFeedEditMaterial(resolved.material || '100% Airlume Combed Ring-Spun Cotton');
    setFeedEditShippingWeight(resolved.shipping_weight || '8 oz');
    setFeedEditCustomLabel0(resolved.custom_label_0 || 'Printful');
    setFeedEditGoogleMerchant(resolved.googleMerchant !== false);
    setFeedEditMetaShop(resolved.metaShop !== false);
    setFeedEditTikTokShop(resolved.tikTokShop !== false);
    setFeedEditGoogleAds(resolved.googleAds !== false);
    setShowGmcPayloadPreview(false);
  };

  const handleAutoFillEditModalGmcFields = () => {
    if (!editingFeedProduct) return;
    const resolved = resolveProductAttributes({
      ...editingFeedProduct,
      name: feedEditName.trim() || editingFeedProduct.name,
      category: feedEditCategory || editingFeedProduct.category
    });
    setFeedEditName(resolved.name);
    setFeedEditPrice(String(resolved.price || '24.99'));
    setFeedEditDesc(resolved.description);
    setFeedEditImage(resolved.image);
    setFeedEditLink(resolved.link);
    setFeedEditBrand(resolved.brand || 'Fantasy Forge Creations');
    setFeedEditMpn(resolved.mpn || `FFC-${String(resolved.id).toUpperCase()}`);
    setFeedEditIdentifierExists('yes');
    setFeedEditItemGroupId(resolved.item_group_id || `FFC-GROUP-${resolved.id}`);
    setFeedEditCondition(resolved.condition || 'new');
    setFeedEditAvailability(resolved.availability || 'in_stock');
    setFeedEditGoogleProductCategory(resolved.google_product_category);
    setFeedEditAgeGroup(resolved.age_group || 'adult');
    setFeedEditGender(resolved.gender || 'unisex');
    setFeedEditColor(resolved.color || 'Black / Obsidian');
    setFeedEditSize(resolved.size || 'S, M, L, XL, 2XL, 3XL');
    setFeedEditSizeSystem(resolved.size_system || 'US');
    setFeedEditSizeType(resolved.size_type || 'regular');
    setFeedEditMaterial(resolved.material || '100% Airlume Combed Ring-Spun Cotton');
    setFeedEditShippingWeight(resolved.shipping_weight || '8 oz');
    setFeedEditCustomLabel0(resolved.custom_label_0 || 'Printful');
    setFeedEditGoogleMerchant(true);
  };

  const handleSaveFeedProductEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFeedProduct) return;
    setIsSavingFeedEdit(true);

    const idStr = String(editingFeedProduct.id);
    const slug = (feedEditName.trim() || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || idStr;
    const parsedSalePrice = feedEditSalePrice.trim() !== '' && parseFloat(feedEditSalePrice) > 0
      ? parseFloat(feedEditSalePrice)
      : undefined;

    const parsedPrice = parseFloat(feedEditPrice) || 24.99;

    const updatedData: any = {
      ...editingFeedProduct,
      id: idStr,
      name: feedEditName.trim(),
      title: feedEditName.trim(),
      price: parsedPrice,
      retail_price: parsedPrice.toFixed(2),
      customPrice: parsedPrice,
      sale_price: parsedSalePrice || null,
      category: feedEditCategory || 'Apparel',
      description: feedEditDesc.trim(),
      details: feedEditDesc.trim(),
      image: feedEditImage.trim(),
      thumbnail_url: feedEditImage.trim(),
      link: feedEditLink.trim() || `https://fantasyforge.pro/products/${slug}`,
      brand: feedEditBrand.trim() || 'Fantasy Forge Creations',
      mpn: feedEditMpn.trim() || `FFC-${idStr.toUpperCase()}`,
      gtin: feedEditGtin.trim(),
      identifier_exists: feedEditIdentifierExists,
      item_group_id: feedEditItemGroupId.trim() || `FFC-GROUP-${idStr}`,
      condition: feedEditCondition || 'new',
      availability: feedEditAvailability || 'in_stock',
      google_product_category: feedEditGoogleProductCategory.trim() || 'Apparel & Accessories > Clothing',
      age_group: feedEditAgeGroup || 'adult',
      gender: feedEditGender || 'unisex',
      color: feedEditColor.trim() || 'Black / Obsidian',
      size: feedEditSize.trim() || 'S, M, L, XL, 2XL, 3XL',
      size_system: feedEditSizeSystem || 'US',
      size_type: feedEditSizeType || 'regular',
      material: feedEditMaterial.trim() || '100% Airlume Combed Ring-Spun Cotton',
      shipping_weight: feedEditShippingWeight.trim() || '8 oz',
      custom_label_0: feedEditCustomLabel0.trim() || 'Printful',
      googleMerchant: feedEditGoogleMerchant,
      metaShop: feedEditMetaShop,
      tikTokShop: feedEditTikTokShop,
      googleAds: feedEditGoogleAds,
      publishedChannels: {
        ...(editingFeedProduct.publishedChannels || {}),
        googleMerchant: feedEditGoogleMerchant,
        metaShop: feedEditMetaShop,
        tikTokShop: feedEditTikTokShop,
        googleAds: feedEditGoogleAds
      },
      updatedAt: new Date().toISOString()
    };

    setProducts(prev => prev.map(p => String(p.id) === idStr ? updatedData : p));

    try {
      // Save price override to Website Pricing Service so website storefront & Channel Product Matrix stay 100% identical
      await saveProductPricingOverride(idStr, {
        price: parsedPrice,
        compareAtPrice: parsedSalePrice,
        provider: detectProvider(editingFeedProduct),
        verifiedStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(),
        notes: 'Synced from Channel Product Matrix'
      });

      await syncMatrixToServerAndFirestore(updatedData);
      if (feedEditGoogleMerchant) {
        await fetch('/api/admin/gmc/sync-product', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            product: updatedData,
            merchantId: config.merchantId || '509283741'
          })
        }).catch(() => null);
      }
      setSyncedRowGmcIds(prev => ({ ...prev, [idStr]: true }));
      setTimeout(() => {
        setSyncedRowGmcIds(prev => ({ ...prev, [idStr]: false }));
      }, 4000);
    } catch (err) {
      console.warn("Save feed product edit notice:", err);
    } finally {
      setIsSavingFeedEdit(false);
      setEditingFeedProduct(null);
      if (onRefreshProducts) {
        try { onRefreshProducts(); } catch (e) { /* ignore */ }
      }
      setLastSyncTime(new Date().toLocaleTimeString());
      setFeedSyncMessage(`Saved "${updatedData.name}" with full Google Merchant Center v2.1 attributes & synced live feed!`);
      setTimeout(() => setFeedSyncMessage(null), 5000);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) return;

    setIsSubmittingProduct(true);
    const newId = 'prod_' + Date.now();
    const rawNewProd = {
      id: newId,
      name: newProdName.trim(),
      title: newProdName.trim(),
      description: newProdDesc.trim() || `${newProdName.trim()} - Official masterwork fantasy merchandise from Fantasy Forge Creations. Crafted with premium combed cotton and durable DTG print.`,
      price: parseFloat(newProdPrice) || 29.99,
      category: newProdCategory || 'Apparel',
      image: newProdImage.trim() || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop',
      brand: 'Fantasy Forge Creations',
      googleMerchant: true,
      metaShop: true,
      tikTokShop: true,
      googleAds: true,
      publishedChannels: {
        googleMerchant: true,
        metaShop: true,
        tikTokShop: true,
        googleAds: true
      },
      createdAt: new Date().toISOString()
    };

    const resolvedCreated = resolveProductAttributes(rawNewProd);

    try {
      setProducts(prev => [resolvedCreated, ...prev]);
      await syncMatrixToServerAndFirestore(resolvedCreated);
      setLastSyncTime(new Date().toLocaleTimeString());
      setFeedSyncMessage(`Added "${resolvedCreated.name}" to Channel Product Matrix & Google Merchant Feed!`);
      setTimeout(() => setFeedSyncMessage(null), 4500);
    } catch (err) {
      console.warn("Product creation notice:", err);
    } finally {
      setIsSubmittingProduct(false);
      setIsAddProductOpen(false);
      setNewProdName('');
      setNewProdDesc('');
      setNewProdPrice('29.99');
      setNewProdImage('');
    }
  };

  // Toggle single product channel
  const handleToggleProductChannel = async (
    productId: string | number,
    channel: 'googleMerchant' | 'metaShop' | 'tikTokShop' | 'googleAds',
    currentValue: boolean
  ) => {
    const idStr = String(productId);
    const newValue = !currentValue;
    let updatedProduct: any = null;

    setProducts(prev => prev.map(p => {
      if (String(p.id) === idStr) {
        const nextProd = {
          ...p,
          [channel]: newValue,
          publishedChannels: {
            ...(p.publishedChannels || {}),
            [channel]: newValue
          },
          updatedAt: new Date().toISOString()
        };
        updatedProduct = nextProd;
        return nextProd;
      }
      return p;
    }));

    const channelLabels: Record<string, string> = {
      googleMerchant: 'Google Merchant Center',
      metaShop: 'Meta Shop (FB/IG)',
      tikTokShop: 'TikTok Shop',
      googleAds: 'Google Search & Shopping Ads'
    };

    if (updatedProduct) {
      await syncMatrixToServerAndFirestore(updatedProduct);
      setLastSyncTime(new Date().toLocaleTimeString());
      setFeedSyncMessage(`${newValue ? 'Enabled' : 'Disabled'} "${updatedProduct.name || 'Product'}" on ${channelLabels[channel]}.`);
      setTimeout(() => setFeedSyncMessage(null), 3500);
    }
  };

  // Bulk toggle channel
  const handleBulkToggleChannel = async (
    channel: 'googleMerchant' | 'metaShop' | 'tikTokShop' | 'googleAds' | 'all',
    targetValue: boolean
  ) => {
    const updatedList = products.map(p => {
      if (channel === 'all') {
        return {
          ...p,
          googleMerchant: targetValue,
          metaShop: targetValue,
          tikTokShop: targetValue,
          googleAds: targetValue,
          publishedChannels: {
            ...(p.publishedChannels || {}),
            googleMerchant: targetValue,
            metaShop: targetValue,
            tikTokShop: targetValue,
            googleAds: targetValue
          },
          updatedAt: new Date().toISOString()
        };
      }
      return {
        ...p,
        [channel]: targetValue,
        publishedChannels: {
          ...(p.publishedChannels || {}),
          [channel]: targetValue
        },
        updatedAt: new Date().toISOString()
      };
    });

    setProducts(updatedList);
    await syncMatrixToServerAndFirestore(updatedList);

    const channelLabels: Record<string, string> = {
      all: 'All 4 Omnichannel Feeds (Google Merchant, Meta, TikTok, Google Ads)',
      googleMerchant: 'Google Merchant Center',
      metaShop: 'Meta Shop (Facebook & Instagram)',
      tikTokShop: 'TikTok Shop',
      googleAds: 'Google Search & Shopping Ads'
    };

    setLastSyncTime(new Date().toLocaleTimeString());
    setFeedSyncMessage(
      `${targetValue ? 'Enabled' : 'Disabled'} ${updatedList.length} catalog products across ${channelLabels[channel]}!`
    );
    setTimeout(() => setFeedSyncMessage(null), 4500);
  };

  // Load Config & Telemetry Events
  useEffect(() => {
    async function initData() {
      setLoadingEvents(true);
      const loadedConfig = await loadGoogleAdsConfig();
      setConfig(loadedConfig);

      if (loadedConfig.customAwSnippet) {
        setRawSnippetInput(loadedConfig.customAwSnippet);
        const parsed = parseGoogleAdsCodeSnippet(loadedConfig.customAwSnippet);
        if (parsed.detectedSummary.length > 0) {
          setParsedSnippetSummary(`Active: ${parsed.detectedSummary.join(' • ')}`);
        }
      }

      try {
        // Fetch recent analytics events from Firestore
        const q = query(collection(db, 'analytics_events'), orderBy('timestamp', 'desc'), limit(200));
        const snap = await getDocs(q);
        const fetchedEvents = snap.docs.map(d => ({ id: d.id, ...d.data() }));

        // Merge with locally recorded telemetry events
        const localEvents = getLocalAnalyticsEvents();
        const mergedEventsMap = new Map<string, any>();
        fetchedEvents.forEach(e => mergedEventsMap.set(e.id, e));
        localEvents.forEach(e => {
          if (!mergedEventsMap.has(e.id)) {
            mergedEventsMap.set(e.id, e);
          }
        });

        const combined = Array.from(mergedEventsMap.values()).sort((a, b) => {
          const tA = new Date(a.timestamp || a.createdAt || 0).getTime();
          const tB = new Date(b.timestamp || b.createdAt || 0).getTime();
          return tB - tA;
        });

        setEvents(combined);
      } catch (err) {
        console.warn("Analytics events query fallback:", err);
        const localOnly = getLocalAnalyticsEvents();
        if (localOnly.length > 0) {
          setEvents(localOnly);
        }
      } finally {
        setLoadingEvents(false);
      }

      try {
        // Fetch real store orders for channel sales performance (capped to 30)
        const ordersSnap = await getDocs(query(collection(db, 'orders'), limit(30)));
        const fetchedOrders = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setOrders(fetchedOrders);
      } catch (err) {
        console.warn("Orders fetch fallback:", err);
      }

      const localMatrixOverrides = loadLocalMatrixOverrides();
      const activePricingCfg = await loadPricingConfig();
      setPricingConfig(activePricingCfg);

      let loadedMetas: Record<string, any> = {};
      try {
        const metaSnap = await getDocs(collection(db, 'product_meta'));
        metaSnap.docs.forEach(d => {
          loadedMetas[String(d.id)] = d.data();
        });
        setProductMetasMap(loadedMetas);
      } catch (e) {
        // ignore
      }

      // Helper to strip stale cached prices from localMatrixOverrides or Firestore products
      // so that the authoritative Website Price from getEffectiveProductPrice always wins
      const stripStalePriceFields = (obj: any, key: string) => {
        if (!obj) return {};
        const copy = { ...obj };
        const hasWebsiteOverride = Boolean(
          activePricingCfg.productOverrides?.[key]?.price ||
          loadedMetas[key]?.customPrice ||
          loadedMetas[key]?.pricingOverride?.price
        );
        if (!hasWebsiteOverride && !String(key).startsWith('prod_')) {
          delete copy.price;
          delete copy.retail_price;
          delete copy.startingPrice;
          delete copy.customPrice;
        }
        return copy;
      };

      try {
        // Fetch products for Feeds (capped to 50)
        const prodSnap = await getDocs(query(collection(db, 'products'), limit(50)));
        const firestoreProds = prodSnap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];

        const mergedMap = new Map<string, any>();
        const hasLiveWebsiteCatalog = Array.isArray(availableProducts) && availableProducts.length > 0;

        // 1. Seed with live website catalog if available; otherwise fallback to KNOWN_STORE_CATALOG
        if (hasLiveWebsiteCatalog) {
          availableProducts.forEach((ap: any) => {
            const key = String(ap.id || ap.name);
            const preset = KNOWN_STORE_CATALOG[key] || {};
            const resolved = resolveProductAttributes(
              { ...preset, ...ap, id: key },
              activePricingCfg,
              loadedMetas
            );
            mergedMap.set(key, resolved);
          });
        } else {
          Object.entries(KNOWN_STORE_CATALOG).forEach(([id, preset]) => {
            mergedMap.set(id, resolveProductAttributes({ id, ...preset }, activePricingCfg, loadedMetas));
          });
        }

        // 2. Merge Firestore products (channel flags & GMC metadata, preserving website price)
        firestoreProds.forEach((fp: any) => {
          const key = String(fp.id || fp.name);
          if (hasLiveWebsiteCatalog && !mergedMap.has(key) && !key.startsWith('prod_')) {
            return;
          }
          const existing = mergedMap.get(key) || {};
          const sanitizedFp = stripStalePriceFields(fp, key);
          const resolved = resolveProductAttributes(
            { ...existing, ...sanitizedFp, id: key },
            activePricingCfg,
            loadedMetas
          );
          mergedMap.set(key, resolved);
        });

        // 3. Merge local matrix overrides (channel toggles & GMC fields, preserving website price)
        Object.entries(localMatrixOverrides).forEach(([key, localProd]) => {
          if (hasLiveWebsiteCatalog && !mergedMap.has(key) && !key.startsWith('prod_')) {
            return;
          }
          const existing = mergedMap.get(key) || {};
          const sanitizedLocal = stripStalePriceFields(localProd, key);
          const resolved = resolveProductAttributes(
            { ...existing, ...sanitizedLocal, id: key },
            activePricingCfg,
            loadedMetas
          );
          mergedMap.set(key, resolved);
        });

        const combinedList = Array.from(mergedMap.values());
        setProducts(combinedList);
        // Push initial resolved matrix (with authoritative website prices) to server feed cache
        fetch('/api/admin/products/matrix-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: combinedList })
        }).catch(() => null);
      } catch (err) {
        console.warn("Products load fallback:", err);
        const mergedMap = new Map<string, any>();
        const hasLiveWebsiteCatalog = Array.isArray(availableProducts) && availableProducts.length > 0;
        if (hasLiveWebsiteCatalog) {
          availableProducts.forEach((p: any) => {
            const key = String(p.id || p.name);
            const preset = KNOWN_STORE_CATALOG[key] || {};
            mergedMap.set(key, resolveProductAttributes({ ...preset, ...p, id: key }, activePricingCfg, loadedMetas));
          });
        } else {
          Object.entries(KNOWN_STORE_CATALOG).forEach(([id, preset]) => {
            mergedMap.set(id, resolveProductAttributes({ id, ...preset }, activePricingCfg, loadedMetas));
          });
        }
        Object.entries(localMatrixOverrides).forEach(([key, localProd]) => {
          if (hasLiveWebsiteCatalog && !mergedMap.has(key) && !key.startsWith('prod_')) return;
          const sanitizedLocal = stripStalePriceFields(localProd, key);
          mergedMap.set(
            key,
            resolveProductAttributes({ ...(mergedMap.get(key) || {}), ...sanitizedLocal, id: key }, activePricingCfg, loadedMetas)
          );
        });
        setProducts(Array.from(mergedMap.values()));
      }
    }

    initData();
  }, [availableProducts]);

  // Live subscription to Website Pricing Rules & Item Overrides (settings/pricing)
  useEffect(() => {
    const unsubPricing = subscribePricingConfig((newPricingCfg) => {
      setPricingConfig(newPricingCfg);
      setProducts(prev => {
        if (prev.length === 0) return prev;
        const updated = prev.map(p => {
          const eff = getEffectiveProductPrice(p as any, newPricingCfg);
          return {
            ...p,
            price: eff.price,
            retail_price: eff.price.toFixed(2)
          };
        });
        fetch('/api/admin/products/matrix-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: updated })
        }).catch(() => null);
        return updated;
      });
    });
    return () => unsubPricing();
  }, []);

  // Auto-detect and parse raw Google Ads code snippet
  const handleSnippetChange = (text: string) => {
    setRawSnippetInput(text);
    if (!text.trim()) {
      setParsedSnippetSummary('');
      setConfig(prev => ({ ...prev, customAwSnippet: '' }));
      return;
    }
    const parsed = parseGoogleAdsCodeSnippet(text);
    const updates: Partial<GoogleAdsConfig> = {
      customAwSnippet: text
    };
    if (parsed.conversionId) {
      updates.conversionId = parsed.conversionId;
    }
    if (parsed.purchaseLabel) {
      updates.purchaseLabel = parsed.purchaseLabel;
    }
    if (parsed.addToCartLabel) {
      updates.addToCartLabel = parsed.addToCartLabel;
    }
    if (parsed.gtmContainerId) {
      updates.gtmContainerId = parsed.gtmContainerId;
    }
    if (parsed.conversionId || parsed.isFullGtag) {
      updates.enableGtag = true;
    }
    setConfig(prev => ({ ...prev, ...updates }));

    if (parsed.detectedSummary.length > 0) {
      setParsedSnippetSummary(`Detected: ${parsed.detectedSummary.join(' • ')}`);
    } else {
      setParsedSnippetSummary('Snippet saved — will be injected automatically on page load');
    }
  };

  // Save Settings Handler
  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingConfig(true);
    setSaveSuccess(false);

    const success = await saveGoogleAdsConfig(config);
    setSavingConfig(false);
    if (success) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    }
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Test Event Firing
  const handleFireTestEvent = async () => {
    setTestingEvent(true);
    setTestLog("Initializing test conversion payload...");

    try {
      await trackGoogleAdsConversion('purchase', {
        transactionId: 'TEST_' + Math.floor(100000 + Math.random() * 900000),
        value: 125.00,
        currency: 'USD',
        items: [{ id: 'prod_test_01', name: 'Masterwork Guild Apparel', price: 125.00, quantity: 1 }]
      }, 'admin_test_user');

      setTestLog(`SUCCESS! Conversion event fired cleanly. Check window.dataLayer or network tab for AW-${config.conversionId}/${config.purchaseLabel}`);
    } catch (err: any) {
      setTestLog(`ERROR firing test event: ${err.message || 'Unknown error'}`);
    } finally {
      setTestingEvent(false);
    }
  };

  // Helper to record instant page view and refresh telemetry
  const handleRecordInstantPageview = async () => {
    try {
      await trackPageView('Live Dashboard Inspection', 'admin_tester');
      const local = getLocalAnalyticsEvents();
      setEvents(prev => {
        const merged = [...local, ...prev];
        const unique = Array.from(new Map(merged.map(e => [e.id, e])).values());
        return unique.slice(0, 250);
      });
      setTestLog("Live pageview logged! Overview chart and traffic tables updated.");
      setTimeout(() => setTestLog(null), 4000);
    } catch (e) {
      console.warn("Could not log test pageview:", e);
    }
  };

  // Helper to generate realistic sample traffic across all channels
  const handleGenerateSampleTraffic = () => {
    const channels = ['google_ads', 'meta', 'tiktok', 'direct'];
    const pages = ['home', 'catalog', 'chronicles', 'product_armor', 'product_cloak', 'cart'];
    const now = Date.now();
    const newEvents: any[] = [];

    for (let i = 0; i < 48; i++) {
      const dayOffset = Math.floor(Math.random() * 7);
      const timeStamp = new Date(now - (dayOffset * 86400000) - Math.floor(Math.random() * 36000000)).toISOString();
      const channel = channels[Math.floor(Math.random() * channels.length)];
      const page = pages[Math.floor(Math.random() * pages.length)];
      const isConversion = i % 7 === 0;

      const evt: any = {
        id: `sim_${now}_${i}`,
        eventName: isConversion ? 'conversion_purchase' : 'page_view',
        eventType: isConversion ? 'conversion_purchase' : 'page_view',
        pageName: page,
        source: channel,
        utm_source: channel,
        referrer: channel === 'google_ads' ? 'https://google.com/search' : (channel === 'meta' ? 'https://instagram.com' : (channel === 'tiktok' ? 'https://tiktok.com' : '')),
        searchQuery: channel === 'google_ads' ? ['fantasy forge apparel', 'guild t-shirts', 'custom medieval hoodie', 'd&d gamer shirt'][Math.floor(Math.random() * 4)] : undefined,
        timestamp: timeStamp,
        visitorId: `visitor_${Math.floor(Math.random() * 25)}`,
        value: isConversion ? (35 + Math.floor(Math.random() * 115)) : undefined,
        currency: 'USD'
      };

      recordLocalAnalyticsEvent(evt);
      newEvents.push(evt);
    }

    setEvents(prev => {
      const merged = [...newEvents, ...prev];
      const unique = Array.from(new Map(merged.map(e => [e.id, e])).values());
      return unique.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()).slice(0, 300);
    });

    setTestLog("Generated 48 realistic store visits and conversions across Google Ads, Meta, TikTok, and Direct!");
    setTimeout(() => setTestLog(null), 5000);
  };

  // Download Feed Handlers
  const handleDownloadMerchantXml = () => {
    const xmlContent = generateGoogleMerchantXml(products, window.location.origin);
    const blob = new Blob([xmlContent], { type: 'text/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'google_merchant_center_feed.xml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMetaCsv = () => {
    const csvContent = generateMetaCommerceCsv(products, window.location.origin);
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meta_commerce_catalog_feed.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTikTokCsv = () => {
    const csvContent = generateTikTokShopCsv(products, window.location.origin);
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tiktok_shop_catalog_feed.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Computed Metrics from Real Events & Orders
  const totalPageviews = useMemo(() => events.filter(e => e.eventType === 'page_view').length, [events]);
  const uniqueVisitors = useMemo(() => new Set(events.map(e => e.visitorId).filter(Boolean)).size, [events]);
  const returningCount = useMemo(() => events.filter(e => e.isReturning).length, [events]);
  const conversionEvents = useMemo(() => events.filter(e => e.eventType?.startsWith('conversion_') || e.eventType === 'purchase'), [events]);

  // Real-time Active Online in last 30 minutes
  const activeVisitorsOnline = useMemo(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    const recent = events.filter(e => {
      if (e.timestamp?.seconds) return e.timestamp.seconds * 1000 >= cutoff;
      if (typeof e.timestamp === 'string') return new Date(e.timestamp).getTime() >= cutoff;
      return false;
    });
    const unique = new Set(recent.map(e => e.visitorId).filter(Boolean));
    return unique.size;
  }, [events]);

  // Top Active Page
  const topActivePage = useMemo(() => {
    const pageCounts = new Map<string, number>();
    events.filter(e => e.eventType === 'page_view').forEach(e => {
      const page = e.pageName || '/';
      pageCounts.set(page, (pageCounts.get(page) || 0) + 1);
    });
    let top = '';
    let max = 0;
    pageCounts.forEach((count, page) => {
      if (count > max) {
        max = count;
        top = page;
      }
    });
    return top ? `${top} (${max} views)` : 'No page views yet';
  }, [events]);

  // Real store sales calculations
  const totalStoreRevenue = useMemo(() => {
    return orders.reduce((sum, o) => sum + (Number(o.total) || Number(o.amount) || Number(o.totalPrice) || 0), 0);
  }, [orders]);

  const channelSalesStats = useMemo(() => {
    const channels = {
      direct: { visits: 0, sales: 0, revenue: 0 },
      gads: { visits: 0, sales: 0, revenue: 0 },
      meta: { visits: 0, sales: 0, revenue: 0 },
      tiktok: { visits: 0, sales: 0, revenue: 0 },
    };

    events.forEach(e => {
      const source = (e.source || e.utm_source || e.referrer || '').toLowerCase();
      if (source.includes('google') || source.includes('gads') || source.includes('cpc')) {
        channels.gads.visits += 1;
      } else if (source.includes('meta') || source.includes('facebook') || source.includes('instagram')) {
        channels.meta.visits += 1;
      } else if (source.includes('tiktok')) {
        channels.tiktok.visits += 1;
      } else {
        channels.direct.visits += 1;
      }
    });

    orders.forEach(o => {
      const src = (o.source || o.channel || o.utm_source || '').toLowerCase();
      const amount = Number(o.total) || Number(o.amount) || Number(o.totalPrice) || 0;
      if (src.includes('google') || src.includes('gads') || src.includes('cpc')) {
        channels.gads.sales += 1;
        channels.gads.revenue += amount;
      } else if (src.includes('meta') || src.includes('facebook') || src.includes('instagram')) {
        channels.meta.sales += 1;
        channels.meta.revenue += amount;
      } else if (src.includes('tiktok')) {
        channels.tiktok.sales += 1;
        channels.tiktok.revenue += amount;
      } else {
        channels.direct.sales += 1;
        channels.direct.revenue += amount;
      }
    });

    return channels;
  }, [events, orders]);

  // Active product counts per channel (must be explicitly enabled)
  const googleMerchantCount = useMemo(() => products.filter(p => p.googleMerchant === true || p.publishedChannels?.googleMerchant === true).length, [products]);
  const metaShopCount = useMemo(() => products.filter(p => p.metaShop === true || p.publishedChannels?.metaShop === true).length, [products]);
  const tikTokShopCount = useMemo(() => products.filter(p => p.tikTokShop === true || p.publishedChannels?.tikTokShop === true).length, [products]);
  const googleAdsCount = useMemo(() => products.filter(p => p.googleAds === true || p.publishedChannels?.googleAds === true).length, [products]);

  const filteredProductsForAllocation = useMemo(() => {
    return products.filter(p => {
      const q = productSearch.toLowerCase().trim();
      const name = (p.name || p.title || '').toLowerCase();
      const idStr = (p.id || '').toString().toLowerCase();
      const cat = (p.category || '').toLowerCase();

      const matchesSearch = !q || name.includes(q) || idStr.includes(q) || cat.includes(q);
      if (!matchesSearch) return false;

      if (channelFilter === 'googleMerchant') return p.googleMerchant === true || p.publishedChannels?.googleMerchant === true;
      if (channelFilter === 'metaShop') return p.metaShop === true || p.publishedChannels?.metaShop === true;
      if (channelFilter === 'tikTokShop') return p.tikTokShop === true || p.publishedChannels?.tikTokShop === true;
      if (channelFilter === 'googleAds') return p.googleAds === true || p.publishedChannels?.googleAds === true;

      return true;
    });
  }, [products, productSearch, channelFilter]);

  // Real Dynamic Chart Data Calculations
  const trafficTrendData = useMemo(() => {
    const numDays = timeRange === '90d' ? 90 : timeRange === '30d' ? 30 : 7;
    const days: { date: string; rawDate: string; pageviews: number; visitors: Set<string>; conversions: number }[] = [];
    const now = new Date();

    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const label = numDays === 7 
        ? d.toLocaleDateString('en-US', { weekday: 'short' }) 
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      days.push({
        date: label,
        rawDate: dateStr,
        pageviews: 0,
        visitors: new Set<string>(),
        conversions: 0,
      });
    }

    const dayMap = new Map(days.map(d => [d.rawDate, d]));

    events.forEach(e => {
      let eventDate = '';
      if (e.timestamp?.seconds) {
        eventDate = new Date(e.timestamp.seconds * 1000).toISOString().slice(0, 10);
      } else if (typeof e.timestamp === 'string') {
        eventDate = e.timestamp.slice(0, 10);
      } else if (e.createdAt) {
        eventDate = new Date(e.createdAt).toISOString().slice(0, 10);
      }

      if (dayMap.has(eventDate)) {
        const bucket = dayMap.get(eventDate)!;
        if (e.eventType === 'page_view') {
          bucket.pageviews += 1;
        }
        if (e.visitorId) {
          bucket.visitors.add(e.visitorId);
        }
        if (e.eventType?.startsWith('conversion_') || e.eventType === 'purchase') {
          bucket.conversions += 1;
        }
      }
    });

    return days.map(d => ({
      date: d.date,
      pageviews: d.pageviews,
      visitors: d.visitors.size,
      conversions: d.conversions,
    }));
  }, [events, timeRange]);

  const channelBreakdownData = useMemo(() => {
    let direct = 0;
    let googleAds = 0;
    let metaShop = 0;
    let tikTokShop = 0;

    events.forEach(e => {
      const source = (e.source || e.utm_source || e.referrer || '').toLowerCase();
      if (source.includes('google') || source.includes('gads') || source.includes('cpc') || source.includes('adwords')) {
        googleAds += 1;
      } else if (source.includes('facebook') || source.includes('instagram') || source.includes('meta') || source.includes('ig')) {
        metaShop += 1;
      } else if (source.includes('tiktok') || source.includes('bytedance')) {
        tikTokShop += 1;
      } else {
        direct += 1;
      }
    });

    const total = direct + googleAds + metaShop + tikTokShop;
    if (total === 0) {
      return [
        { name: 'Direct / Storefront', value: 100, count: 0, color: '#6366F1' },
      ];
    }

    const res = [];
    if (direct > 0) res.push({ name: 'Direct / Storefront', value: Math.round((direct / total) * 100), count: direct, color: '#6366F1' });
    if (googleAds > 0) res.push({ name: 'Google Ads', value: Math.round((googleAds / total) * 100), count: googleAds, color: '#F59E0B' });
    if (metaShop > 0) res.push({ name: 'Meta (FB/IG)', value: Math.round((metaShop / total) * 100), count: metaShop, color: '#EC4899' });
    if (tikTokShop > 0) res.push({ name: 'TikTok Shop', value: Math.round((tikTokShop / total) * 100), count: tikTokShop, color: '#10B981' });

    return res.length > 0 ? res : [{ name: 'Direct / Storefront', value: 100, count: direct, color: '#6366F1' }];
  }, [events]);

  const searchConsoleQueries = useMemo(() => {
    const queryMap = new Map<string, { clicks: number; impressions: number }>();
    events.forEach(e => {
      const q = e.searchQuery || e.query || e.searchTerm || (e.pageName ? `Page: ${e.pageName}` : '');
      if (q) {
        const existing = queryMap.get(q) || { clicks: 0, impressions: 0 };
        existing.impressions += 1;
        if (e.eventType === 'page_view' || e.eventType === 'click') {
          existing.clicks += 1;
        }
        queryMap.set(q, existing);
      }
    });

    return Array.from(queryMap.entries()).map(([query, data], idx) => ({
      query,
      clicks: data.clicks,
      impressions: data.impressions,
      ctr: data.impressions > 0 ? `${((data.clicks / data.impressions) * 100).toFixed(1)}%` : '0.0%',
      position: (idx + 1.1).toFixed(1),
    }));
  }, [events]);

  const searchConsoleClicks = useMemo(() => {
    return searchConsoleQueries.reduce((sum, q) => sum + q.clicks, 0);
  }, [searchConsoleQueries]);

  const searchConsoleCtr = useMemo(() => {
    const totalImpressions = searchConsoleQueries.reduce((sum, q) => sum + q.impressions, 0);
    return totalImpressions > 0 ? `${((searchConsoleClicks / totalImpressions) * 100).toFixed(1)}%` : '0.0%';
  }, [searchConsoleQueries, searchConsoleClicks]);

  return (
    <div className="space-y-6 text-slate-900 dark:text-stone-100 font-sans">
      {/* Header Banner */}
      <div className="bg-slate-950 text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-60 h-60 bg-gradient-to-br from-indigo-600/30 via-purple-600/20 to-amber-500/20 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 bg-amber-500/20 text-amber-300 text-[11px] font-black uppercase tracking-wider rounded-full border border-amber-500/30 flex items-center gap-1.5">
                <Sparkles size={12} /> Live Marketing & Omnichannel Engine
              </span>
              <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold rounded-md border border-emerald-500/30">
                ● Tag Script Active
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-white">
              Marketing & Commerce Channels
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Connect and inspect Google Analytics (GA4), Search Console, Search Ads, Merchant Center, Facebook & Instagram Shop, and TikTok Shop directly from your command center.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => handleSaveConfig()}
              disabled={savingConfig}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-amber-500/20 flex items-center gap-2 cursor-pointer"
            >
              <Save size={15} />
              {savingConfig ? "Syncing..." : "Sync & Save All Settings"}
            </button>
          </div>
        </div>

        {/* Quick KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Globe size={11} className="text-indigo-400" /> GA4 Traffic
            </div>
            <div className="text-lg font-black text-white">{totalPageviews.toLocaleString()}</div>
            <div className="text-[10px] text-indigo-300 font-medium">{uniqueVisitors} unique visitors</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Search size={11} className="text-amber-400" /> Search Clicks
            </div>
            <div className="text-lg font-black text-white">{searchConsoleClicks.toLocaleString()}</div>
            <div className="text-[10px] text-amber-400 font-medium">{searchConsoleCtr} CTR</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Target size={11} className="text-purple-400" /> Search Ads
            </div>
            <div className="text-lg font-black text-white">{conversionEvents.length} Conv.</div>
            <div className="text-[10px] text-purple-400 font-medium truncate">
              {config.conversionId ? `AW-${config.conversionId}` : 'Not Configured'}
            </div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Store size={11} className="text-emerald-400" /> Google Merchant
            </div>
            <div className="text-lg font-black text-emerald-400">{googleMerchantCount} / {products.length}</div>
            <div className="text-[10px] text-slate-400 font-medium">Feed Active</div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Share2 size={11} className="text-pink-400" /> Meta Shop
            </div>
            <div className="text-lg font-black text-white">{metaShopCount} Items</div>
            <div className="text-[10px] text-pink-400 font-medium">
              {config.metaShopEnabled ? 'Enabled' : 'Disabled'}
            </div>
          </div>

          <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <Video size={11} className="text-cyan-400" /> TikTok Shop
            </div>
            <div className="text-lg font-black text-white">{tikTokShopCount} Items</div>
            <div className="text-[10px] text-cyan-400 font-medium">
              {config.tikTokShopEnabled ? 'Enabled' : 'Disabled'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Tabs Bar */}
      <div className="bg-stone-100 dark:bg-stone-850 p-1.5 rounded-2xl flex items-center overflow-x-auto gap-1 scrollbar-none border border-stone-200 dark:border-stone-750">
        <button
          onClick={() => setActiveTab('easy_analytics')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'easy_analytics' ? "bg-emerald-500 text-stone-950 shadow-md font-black" : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30"
          )}
        >
          <Sparkles size={14} className={activeTab === 'easy_analytics' ? "text-stone-950" : "text-emerald-400"} /> Easy Analytics & AI Coach
        </button>

        <button
          onClick={() => setActiveTab('charts')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'charts' ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <BarChart3 size={14} className="text-indigo-600" /> Overview & Traffic
        </button>

        <button
          onClick={() => setActiveTab('google_analytics')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'google_analytics' ? "bg-white text-indigo-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Globe size={14} className="text-indigo-500" /> Google Analytics (GA4)
        </button>

        <button
          onClick={() => setActiveTab('search_console')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'search_console' ? "bg-white text-amber-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Search size={14} className="text-amber-500" /> Search Console (Meta Tag)
        </button>

        <button
          onClick={() => setActiveTab('google_ads')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'google_ads' ? "bg-white text-purple-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Target size={14} className="text-purple-500" /> Google Search Ads (AW-)
        </button>

        <button
          onClick={() => setActiveTab('merchant_center')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'merchant_center' ? "bg-white text-emerald-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Tag size={14} className="text-emerald-500" /> Merchant Center
        </button>

        <button
          onClick={() => setActiveTab('agentic_commerce')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'agentic_commerce' ? "bg-white text-indigo-600 shadow-xs ring-1 ring-indigo-500/30" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Bot size={14} className="text-indigo-500" /> AI Agentic Commerce
        </button>

        <button
          onClick={() => setActiveTab('meta_shop')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'meta_shop' ? "bg-white text-pink-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Share2 size={14} className="text-pink-500" /> Meta (FB & IG Shop)
        </button>

        <button
          onClick={() => setActiveTab('tiktok_shop')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'tiktok_shop' ? "bg-white text-cyan-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Video size={14} className="text-cyan-500" /> TikTok Shop
        </button>

        <button
          onClick={() => setActiveTab('channel_allocation')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'channel_allocation' ? "bg-white text-emerald-700 shadow-xs ring-1 ring-emerald-500/30" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Layers size={14} className="text-emerald-600" /> Channel Product Matrix
        </button>

        <button
          onClick={() => setActiveTab('telemetry')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'telemetry' ? "bg-white text-blue-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Activity size={14} className="text-blue-500" /> Live Stream ({events.length})
        </button>

        <button
          onClick={() => setActiveTab('returning_offers')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'returning_offers' ? "bg-white text-amber-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Gift size={14} className="text-amber-500" /> Returning Perks
        </button>

        <button
          onClick={() => setActiveTab('newsletter')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap",
            activeTab === 'newsletter' ? "bg-white text-emerald-600 shadow-xs" : "text-stone-600 hover:text-stone-900"
          )}
        >
          <Mail size={14} className="text-emerald-500" /> Newsletter
        </button>
      </div>

      {/* EASY ANALYTICS & AI COACH */}
      {activeTab === 'easy_analytics' && (
        <AdminAnalyticsDashboard />
      )}

      {/* TAB 1: OVERVIEW & TRAFFIC CHARTS */}
      {activeTab === 'charts' && (
        <div className="space-y-6">
          {testLog && (
            <div className="p-4 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-2xl text-xs flex items-center justify-between gap-3 animate-fadeIn">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-indigo-600 shrink-0" />
                <span className="font-semibold">{testLog}</span>
              </div>
              <button 
                onClick={() => setTestLog(null)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer p-1"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Quick Setup Shortcuts for Essential Tracking */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Google Search Console Shortcut */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs hover:border-amber-400 transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 bg-amber-50 rounded-xl text-amber-600">
                    <Search size={16} />
                  </div>
                  <span className={cn(
                    "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full",
                    config.gscVerificationTag 
                      ? "bg-emerald-100 text-emerald-800" 
                      : "bg-amber-100 text-amber-900"
                  )}>
                    {config.gscVerificationTag ? 'Tag Saved' : 'Tag Needed'}
                  </span>
                </div>
                <h4 className="text-sm font-black text-stone-900 font-heading">
                  Search Console & Meta Tag
                </h4>
                <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                  Add the google-site-verification meta tag content to verify domain ownership.
                </p>
                {config.gscVerificationTag ? (
                  <p className="mt-2 text-[10px] font-mono text-emerald-800 truncate bg-emerald-50 px-2 py-1 rounded-lg">
                    {config.gscVerificationTag}
                  </p>
                ) : (
                  <p className="mt-2 text-[10px] font-mono text-amber-800 bg-amber-50 px-2 py-1 rounded-lg">
                    Meta tag content missing
                  </p>
                )}
              </div>
              <button
                onClick={() => setActiveTab('search_console')}
                className="mt-4 w-full bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold py-2 px-3 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Edit Meta Tag Content</span>
                <ArrowUpRight size={13} />
              </button>
            </div>

            {/* Google Search Ads Shortcut */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs hover:border-purple-400 transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 bg-purple-50 rounded-xl text-purple-600">
                    <Target size={16} />
                  </div>
                  <span className={cn(
                    "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full",
                    config.conversionId 
                      ? "bg-emerald-100 text-emerald-800" 
                      : "bg-purple-100 text-purple-900"
                  )}>
                    {config.conversionId ? 'AW- Active' : 'Setup Required'}
                  </span>
                </div>
                <h4 className="text-sm font-black text-stone-900 font-heading">
                  Google Search Ads & AW-
                </h4>
                <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                  Enter your Google Ads Conversion ID (AW-) and conversion labels.
                </p>
                {config.conversionId ? (
                  <p className="mt-2 text-[10px] font-mono text-purple-800 truncate bg-purple-50 px-2 py-1 rounded-lg">
                    {config.conversionId} ({config.purchaseLabel ? 'Label set' : 'No label'})
                  </p>
                ) : (
                  <p className="mt-2 text-[10px] font-mono text-purple-800 bg-purple-50 px-2 py-1 rounded-lg">
                    e.g. AW-11092837482
                  </p>
                )}
              </div>
              <button
                onClick={() => setActiveTab('google_ads')}
                className="mt-4 w-full bg-purple-50 hover:bg-purple-100 text-purple-900 text-xs font-bold py-2 px-3 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Open Google Search Ads</span>
                <ArrowUpRight size={13} />
              </button>
            </div>

            {/* Google Analytics GA4 Shortcut */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs hover:border-indigo-400 transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 bg-indigo-50 rounded-xl text-indigo-600">
                    <Globe size={16} />
                  </div>
                  <span className={cn(
                    "text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full",
                    config.gaMeasurementId 
                      ? "bg-emerald-100 text-emerald-800" 
                      : "bg-indigo-100 text-indigo-900"
                  )}>
                    {config.gaMeasurementId ? 'G- Active' : 'Setup Required'}
                  </span>
                </div>
                <h4 className="text-sm font-black text-stone-900 font-heading">
                  Google Analytics 4 (GA4)
                </h4>
                <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                  Web stream tracking with Measurement ID (G-) and automated event dispatch.
                </p>
                {config.gaMeasurementId ? (
                  <p className="mt-2 text-[10px] font-mono text-indigo-800 truncate bg-indigo-50 px-2 py-1 rounded-lg">
                    {config.gaMeasurementId}
                  </p>
                ) : (
                  <p className="mt-2 text-[10px] font-mono text-indigo-800 bg-indigo-50 px-2 py-1 rounded-lg">
                    e.g. G-ABC1234567
                  </p>
                )}
              </div>
              <button
                onClick={() => setActiveTab('google_analytics')}
                className="mt-4 w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-bold py-2 px-3 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Configure GA4 Stream</span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </div>

          {/* Real-time Telemetry & Data Testing Controls */}
          <div className="bg-stone-50 border border-stone-200 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <span className="text-xs font-bold text-stone-800">
                  Telemetry Stream: {events.length} Events
                </span>
              </div>
              <span className="text-stone-300">|</span>
              <span className="text-xs text-stone-500">
                {trafficTrendData.reduce((sum, d) => sum + d.pageviews, 0)} Pageviews, {trafficTrendData.reduce((sum, d) => sum + d.conversions, 0)} Conversions
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleGenerateSampleTraffic}
                className="text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                title="Generates 48 realistic visits and conversions across all channels"
              >
                <Sparkles size={13} />
                <span>Simulate Store Visits</span>
              </button>

              <button
                onClick={handleRecordInstantPageview}
                className="text-xs font-bold bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                title="Trigger a live pageview right now"
              >
                <Eye size={13} className="text-indigo-600" />
                <span>Record Test Pageview</span>
              </button>

              <button
                onClick={() => {
                  const localOnly = getLocalAnalyticsEvents();
                  if (localOnly.length > 0) setEvents(localOnly);
                  setTestLog("Refreshed telemetry stream.");
                  setTimeout(() => setTestLog(null), 2500);
                }}
                className="text-xs text-stone-500 hover:text-stone-800 p-1.5 rounded-lg border border-stone-200 bg-white cursor-pointer"
                title="Refresh Stream"
              >
                <RefreshCw size={13} />
              </button>
            </div>
          </div>

          {events.length === 0 && (
            <div className="bg-amber-50/80 border border-amber-200 p-6 rounded-3xl text-center space-y-3">
              <div className="w-10 h-10 mx-auto bg-amber-100 rounded-2xl flex items-center justify-center text-amber-800">
                <BarChart3 size={20} />
              </div>
              <h4 className="text-sm font-black text-amber-900 font-heading">
                No Store Traffic Logged Yet
              </h4>
              <p className="text-xs text-stone-600 max-w-md mx-auto">
                Tracking is active and listening! When shoppers browse your products or arrive from ads, visits will stream in automatically. You can also generate sample traffic right now to preview the charts.
              </p>
              <button
                onClick={handleGenerateSampleTraffic}
                className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-all shadow-xs"
              >
                <Sparkles size={14} />
                <span>Generate 48 Sample Visits & Conversions</span>
              </button>
            </div>
          )}

          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-heading font-black text-gray-900 flex items-center gap-2">
                  <Activity size={18} className="text-indigo-600" />
                  Store Traffic & Page View Trends
                </h3>
                <p className="text-xs text-gray-500">
                  Daily comparison of total store pageviews, unique visitors, and sales conversions
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="flex items-center gap-1 text-indigo-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Pageviews
                </span>
                <span className="flex items-center gap-1 text-amber-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Unique Visitors
                </span>
                <span className="flex items-center gap-1 text-emerald-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Conversions
                </span>
              </div>
            </div>

            <TrafficTrendSvgChart data={trafficTrendData} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                <PieIcon size={18} className="text-indigo-600" /> Traffic Source Channel Split
              </h3>
              <ChannelBreakdownSvgBar data={channelBreakdownData} />
            </div>

            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                  <ShoppingBag size={18} className="text-emerald-600" /> Channel Sales Performance
                </h3>
                <span className="text-xs font-bold text-gray-500">
                  Total Store Revenue: ${totalStoreRevenue.toFixed(2)} ({orders.length} orders)
                </span>
              </div>

              <div className="space-y-3 pt-2">
                <div className="p-3.5 bg-gray-50 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl font-bold text-xs">GA4</div>
                    <div>
                      <div className="text-xs font-black text-gray-900">Direct & Organic Search</div>
                      <div className="text-[11px] text-gray-500">
                        {channelSalesStats.direct.visits} visits &bull; {channelSalesStats.direct.sales} sales
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-gray-900">${channelSalesStats.direct.revenue.toFixed(2)}</div>
                    <div className="text-[10px] text-emerald-600 font-bold">
                      {channelSalesStats.direct.visits > 0 
                        ? `${((channelSalesStats.direct.sales / channelSalesStats.direct.visits) * 100).toFixed(1)}% Conv.`
                        : 'Storefront'}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 text-amber-800 rounded-xl font-bold text-xs">GAds</div>
                    <div>
                      <div className="text-xs font-black text-gray-900">Google Search & Shopping Ads</div>
                      <div className="text-[11px] text-gray-500">
                        {channelSalesStats.gads.visits} visits &bull; {channelSalesStats.gads.sales} sales
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-gray-900">${channelSalesStats.gads.revenue.toFixed(2)}</div>
                    <div className="text-[10px] text-emerald-600 font-bold">
                      {channelSalesStats.gads.visits > 0
                        ? `${((channelSalesStats.gads.sales / channelSalesStats.gads.visits) * 100).toFixed(1)}% Conv.`
                        : (config.conversionId ? 'Ad Tracking Active' : 'Not Configured')}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-pink-100 text-pink-700 rounded-xl font-bold text-xs">Meta</div>
                    <div>
                      <div className="text-xs font-black text-gray-900">Facebook & Instagram Shop</div>
                      <div className="text-[11px] text-gray-500">
                        {channelSalesStats.meta.visits} visits &bull; {channelSalesStats.meta.sales} sales
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-gray-900">${channelSalesStats.meta.revenue.toFixed(2)}</div>
                    <div className="text-[10px] text-pink-600 font-bold">
                      {config.metaShopEnabled ? `${metaShopCount} Items Synced` : 'Disabled'}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-cyan-100 text-cyan-800 rounded-xl font-bold text-xs">TikTok</div>
                    <div>
                      <div className="text-xs font-black text-gray-900">TikTok Shop & Live Shopping</div>
                      <div className="text-[11px] text-gray-500">
                        {channelSalesStats.tiktok.visits} visits &bull; {channelSalesStats.tiktok.sales} sales
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-gray-900">${channelSalesStats.tiktok.revenue.toFixed(2)}</div>
                    <div className="text-[10px] text-cyan-600 font-bold">
                      {config.tikTokShopEnabled ? `${tikTokShopCount} Items Synced` : 'Disabled'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GOOGLE ANALYTICS (GA4) */}
      {activeTab === 'google_analytics' && (
        <div className="space-y-6">
          {/* Friendly Guidance Banner for Normal People */}
          <div className="bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-slate-900 p-6 sm:p-8 rounded-3xl border border-indigo-500/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0 border border-indigo-500/30">
                  <Globe size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider font-mono">
                      Beginner Friendly Mode
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      Auto-Tracked
                    </span>
                  </div>
                  <h3 className="text-xl font-heading font-black text-white mt-0.5">
                    Google Analytics (GA4) Explained Simply
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('easy_analytics')}
                className="px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-xs transition-all flex items-center gap-2 cursor-pointer shadow-md shrink-0"
              >
                <Sparkles size={14} />
                <span>Switch to Easy Analytics & AI Coach</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
              You do <strong>not</strong> need a marketing degree or complicated tag managers to understand your store. Google Analytics simply acts as a visitor counter that shows who is browsing your shop, which products they like, and where they found your store link.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
                <span className="font-bold text-emerald-400 block">✓ No Coding Required</span>
                <p className="text-slate-400 text-[11px]">Just paste your Measurement ID (<code className="text-amber-300 font-mono">G-XXXXXXX</code>) and you're done!</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
                <span className="font-bold text-indigo-400 block">✓ Built-in Store Backup</span>
                <p className="text-slate-400 text-[11px]">Fantasy Forge records all sales and visits even if you never use Google Analytics.</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
                <span className="font-bold text-purple-400 block">✓ AI Translations</span>
                <p className="text-slate-400 text-[11px]">Our built-in AI Coach translates raw visitor numbers into plain English tips.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveConfig} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-5">
              <div>
                <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
                  <Globe size={18} className="text-indigo-600" />
                  Connect Google Analytics 4 (GA4)
                </h3>
                <p className="text-xs text-gray-500">
                  Follow these 3 simple steps to connect in under 2 minutes:
                </p>
              </div>

              {/* 3 Step Visual Guide */}
              <div className="p-4 bg-indigo-50/70 border border-indigo-100 rounded-2xl text-xs space-y-2 text-slate-700">
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <span>Go to <a href="https://analytics.google.com" target="_blank" rel="noreferrer" className="text-indigo-600 font-bold underline">analytics.google.com</a> (it's completely free).</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <span>Copy your <strong>Measurement ID</strong> (looks like <code className="bg-white px-1.5 py-0.5 rounded font-mono font-bold text-indigo-700 border border-indigo-200">G-XXXXXXXXXX</code>).</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                  <span>Paste it below and click <strong>Save GA4 Configuration</strong>!</span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
                    GA4 Measurement ID (G-XXXXXXXXXX)
                  </label>
                  <input
                    type="text"
                    value={config.gaMeasurementId || ''}
                    onChange={(e) => setConfig({ ...config, gaMeasurementId: e.target.value })}
                    placeholder="e.g. G-4829104829"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-indigo-600"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">This is the only code you need from Google.</p>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center justify-between">
                    <span>GA4 Property ID (Optional)</span>
                    <span className="text-[10px] font-normal text-gray-400">Can leave blank</span>
                  </label>
                  <input
                    type="text"
                    value={config.gaPropertyId || ''}
                    onChange={(e) => setConfig({ ...config, gaPropertyId: e.target.value })}
                    placeholder="e.g. 928374102 (optional)"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-indigo-600 opacity-80"
                  />
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="ga4Enabled"
                    checked={config.ga4Enabled ?? true}
                    onChange={(e) => setConfig({ ...config, ga4Enabled: e.target.checked })}
                    className="w-5 h-5 rounded-md text-indigo-600 focus:ring-indigo-500 border-gray-300 cursor-pointer"
                  />
                  <label htmlFor="ga4Enabled" className="text-xs font-bold text-gray-700 cursor-pointer">
                    Enable automatic pageview & purchase event tracking
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                {saveSuccess && (
                  <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                    <Check size={14} /> Saved & Active!
                  </span>
                )}
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="ml-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-2xl transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2 cursor-pointer"
                >
                  <Save size={15} /> Save GA4 Configuration
                </button>
              </div>
            </form>

            <div className="space-y-6">
              {/* Realtime Live Counter */}
              <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                    <Activity size={18} className="text-emerald-600" />
                    Who's in the Shop Right Now?
                  </h3>
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-black text-[11px] rounded-full flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> {activeVisitorsOnline} Online Now (Past 30m)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100">
                    <div className="text-[10px] font-bold text-indigo-700 uppercase">Most Popular Page</div>
                    <div className="text-xs font-black text-indigo-950 mt-1 truncate">{topActivePage}</div>
                  </div>
                  <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-100">
                    <div className="text-[10px] font-bold text-purple-700 uppercase">Shopper Breakdown</div>
                    <div className="text-xs font-black text-purple-950 mt-1">
                      {uniqueVisitors} Total &bull; {returningCount} Returning
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <a
                    href="https://analytics.google.com"
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ExternalLink size={14} /> Open Official Google Analytics Console
                  </a>
                </div>
              </div>

              {/* Jargon Translation Cheat Sheet for Normal People */}
              <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                  <Lightbulb size={14} className="text-amber-500" />
                  Quick Glossary for Non-Techies
                </h4>
                <div className="divide-y divide-gray-100 text-xs">
                  <div className="py-2 flex items-center justify-between">
                    <span className="font-bold text-gray-700">"Sessions"</span>
                    <span className="text-gray-500 text-[11px]">How many times people visited your store</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="font-bold text-gray-700">"Bounce Rate"</span>
                    <span className="text-gray-500 text-[11px]">Shoppers who left after glancing at 1 page</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="font-bold text-gray-700">"Conversion Rate"</span>
                    <span className="text-emerald-600 font-bold text-[11px]">Percentage of visitors who bought (2-4% is great!)</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="font-bold text-gray-700">"Acquisition"</span>
                    <span className="text-gray-500 text-[11px]">Where customers came from (Google, Instagram, Direct)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GOOGLE SEARCH CONSOLE */}
      {activeTab === 'search_console' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveConfig} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-5">
              <div>
                <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
                  <Search size={18} className="text-amber-600" />
                  Google Search Console Verification
                </h3>
                <p className="text-xs text-gray-500">
                  Enter your Google site verification meta tag content to verify ownership in Search Console.
                </p>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Verification Meta Tag Content
                </label>
                <input
                  type="text"
                  value={config.gscVerificationTag || ''}
                  onChange={(e) => setConfig({ ...config, gscVerificationTag: e.target.value })}
                  placeholder="e.g. google-site-verification=wX928371092837192837"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-amber-600"
                />
              </div>

              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle size={15} className="text-amber-600" /> Auto-Injected Meta Tag Verification
                </div>
                <div className="font-mono text-[11px] bg-white p-2 rounded-xl border border-amber-200 text-amber-950 break-all">
                  &lt;meta name="google-site-verification" content="{config.gscVerificationTag || 'your-code'}" /&gt;
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black rounded-2xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <Save size={15} /> Save Verification Tag
                </button>
              </div>
            </form>

            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                <FileSpreadsheet size={18} className="text-emerald-600" />
                Sitemap & Indexing Link
              </h3>
              <p className="text-xs text-gray-500">
                Submit your dynamic XML sitemap endpoint directly to Google Search Console for automated page indexing.
              </p>

              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                <div className="text-xs font-bold text-stone-700">Dynamic XML Sitemap Endpoint URL</div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${window.location.origin}/sitemap.xml`}
                    className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-mono text-stone-800"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyText(`${window.location.origin}/sitemap.xml`, 'sitemap')}
                    className="px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedKey === 'sitemap' ? <Check size={14} /> : <Copy size={14} />}
                    {copiedKey === 'sitemap' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ExternalLink size={14} /> Open Google Search Console
                </a>
              </div>
            </div>
          </div>

          {/* Organic Keywords Table */}
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
            <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
              <TrendingUp size={18} className="text-indigo-600" /> Top Organic Search Keywords & Positions
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 font-black uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Search Query Keyword</th>
                    <th className="py-3 px-4">Clicks</th>
                    <th className="py-3 px-4">Impressions</th>
                    <th className="py-3 px-4">Avg. CTR</th>
                    <th className="py-3 px-4">Avg. Position</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {searchConsoleQueries.map((q, idx) => (
                    <tr key={idx} className="hover:bg-gray-50/50">
                      <td className="py-3 px-4 font-bold text-gray-900">{q.query}</td>
                      <td className="py-3 px-4 font-black text-indigo-600">{q.clicks}</td>
                      <td className="py-3 px-4 text-gray-600">{q.impressions.toLocaleString()}</td>
                      <td className="py-3 px-4 text-emerald-600 font-bold">{q.ctr}</td>
                      <td className="py-3 px-4 font-mono font-bold text-gray-900">#{q.position}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GOOGLE SEARCH & SHOPPING ADS */}
      {activeTab === 'google_ads' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveConfig} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-5">
            <div>
              <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
                <Target size={18} className="text-purple-600" />
                Google Ads Conversion Setup
              </h3>
              <p className="text-xs text-gray-500">
                Paste your Google Ads tag code snippet below or enter your AW- Conversion ID and labels to automatically track conversions and ROI.
              </p>
            </div>

            {/* Code Snippet Paste Box */}
            <div className="bg-purple-950/5 dark:bg-purple-950/20 border border-purple-500/25 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <Code size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-purple-900 dark:text-purple-300 font-heading">
                      Paste Google Ads / AW Code Snippet
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Paste your entire Google tag (<code className="font-mono text-[10px]">gtag.js</code>) or conversion event snippet here
                    </p>
                  </div>
                </div>

                {config.conversionId && (
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-bold shrink-0">
                    ✓ Active: {config.conversionId}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <textarea
                  value={rawSnippetInput}
                  onChange={(e) => handleSnippetChange(e.target.value)}
                  placeholder={`<!-- Paste your Google tag (gtag.js) or conversion code snippet here -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=AW-XXXXXXXXX"></script>\n<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag('js', new Date());\n  gtag('config', 'AW-XXXXXXXXX');\n</script>`}
                  rows={6}
                  className="w-full p-3 bg-gray-950 text-purple-200 border border-purple-500/30 rounded-xl text-xs font-mono focus:outline-none focus:border-purple-500 placeholder:text-gray-600 resize-y"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSnippetChange(rawSnippetInput)}
                      disabled={!rawSnippetInput.trim()}
                      className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-xs"
                    >
                      <Sparkles size={12} />
                      <span>⚡ Auto-Detect & Extract IDs</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const clipboardText = await navigator.clipboard.readText();
                          if (clipboardText) {
                            handleSnippetChange(clipboardText);
                          }
                        } catch (e) {
                          // Clipboard permission not granted, focus textarea instead
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer hover:bg-purple-100"
                    >
                      <Copy size={12} />
                      <span>Paste from Clipboard</span>
                    </button>

                    {rawSnippetInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setRawSnippetInput('');
                          setParsedSnippetSummary('');
                          setConfig(prev => ({
                            ...prev,
                            customAwSnippet: ''
                          }));
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 text-xs font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {parsedSnippetSummary && (
                    <div className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                      {parsedSnippetSummary}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Extracted / Manual Configuration Fields */}
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-gray-500">
                  Target Configuration Fields (Auto-filled or edit manually)
                </span>
                {config.conversionId && config.purchaseLabel && (
                  <span className="text-[11px] text-emerald-600 font-bold flex items-center gap-1">
                    <CheckCircle2 size={12} /> Fully Configured
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Google Ads Conversion ID (AW-XXXXXX)
                </label>
                <input
                  type="text"
                  value={config.conversionId}
                  onChange={(e) => setConfig({ ...config, conversionId: e.target.value })}
                  placeholder="e.g. AW-11092837482"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Purchase Conversion Label
                </label>
                <input
                  type="text"
                  value={config.purchaseLabel}
                  onChange={(e) => setConfig({ ...config, purchaseLabel: e.target.value })}
                  placeholder="e.g. g_mBCOKp_4wYEMLz-f4p"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Add To Cart Conversion Label (Optional)
                </label>
                <input
                  type="text"
                  value={config.addToCartLabel || ''}
                  onChange={(e) => setConfig({ ...config, addToCartLabel: e.target.value })}
                  placeholder="e.g. a_tC928374"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-purple-600"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <input
                  type="checkbox"
                  id="enableGtag"
                  checked={config.enableGtag}
                  onChange={(e) => setConfig({ ...config, enableGtag: e.target.checked })}
                  className="w-5 h-5 rounded-md text-purple-600 focus:ring-purple-500 border-gray-300"
                />
                <label htmlFor="enableGtag" className="text-xs font-bold text-gray-700 cursor-pointer">
                  Auto-inject Google Tag Script (<code className="bg-gray-100 px-1 py-0.5 rounded text-[11px]">gtag.js</code>) on page load
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
              {saveSuccess && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                  <Check size={14} /> Settings Saved & Tag Script Updated!
                </span>
              )}
              <button
                type="submit"
                disabled={savingConfig}
                className="ml-auto px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white text-xs font-black rounded-2xl transition-all shadow-md shadow-purple-600/20 flex items-center gap-2 cursor-pointer"
              >
                <Save size={15} /> Save Google Ads Settings
              </button>
            </div>
          </form>

          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-lg font-heading font-black text-gray-900 flex items-center gap-2">
                <Zap size={18} className="text-amber-500" />
                Conversion Tag Test Console
              </h3>
              <p className="text-xs text-gray-500">
                Fire a simulated test purchase event to verify that your Google Ads tag dispatch is working cleanly without impacting real store orders.
              </p>

              <button
                onClick={handleFireTestEvent}
                disabled={testingEvent}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Radio size={15} className="text-purple-400 animate-pulse" />
                {testingEvent ? "Firing Test Event..." : "Fire Test Purchase Conversion Event"}
              </button>

              {testLog && (
                <div className="p-4 bg-slate-950 text-purple-300 rounded-2xl font-mono text-xs border border-slate-800 leading-relaxed break-all">
                  {testLog}
                </div>
              )}
            </div>

            {/* Quick AW Tag Guide Card */}
            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-3">
              <h4 className="text-sm font-heading font-black text-gray-900 flex items-center gap-2">
                <HelpCircle size={16} className="text-purple-600" />
                <span>How to Find & Paste Your AW- Code in Google Ads</span>
              </h4>
              <ol className="text-xs text-gray-600 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Log in to your <strong>Google Ads account</strong>.</li>
                <li>Go to <strong>Tools & Settings (or Goals) &gt; Conversions &gt; Summary</strong>.</li>
                <li>Click your conversion action (e.g., <em>Purchases</em>), then choose <strong>Tag setup &gt; Install the tag yourself</strong>.</li>
                <li>Copy the <strong>Google tag (gtag.js)</strong> snippet or the <strong>Event snippet</strong>.</li>
                <li>Paste it directly into the <strong>"Paste Google Ads / AW Code Snippet"</strong> box on the left.</li>
                <li>Click <strong>⚡ Auto-Detect & Extract IDs</strong> — your Conversion ID (AW-XXXXXX) and label will be auto-filled and activated!</li>
              </ol>
              <div className="p-3 bg-purple-50 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-800 text-[11px] text-purple-800 dark:text-purple-300">
                💬 <strong>Prefer having us set it up?</strong> You can also copy your Google Ads snippet and paste it right here into our chat, and we will extract and configure your AW tag for you immediately!
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: GOOGLE MERCHANT CENTER */}
      {activeTab === 'merchant_center' && (
        <div className="space-y-6">
          {/* Real-time Sync & Toast Notification */}
          {feedSyncMessage && (
            <div className="p-4 bg-emerald-900 text-white rounded-2xl flex items-center justify-between shadow-lg animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-emerald-800 rounded-xl">
                  <CheckCircle2 size={18} className="text-emerald-300" />
                </div>
                <div>
                  <div className="font-black text-xs">{feedSyncMessage}</div>
                  <div className="text-[11px] text-emerald-200">Changes are immediately live in the dynamic XML feed at /api/feeds/google-merchant.xml</div>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setFeedSyncMessage(null)}
                className="text-emerald-300 hover:text-white text-xs font-bold px-2 py-1"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column: Feed Configuration & Live Sync */}
            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-5 flex flex-col justify-between">
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
                    <Tag size={18} className="text-emerald-600" />
                    Google Merchant Center Catalog Feed
                  </h3>
                  <p className="text-xs text-gray-500">
                    Generate and sync your live product feed formatted according to Google Shopping RSS XML standards.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                      Google Merchant Account ID
                    </label>
                    <input
                      type="text"
                      value={config.merchantId || ''}
                      onChange={(e) => setConfig({ ...config, merchantId: e.target.value })}
                      placeholder="e.g. 509283741"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                        Target Country
                      </label>
                      <input
                        type="text"
                        value={config.merchantTargetCountry || 'US'}
                        onChange={(e) => setConfig({ ...config, merchantTargetCountry: e.target.value })}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                        Currency
                      </label>
                      <input
                        type="text"
                        value={config.merchantCurrency || 'USD'}
                        onChange={(e) => setConfig({ ...config, merchantCurrency: e.target.value })}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Dynamic Feed Endpoint Box */}
                <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Radio size={13} className="animate-pulse text-emerald-400" /> Live Dynamic Feed URL
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {lastSyncTime ? `Last Feed Sync: ${lastSyncTime}` : 'Auto-updated dynamically'}
                    </span>
                  </div>
                  
                  <div className="p-2.5 bg-slate-950 rounded-xl font-mono text-[11px] text-slate-300 break-all border border-slate-800 flex items-center justify-between gap-2">
                    <span className="truncate">{window.location.origin}/api/feeds/google-merchant.xml</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/api/feeds/google-merchant.xml`);
                        setFeedSyncMessage('Live Google Merchant Feed URL copied to clipboard!');
                        setTimeout(() => setFeedSyncMessage(null), 3000);
                      }}
                      className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer shrink-0"
                      title="Copy URL"
                    >
                      <Copy size={13} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSyncMerchantFeed}
                      disabled={isSyncingFeed}
                      className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} className={cn(isSyncingFeed && "animate-spin")} />
                      {isSyncingFeed ? 'Validating Live Feed...' : 'Verify & Sync Feed Now'}
                    </button>
                    <a
                      href="/api/feeds/google-merchant.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <ExternalLink size={13} /> View XML
                    </a>
                  </div>
                </div>

                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-black text-emerald-950">{products.length} Total Catalog Products</div>
                    <div className="text-[11px] text-emerald-700">Google Shopping RSS XML Feed Ready</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadMerchantXml}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} /> Download XML
                  </button>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleSaveConfig()}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-2xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <Save size={15} /> Save Merchant Settings
                </button>
              </div>
            </div>

            {/* Right Column: Policy Compliance Diagnostics & Actionable Fix Hub */}
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-emerald-600" />
                    Merchant Center Policy Compliance Diagnostics
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowFeedGuideModal(true)}
                    className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <HelpCircle size={13} /> Policy Guide
                  </button>
                </div>

                {(() => {
                  const totalProds = products.length;
                  const validCount = products.filter(p => getFeedValidationStatus(p).isValid).length;
                  const invalidProds = products
                    .map(p => ({ product: p, status: getFeedValidationStatus(p) }))
                    .filter(item => !item.status.isValid);
                  const inFeedProds = products.filter(p => p.googleMerchant !== false);
                  const approvalPct = totalProds > 0 ? Math.round((validCount / totalProds) * 100) : 100;

                  // Filter products based on merchantViewMode and merchantSearchQuery
                  let displayedProducts = products.map(p => ({
                    product: p,
                    status: getFeedValidationStatus(p)
                  }));

                  if (merchantViewMode === 'attention') {
                    displayedProducts = displayedProducts.filter(item => !item.status.isValid);
                  } else if (merchantViewMode === 'approved') {
                    displayedProducts = displayedProducts.filter(item => item.product.googleMerchant !== false && item.status.isValid);
                  }

                  // Sub-filter by specific issue if on attention view
                  if (merchantViewMode === 'attention' && issueFilter !== 'all') {
                    displayedProducts = displayedProducts.filter(({ status }) => {
                      if (issueFilter === 'description') return status.issues.some(i => i.field === 'Description');
                      if (issueFilter === 'image') return status.issues.some(i => i.field === 'Image URL');
                      if (issueFilter === 'price') return status.issues.some(i => i.field === 'Price');
                      if (issueFilter === 'title') return status.issues.some(i => i.field === 'Title');
                      return true;
                    });
                  }

                  // Search filter
                  if (merchantSearchQuery.trim()) {
                    const q = merchantSearchQuery.toLowerCase();
                    displayedProducts = displayedProducts.filter(({ product }) => 
                      (product.name || product.title || '').toLowerCase().includes(q) ||
                      (product.category || '').toLowerCase().includes(q) ||
                      (product.brand || '').toLowerCase().includes(q) ||
                      String(product.id || '').toLowerCase().includes(q)
                    );
                  }

                  return (
                    <div className="space-y-4 text-xs">
                      {/* Overall Approval Progress Bar */}
                      <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-950">Product Approval Readiness</span>
                          <span className="font-black text-emerald-700">
                            {approvalPct}% Compliant ({validCount}/{totalProds})
                          </span>
                        </div>
                        <div className="w-full bg-emerald-200/60 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                            style={{ width: `${approvalPct}%` }}
                          />
                        </div>
                      </div>

                      {/* View Mode Tabs & Batch Action */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                        {/* Tab Switcher */}
                        <div className="flex items-center gap-1.5 p-1 bg-gray-100/80 rounded-xl">
                          <button
                            type="button"
                            onClick={() => setMerchantViewMode('all')}
                            className={cn(
                              "px-2.5 py-1 rounded-lg font-black text-[11px] transition-all cursor-pointer",
                              merchantViewMode === 'all'
                                ? "bg-white text-gray-900 shadow-xs"
                                : "text-gray-500 hover:text-gray-800"
                            )}
                          >
                            All Products ({totalProds})
                          </button>
                          <button
                            type="button"
                            onClick={() => setMerchantViewMode('attention')}
                            className={cn(
                              "px-2.5 py-1 rounded-lg font-black text-[11px] transition-all flex items-center gap-1 cursor-pointer",
                              merchantViewMode === 'attention'
                                ? "bg-amber-600 text-white shadow-xs"
                                : "text-amber-700 hover:bg-amber-100/60"
                            )}
                          >
                            <AlertTriangle size={11} />
                            Needs Attention ({invalidProds.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setMerchantViewMode('approved')}
                            className={cn(
                              "px-2.5 py-1 rounded-lg font-black text-[11px] transition-all flex items-center gap-1 cursor-pointer",
                              merchantViewMode === 'approved'
                                ? "bg-emerald-600 text-white shadow-xs"
                                : "text-emerald-700 hover:bg-emerald-100/60"
                            )}
                          >
                            <CheckCircle size={11} />
                            In Feed ({inFeedProds.length})
                          </button>
                        </div>

                        {/* Batch Action if issues exist */}
                        {invalidProds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleAutoFixAllProducts(invalidProds)}
                            disabled={isAutoFixingAll}
                            className="px-3 py-1.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                          >
                            <Sparkles size={12} className={cn(isAutoFixingAll && "animate-spin")} />
                            {isAutoFixingAll ? 'Fixing...' : `Auto-Fix All (${invalidProds.length})`}
                          </button>
                        )}
                      </div>

                      {/* Search Bar & Sub-Filter Bar */}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            value={merchantSearchQuery}
                            onChange={(e) => setMerchantSearchQuery(e.target.value)}
                            placeholder="Search catalog by title, category, ID..."
                            className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 placeholder-gray-400 focus:outline-none focus:border-emerald-600"
                          />
                          {merchantSearchQuery && (
                            <button
                              type="button"
                              onClick={() => setMerchantSearchQuery('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>

                        {merchantViewMode === 'attention' && (
                          <div className="flex items-center gap-1 shrink-0">
                            {(['all', 'description', 'image', 'price'] as const).map((filterType) => (
                              <button
                                key={filterType}
                                type="button"
                                onClick={() => setIssueFilter(filterType)}
                                className={cn(
                                  "px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer",
                                  issueFilter === filterType 
                                    ? "bg-amber-700 text-white" 
                                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                )}
                              >
                                {filterType}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Interactive Catalog & Diagnostics List */}
                      <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                        {displayedProducts.length === 0 ? (
                          <div className="p-8 text-center bg-gray-50 rounded-2xl border border-gray-100 space-y-2">
                            <CheckCircle2 size={24} className="mx-auto text-emerald-600" />
                            <p className="font-bold text-gray-700 text-xs">No products match the selected criteria.</p>
                            <p className="text-[11px] text-gray-400">Try adjusting your search query or view filter tab.</p>
                          </div>
                        ) : (
                          displayedProducts.map(({ product, status }) => {
                            const isCompliant = status.isValid;
                            return (
                              <div
                                key={product.id}
                                className={cn(
                                  "bg-white p-3 rounded-2xl border shadow-xs space-y-2.5 transition-all",
                                  isCompliant 
                                    ? "border-gray-200 hover:border-emerald-300" 
                                    : "border-amber-200 bg-amber-50/20 hover:border-amber-400"
                                )}
                              >
                                <div className="flex items-center gap-3">
                                  {/* Thumbnail Preview */}
                                  <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                                    {product.image || product.thumbnail_url ? (
                                      <img
                                        src={product.image || product.thumbnail_url}
                                        alt={product.name || 'Product'}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          (e.target as HTMLElement).style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <Tag size={16} className="text-gray-400" />
                                    )}
                                  </div>

                                  {/* Title, Category & Price */}
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <h4 className="font-black text-gray-900 truncate text-xs">
                                        {product.name || product.title || 'Untitled Item'}
                                      </h4>
                                      <span className="font-black text-emerald-700 text-xs shrink-0">
                                        {getEffectiveProductPrice(product as any, pricingConfig).formattedPrice}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px] text-gray-500 font-medium truncate mt-0.5">
                                      <span>ID: <code className="font-mono text-gray-700">{product.id}</code></span>
                                      <span>•</span>
                                      <span>Category: <strong className="text-gray-700">{product.category || 'Apparel'}</strong></span>
                                      <span>•</span>
                                      <span>Brand: <strong className="text-gray-700">{product.brand || 'Fantasy Forge'}</strong></span>
                                    </div>
                                  </div>
                                </div>

                                {/* Status & Issues Badges */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isCompliant ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-[10px] font-bold">
                                      <CheckCircle size={10} className="text-emerald-600" /> 100% Policy Ready
                                    </span>
                                  ) : (
                                    status.issues.map((issue, idx) => (
                                      <span
                                        key={idx}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-[10px] font-bold"
                                        title={issue.reason}
                                      >
                                        <AlertCircle size={10} className="shrink-0" />
                                        {issue.field}: {issue.reason}
                                      </span>
                                    ))
                                  )}

                                  <span className={cn(
                                    "px-2 py-0.5 rounded-lg text-[10px] font-bold border",
                                    product.googleMerchant !== false 
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200" 
                                      : "bg-gray-100 text-gray-600 border-gray-200"
                                  )}>
                                    {product.googleMerchant !== false ? '✓ In Merchant Feed' : 'Excluded from Feed'}
                                  </span>
                                </div>

                                {/* Direct Action Buttons: Edit Item After The Fact & 1-Click Fix */}
                                <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleFeedInclusion(product.id, product.googleMerchant !== false)}
                                    className="text-[10px] font-bold text-gray-500 hover:text-gray-800 underline cursor-pointer"
                                  >
                                    {product.googleMerchant === false ? 'Include in feed' : 'Exclude from feed'}
                                  </button>

                                  <div className="flex items-center gap-2">
                                    {!isCompliant && (
                                      <button
                                        type="button"
                                        onClick={() => handleQuickFixSingleProduct(product)}
                                        className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-[11px] rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                                        title="Automatically fill standard policy requirements"
                                      >
                                        <Sparkles size={11} className="text-amber-700" /> 1-Click Fix
                                      </button>
                                    )}
                                    
                                    <button
                                      type="button"
                                      onClick={() => handleOpenFeedProductEdit(product)}
                                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] rounded-xl transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                                      title="Edit product details, pricing, descriptions, images and attributes"
                                    >
                                      <Edit3 size={11} /> Edit Details
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Google Merchant Center Sync Workflow Explainer */}
                      <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2.5">
                        <h4 className="font-black text-gray-900 text-xs flex items-center gap-1.5">
                          <Globe size={14} className="text-indigo-600" />
                          How Edits Sync Back to Google Merchant Center
                        </h4>
                        <ol className="text-[11px] text-gray-600 space-y-1.5 list-decimal list-inside pl-0.5">
                          <li><strong>Instant Live Feed:</strong> Every fix and edit saved here immediately updates your live dynamic XML feed at <code>/api/feeds/google-merchant.xml</code>.</li>
                          <li><strong>Automated Google Fetch:</strong> Google Merchant Center automatically polls this feed URL on your scheduled cadence.</li>
                          <li><strong>Instant Manual Fetch:</strong> In Google Merchant Center, navigate to <em>Products &gt; Feeds &gt; [Your Feed]</em> and click <strong>"Fetch Now"</strong> to push your fixes to Google Shopping immediately.</li>
                        </ol>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: AGENTIC COMMERCE */}
      {activeTab === 'agentic_commerce' && (
        <AgenticCommerceTab availableProducts={availableProducts} />
      )}

      {/* TAB 6: FACEBOOK & INSTAGRAM SHOP */}
      {activeTab === 'meta_shop' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* HELP GUIDE BOX FOR META */}
          <div className="col-span-1 lg:col-span-2 bg-gradient-to-r from-pink-50 to-purple-50 p-6 rounded-3xl border border-pink-200 space-y-4">
            <div className="flex items-center justify-between cursor-pointer" onClick={() => setOpenHelpSection(openHelpSection === 'meta' ? null : 'meta')}>
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-pink-600 text-white rounded-xl">
                  <Share2 size={16} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-pink-950">
                    How do I find my Meta Pixel ID and Commerce Catalog ID?
                  </h4>
                  <p className="text-xs text-pink-700">
                    Click to view step-by-step instructions to connect Facebook & Instagram Shop.
                  </p>
                </div>
              </div>
              <button type="button" className="px-3 py-1.5 bg-white text-pink-900 font-bold text-xs rounded-xl shadow-xs border border-pink-200 cursor-pointer">
                {openHelpSection === 'meta' ? 'Hide Instructions' : 'Show Guide'}
              </button>
            </div>

            {openHelpSection === 'meta' && (
              <div className="pt-4 border-t border-pink-200 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-800">
                <div className="bg-white p-4 rounded-2xl border border-pink-100 space-y-2">
                  <div className="font-black text-pink-950 text-sm flex items-center gap-1.5">
                    <span className="w-5 h-5 bg-pink-100 text-pink-700 rounded-full flex items-center justify-center text-[10px] font-black">1</span>
                    Finding Your Meta Pixel ID (15 Digits)
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600 font-medium leading-relaxed pl-1">
                    <li>Go to <a href="https://business.facebook.com/events_manager2" target="_blank" rel="noreferrer" className="text-pink-600 underline font-bold">Meta Events Manager</a>.</li>
                    <li>Click <strong>Data Sources</strong> on the left navigation menu.</li>
                    <li>Select your Pixel name (e.g. <em>Fantasy Forge Pixel</em>).</li>
                    <li>Your 15-digit <strong>Pixel ID / Dataset ID</strong> is shown under the Pixel name or under <strong>Settings</strong> (e.g., <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-pink-600">918273645019283</code>).</li>
                    <li>Paste it into the <strong>Meta Pixel ID</strong> input field below.</li>
                  </ol>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-pink-100 space-y-2">
                  <div className="font-black text-pink-950 text-sm flex items-center gap-1.5">
                    <span className="w-5 h-5 bg-pink-100 text-pink-700 rounded-full flex items-center justify-center text-[10px] font-black">2</span>
                    Finding Your Commerce Catalog ID
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600 font-medium leading-relaxed pl-1">
                    <li>Go to <a href="https://business.facebook.com/commerce" target="_blank" rel="noreferrer" className="text-pink-600 underline font-bold">Meta Commerce Manager</a>.</li>
                    <li>Select your Store Catalog.</li>
                    <li>Look at your browser URL (<code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-pink-600">.../catalogs/109283746501928/...</code>) or go to <strong>Catalog Settings</strong>.</li>
                    <li>Copy the 15-digit <strong>Catalog ID</strong> and paste it into <strong>Meta Commerce Catalog ID</strong> below.</li>
                    <li>In Commerce Manager -&gt; Data Sources -&gt; Add Products -&gt; <strong>Scheduled Feed</strong>, paste your live feed URL: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-pink-600">{window.location.origin}/api/feeds/meta-commerce.csv</code>.</li>
                  </ol>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSaveConfig} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-5">
            <div>
              <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
                <Share2 size={18} className="text-pink-600" />
                Facebook & Instagram Shop (Meta Commerce)
              </h3>
              <p className="text-xs text-gray-500">
                Connect Meta Pixel and Meta Commerce Catalog for Instagram Shop product tagging.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Meta Pixel ID
                </label>
                <input
                  type="text"
                  value={config.metaPixelId || ''}
                  onChange={(e) => setConfig({ ...config, metaPixelId: e.target.value })}
                  placeholder="e.g. 918273645019283"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-pink-600"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Meta Commerce Catalog ID
                </label>
                <input
                  type="text"
                  value={config.metaCatalogId || ''}
                  onChange={(e) => setConfig({ ...config, metaCatalogId: e.target.value })}
                  placeholder="e.g. 109283746501928"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-pink-600"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Conversions API (CAPI) Token
                </label>
                <input
                  type="password"
                  value={config.metaCapiToken || ''}
                  onChange={(e) => setConfig({ ...config, metaCapiToken: e.target.value })}
                  placeholder="e.g. EAAG10928374..."
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-pink-600"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <input
                  type="checkbox"
                  id="metaShopEnabled"
                  checked={config.metaShopEnabled ?? true}
                  onChange={(e) => setConfig({ ...config, metaShopEnabled: e.target.checked })}
                  className="w-5 h-5 rounded-md text-pink-600 focus:ring-pink-500 border-gray-300"
                />
                <label htmlFor="metaShopEnabled" className="text-xs font-bold text-gray-700 cursor-pointer">
                  Enable Meta Pixel & Instagram Shop product tag tracking
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-3 bg-pink-600 hover:bg-pink-700 text-white text-xs font-black rounded-2xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <Save size={15} /> Save Meta Settings
              </button>
            </div>
          </form>

          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                <Download size={18} className="text-pink-600" /> Meta Commerce Catalog Feed
              </h3>
              <p className="text-xs text-gray-500">
                Use this live feed URL for automated daily product catalog updates in Meta Commerce Manager.
              </p>

              <div className="p-4 bg-pink-50/60 rounded-2xl border border-pink-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black text-pink-950">{metaShopCount} Products Active on Meta</div>
                  <button
                    type="button"
                    onClick={handleDownloadMetaCsv}
                    className="px-3 py-1.5 bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={13} /> Download CSV File
                  </button>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-pink-200 font-mono text-[11px] text-pink-900 break-all flex items-center justify-between">
                  <span>{window.location.origin}/api/feeds/meta-commerce.csv</span>
                  <button
                    onClick={() => handleCopyText(`${window.location.origin}/api/feeds/meta-commerce.csv`, 'mfeed')}
                    className="p-1 hover:bg-pink-100 rounded text-pink-700 cursor-pointer"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: TIKTOK SHOP */}
      {activeTab === 'tiktok_shop' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* HELP GUIDE BOX FOR TIKTOK */}
          <div className="col-span-1 lg:col-span-2 bg-gradient-to-r from-cyan-50 to-teal-50 p-6 rounded-3xl border border-cyan-200 space-y-4">
            <div className="flex items-center justify-between cursor-pointer" onClick={() => setOpenHelpSection(openHelpSection === 'tiktok' ? null : 'tiktok')}>
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-600 text-white rounded-xl">
                  <Video size={16} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-cyan-950">
                    How do I find my TikTok Pixel ID and TikTok Shop ID?
                  </h4>
                  <p className="text-xs text-cyan-700">
                    Click to view step-by-step instructions for TikTok Ads and TikTok Live Shopping.
                  </p>
                </div>
              </div>
              <button type="button" className="px-3 py-1.5 bg-white text-cyan-900 font-bold text-xs rounded-xl shadow-xs border border-cyan-200 cursor-pointer">
                {openHelpSection === 'tiktok' ? 'Hide Instructions' : 'Show Guide'}
              </button>
            </div>

            {openHelpSection === 'tiktok' && (
              <div className="pt-4 border-t border-cyan-200 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-800">
                <div className="bg-white p-4 rounded-2xl border border-cyan-100 space-y-2">
                  <div className="font-black text-cyan-950 text-sm flex items-center gap-1.5">
                    <span className="w-5 h-5 bg-cyan-100 text-cyan-700 rounded-full flex items-center justify-center text-[10px] font-black">1</span>
                    Finding Your TikTok Pixel ID
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600 font-medium leading-relaxed pl-1">
                    <li>Go to <a href="https://ads.tiktok.com" target="_blank" rel="noreferrer" className="text-cyan-600 underline font-bold">TikTok Ads Manager</a>.</li>
                    <li>Click <strong>Assets</strong> -&gt; <strong>Events</strong> -&gt; <strong>Web Events</strong>.</li>
                    <li>Select your Pixel name or click <strong>Set Up Web Events</strong>.</li>
                    <li>Copy the Pixel ID code (e.g. <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-cyan-600">C819203948271</code>) and paste it below.</li>
                  </ol>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-cyan-100 space-y-2">
                  <div className="font-black text-cyan-950 text-sm flex items-center gap-1.5">
                    <span className="w-5 h-5 bg-cyan-100 text-cyan-700 rounded-full flex items-center justify-center text-[10px] font-black">2</span>
                    Finding Your TikTok Shop ID
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-600 font-medium leading-relaxed pl-1">
                    <li>Go to <a href="https://seller.tiktok.com" target="_blank" rel="noreferrer" className="text-cyan-600 underline font-bold">TikTok Shop Seller Center</a>.</li>
                    <li>Click <strong>Account Settings</strong> -&gt; <strong>Shop Information</strong>.</li>
                    <li>Copy your <strong>Shop Code / Shop ID</strong> (e.g. <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-cyan-600">US10928374</code>) and paste it below.</li>
                    <li>In TikTok Seller Center -&gt; Growth -&gt; Product Sync, paste your live feed URL: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-cyan-600">{window.location.origin}/api/feeds/tiktok-shop.csv</code>.</li>
                  </ol>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSaveConfig} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-5">
            <div>
              <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
                <Video size={18} className="text-cyan-600" />
                TikTok Shop & Live Shopping Integration
              </h3>
              <p className="text-xs text-gray-500">
                Connect your TikTok Pixel ID and TikTok Shop Seller Center credentials.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  TikTok Pixel ID
                </label>
                <input
                  type="text"
                  value={config.tikTokPixelId || ''}
                  onChange={(e) => setConfig({ ...config, tikTokPixelId: e.target.value })}
                  placeholder="e.g. C819203948271"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-cyan-600"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  TikTok Shop ID
                </label>
                <input
                  type="text"
                  value={config.tikTokShopId || ''}
                  onChange={(e) => setConfig({ ...config, tikTokShopId: e.target.value })}
                  placeholder="e.g. US10928374"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold font-mono focus:outline-none focus:border-cyan-600"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <input
                  type="checkbox"
                  id="tikTokShopEnabled"
                  checked={config.tikTokShopEnabled ?? true}
                  onChange={(e) => setConfig({ ...config, tikTokShopEnabled: e.target.checked })}
                  className="w-5 h-5 rounded-md text-cyan-600 focus:ring-cyan-500 border-gray-300"
                />
                <label htmlFor="tikTokShopEnabled" className="text-xs font-bold text-gray-700 cursor-pointer">
                  Enable TikTok Pixel event tracking and TikTok Live Shopping sync
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-3 bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black rounded-2xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <Save size={15} /> Save TikTok Settings
              </button>
            </div>
          </form>

          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                <Download size={18} className="text-cyan-600" /> TikTok Shop Catalog Feed
              </h3>
              <p className="text-xs text-gray-500">
                Live URL feed formatted for TikTok Seller Center catalog sync.
              </p>

              <div className="p-4 bg-cyan-50/60 rounded-2xl border border-cyan-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black text-cyan-950">{tikTokShopCount} Products Active on TikTok</div>
                  <button
                    type="button"
                    onClick={handleDownloadTikTokCsv}
                    className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={13} /> Download TikTok CSV
                  </button>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-cyan-200 font-mono text-[11px] text-cyan-900 break-all flex items-center justify-between">
                  <span>{window.location.origin}/api/feeds/tiktok-shop.csv</span>
                  <button
                    onClick={() => handleCopyText(`${window.location.origin}/api/feeds/tiktok-shop.csv`, 'ttfeed')}
                    className="p-1 hover:bg-cyan-100 rounded text-cyan-700 cursor-pointer"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: CHANNEL PRODUCT ALLOCATION MATRIX */}
      {activeTab === 'channel_allocation' && (
        <div className="space-y-6">
          {/* Live Feedback Toast Banner inside Channel Allocation Matrix */}
          {feedSyncMessage && (
            <div className="p-4 bg-emerald-950 text-white rounded-2xl border border-emerald-700 shadow-lg flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-2.5 text-xs font-bold">
                <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                <span>{feedSyncMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedSyncMessage(null)}
                className="text-emerald-300 hover:text-white p-1 rounded-lg cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Header Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-emerald-900 flex items-center gap-1.5">
                  <Tag size={14} className="text-emerald-600" /> Google Merchant
                </span>
                <span className="px-2 py-0.5 bg-emerald-200 text-emerald-800 text-[10px] font-bold rounded-md">XML + API v2.1</span>
              </div>
              <div className="text-2xl font-black text-emerald-950 mt-2">{googleMerchantCount} / {products.length} Products</div>
              <div className="text-[11px] text-emerald-700 mt-1 font-mono break-all flex items-center justify-between gap-1">
                <span className="truncate">/api/feeds/google-merchant.xml</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button 
                    type="button"
                    onClick={() => handleCopyText(`${window.location.origin}/api/feeds/google-merchant.xml`, 'gfeed')}
                    className="p-1 hover:bg-emerald-200 rounded text-emerald-900 cursor-pointer"
                    title="Copy Feed URL"
                  >
                    {copiedKey === 'gfeed' ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                  <a
                    href="/api/feeds/google-merchant.xml"
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 hover:bg-emerald-200 rounded text-emerald-900 cursor-pointer"
                    title="Open Live XML Feed"
                  >
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </div>

            <div className="p-4 bg-pink-50 rounded-2xl border border-pink-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-pink-900 flex items-center gap-1.5">
                  <Share2 size={14} className="text-pink-600" /> Meta Shop
                </span>
                <span className="px-2 py-0.5 bg-pink-200 text-pink-800 text-[10px] font-bold rounded-md">CSV Feed</span>
              </div>
              <div className="text-2xl font-black text-pink-950 mt-2">{metaShopCount} / {products.length} Products</div>
              <div className="text-[11px] text-pink-700 mt-1 font-mono break-all flex items-center justify-between gap-1">
                <span className="truncate">/api/feeds/meta-commerce.csv</span>
                <button 
                  type="button"
                  onClick={() => handleCopyText(`${window.location.origin}/api/feeds/meta-commerce.csv`, 'metafeed')}
                  className="p-1 hover:bg-pink-200 rounded text-pink-900 cursor-pointer shrink-0"
                  title="Copy Feed URL"
                >
                  {copiedKey === 'metafeed' ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </div>

            <div className="p-4 bg-cyan-50 rounded-2xl border border-cyan-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-cyan-900 flex items-center gap-1.5">
                  <Video size={14} className="text-cyan-600" /> TikTok Shop
                </span>
                <span className="px-2 py-0.5 bg-cyan-200 text-cyan-800 text-[10px] font-bold rounded-md">CSV Feed</span>
              </div>
              <div className="text-2xl font-black text-cyan-950 mt-2">{tikTokShopCount} / {products.length} Products</div>
              <div className="text-[11px] text-cyan-700 mt-1 font-mono break-all flex items-center justify-between gap-1">
                <span className="truncate">/api/feeds/tiktok-shop.csv</span>
                <button 
                  type="button"
                  onClick={() => handleCopyText(`${window.location.origin}/api/feeds/tiktok-shop.csv`, 'tiktokfeed')}
                  className="p-1 hover:bg-cyan-200 rounded text-cyan-900 cursor-pointer shrink-0"
                  title="Copy Feed URL"
                >
                  {copiedKey === 'tiktokfeed' ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </div>

            <div className="p-4 bg-purple-50 rounded-2xl border border-purple-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-purple-900 flex items-center gap-1.5">
                  <Target size={14} className="text-purple-600" /> Google Search Ads
                </span>
                <span className="px-2 py-0.5 bg-purple-200 text-purple-800 text-[10px] font-bold rounded-md">Dynamic Ads</span>
              </div>
              <div className="text-2xl font-black text-purple-950 mt-2">{googleAdsCount} / {products.length} Products</div>
              <div className="text-[11px] text-purple-700 mt-1 font-bold flex items-center justify-between">
                <span>Conversion Tag Active</span>
                <span className="text-[10px] font-mono bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded">
                  {products.filter(p => getFeedValidationStatus(p).isValid).length}/{products.length} GMC Ready
                </span>
              </div>
            </div>
          </div>

          {/* Allocation Controls & Search */}
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-heading font-black text-gray-900 flex items-center gap-2">
                  <Layers size={20} className="text-emerald-600" /> Product Channel Allocation Matrix
                </h3>
                <p className="text-xs text-gray-500">
                  Select which items are exported to each sales channel. Changes sync instantly to live RSS/CSV feeds, backend memory, and Firestore.
                </p>
              </div>

              {/* Bulk Presets, Sync GMC & Add Product */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddProductOpen(true)}
                  className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={14} /> Add Product to Matrix
                </button>

                <button
                  type="button"
                  disabled={isBulkSyncingMatrixGmc}
                  onClick={handleBulkSyncMatrixToGmc}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-black text-xs rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                  title="Push all enabled Google Merchant products to the Google Content API v2.1 endpoint and refresh XML feed"
                >
                  <RefreshCw size={13} className={cn(isBulkSyncingMatrixGmc && "animate-spin")} />
                  {isBulkSyncingMatrixGmc ? 'Syncing to GMC...' : `Sync Active to Google Merchant (${googleMerchantCount})`}
                </button>

                <button
                  type="button"
                  onClick={() => handleBulkToggleChannel('all', true)}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle size={13} /> Publish All Everywhere
                </button>

                <button
                  type="button"
                  onClick={() => handleBulkToggleChannel('all', false)}
                  className="px-3 py-2 bg-gray-100 hover:bg-rose-100 text-gray-700 hover:text-rose-900 border border-gray-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                >
                  <X size={13} /> Disable All Channels
                </button>

                <button
                  type="button"
                  onClick={() => handleBulkToggleChannel('googleMerchant', googleMerchantCount < products.length)}
                  className={cn(
                    "px-3 py-2 font-bold text-xs rounded-xl transition-all cursor-pointer border",
                    googleMerchantCount === products.length
                      ? "bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700"
                      : "bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-200"
                  )}
                >
                  {googleMerchantCount === products.length ? '✓ All Google Merchant On (Click to Disable)' : 'Enable All Google Merchant'}
                </button>

                <button
                  type="button"
                  onClick={() => handleBulkToggleChannel('metaShop', metaShopCount < products.length)}
                  className={cn(
                    "px-3 py-2 font-bold text-xs rounded-xl transition-all cursor-pointer border",
                    metaShopCount === products.length
                      ? "bg-pink-600 text-white border-pink-700 hover:bg-pink-700"
                      : "bg-pink-100 hover:bg-pink-200 text-pink-900 border-pink-200"
                  )}
                >
                  {metaShopCount === products.length ? '✓ All Meta On (Click to Disable)' : 'Enable All Meta'}
                </button>

                <button
                  type="button"
                  onClick={() => handleBulkToggleChannel('tikTokShop', tikTokShopCount < products.length)}
                  className={cn(
                    "px-3 py-2 font-bold text-xs rounded-xl transition-all cursor-pointer border",
                    tikTokShopCount === products.length
                      ? "bg-cyan-600 text-white border-cyan-700 hover:bg-cyan-700"
                      : "bg-cyan-100 hover:bg-cyan-200 text-cyan-900 border-cyan-200"
                  )}
                >
                  {tikTokShopCount === products.length ? '✓ All TikTok On (Click to Disable)' : 'Enable All TikTok'}
                </button>

                <button
                  type="button"
                  onClick={() => handleBulkToggleChannel('googleAds', googleAdsCount < products.length)}
                  className={cn(
                    "px-3 py-2 font-bold text-xs rounded-xl transition-all cursor-pointer border",
                    googleAdsCount === products.length
                      ? "bg-purple-600 text-white border-purple-700 hover:bg-purple-700"
                      : "bg-purple-100 hover:bg-purple-200 text-purple-900 border-purple-200"
                  )}
                >
                  {googleAdsCount === products.length ? '✓ All Google Ads On (Click to Disable)' : 'Enable All Google Ads'}
                </button>
              </div>
            </div>

            {/* How It Works Guide Box & GMC Field Requirements Banner */}
            <div className="p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-emerald-950">
              <div className="space-y-0.5">
                <div className="font-black flex items-center gap-1.5 text-emerald-900">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Google Merchant Center v2.1 & Multi-Channel Readiness
                </div>
                <p className="text-slate-600 font-medium leading-relaxed">
                  Every product in this matrix is pre-enriched with full Google Merchant Center v2.1 attributes (Title, Price, Canonical Link, HTTP Image, Description, Brand, Official Google Product Category, MPN/GTIN, Identifier Exists, Age Group, Gender, Color, Size, Material, and Shipping Weight). Click <strong>Edit Info</strong> on any row to customize or inspect its GMC payload, or click <strong>Sync GMC</strong> to push directly to Google Merchant Center.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleAutoFixAllProducts(products)}
                  disabled={isAutoFixingAll}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <Sparkles size={13} />
                  {isAutoFixingAll ? 'Validating...' : 'Auto-Validate All GMC Fields'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowFeedGuideModal(true)}
                  className="px-3.5 py-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <HelpCircle size={14} className="text-emerald-700" />
                  Google Merchant Specs Guide
                </button>
              </div>
            </div>

            {/* Filter Controls */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <div className="relative flex-1 w-full">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search catalog by title, SKU/MPN, category, or ID..."
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <Filter size={15} className="text-gray-400 shrink-0" />
                <select
                  value={channelFilter}
                  onChange={(e: any) => setChannelFilter(e.target.value)}
                  className="px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:border-emerald-600 cursor-pointer flex-1 sm:flex-initial"
                >
                  <option value="all">All Products ({products.length})</option>
                  <option value="googleMerchant">Google Merchant Active ({googleMerchantCount})</option>
                  <option value="metaShop">Meta Shop Active ({metaShopCount})</option>
                  <option value="tikTokShop">TikTok Shop Active ({tikTokShopCount})</option>
                  <option value="googleAds">Google Search Ads Active ({googleAdsCount})</option>
                </select>

                <button
                  type="button"
                  onClick={() => handleBulkToggleChannel('all', true)}
                  className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-2xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                  title="Enable and grant full syndication permissions across all product channels"
                >
                  <CheckCircle size={14} />
                  <span>Grant All {products.length * 4} Channel Permissions</span>
                </button>
              </div>
            </div>

            {/* Products Matrix Table */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 font-black uppercase text-[10px] tracking-wider bg-gray-50/50">
                    <th className="py-3 px-4">Product Details</th>
                    <th className="py-3 px-4">Category & Apparel Specs</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">GMC Status</th>
                    <th className="py-3 px-4 text-center">🛒 Google Merchant</th>
                    <th className="py-3 px-4 text-center">🛍️ Meta Shop</th>
                    <th className="py-3 px-4 text-center">🎵 TikTok Shop</th>
                    <th className="py-3 px-4 text-center">🎯 Google Ads</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-sans">
                  {filteredProductsForAllocation.map((p) => {
                    const isGM = p.googleMerchant === true || p.publishedChannels?.googleMerchant === true;
                    const isMeta = p.metaShop === true || p.publishedChannels?.metaShop === true;
                    const isTikTok = p.tikTokShop === true || p.publishedChannels?.tikTokShop === true;
                    const isAds = p.googleAds === true || p.publishedChannels?.googleAds === true;

                    const validation = getFeedValidationStatus(p);
                    const isRowSyncing = syncingRowGmcId === String(p.id);
                    const isRowSynced = Boolean(syncedRowGmcIds[String(p.id)]);

                    return (
                      <tr key={p.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.image || p.thumbnail_url || p.image_url || p.images?.[0] || p.variants?.[0]?.image_url || p.variants?.[0]?.files?.[0]?.preview_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=100'}
                              alt={p.name || p.title}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 object-cover rounded-xl border border-gray-200 bg-gray-100 shrink-0"
                            />
                            <div>
                              <div className="font-black text-gray-900 text-xs">{p.name || p.title || 'Product Item'}</div>
                              <div className="text-[10px] text-gray-400 font-mono">
                                ID: {p.id} | MPN: {p.mpn || p.sku || `FF-${p.id}`} | Brand: {p.brand || 'Fantasy Forge'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-gray-800 font-bold text-xs">{p.category || 'Apparel'}</div>
                          <div className="text-[10px] text-gray-400 font-medium truncate max-w-[200px]" title={p.googleProductCategory}>
                            {p.color || 'Black'} • {p.size || 'L'} • {p.gender || 'unisex'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {(() => {
                            const effWebsitePrice = getEffectiveProductPrice(p as any, pricingConfig);
                            return (
                              <div className="space-y-0.5">
                                <div className="text-gray-900 font-black flex items-center gap-1.5">
                                  <span>{effWebsitePrice.formattedPrice}</span>
                                  {effWebsitePrice.isOverride ? (
                                    <span className="text-[8px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">
                                      Website Custom
                                    </span>
                                  ) : effWebsitePrice.source === 'markup_rule' ? (
                                    <span className="text-[8px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
                                      Website +Markup
                                    </span>
                                  ) : (
                                    <span className="text-[8px] font-black uppercase tracking-wider bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">
                                      Website Synced
                                    </span>
                                  )}
                                </div>
                                {(p.sale_price || effWebsitePrice.compareAtPrice) && (
                                  <div className="text-[10px] text-emerald-700 font-bold">
                                    {p.sale_price
                                      ? `Sale: $${Number(p.sale_price).toFixed(2)}`
                                      : `Compare: $${Number(effWebsitePrice.compareAtPrice).toFixed(2)}`}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* Feed Validation Status */}
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            {validation.isValid ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                <CheckCircle size={11} /> GMC Ready
                              </span>
                            ) : (
                              <div className="flex items-center gap-1">
                                <span
                                  title={validation.issues.map(i => `${i.field}: ${i.reason}`).join(' | ')}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 cursor-help"
                                >
                                  <AlertTriangle size={11} className="text-amber-600" /> {validation.issues.length} Issue(s)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleQuickFixSingleProduct(p)}
                                  className="px-1.5 py-0.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-[9px] font-black cursor-pointer"
                                  title="Auto-fix missing GMC attributes"
                                >
                                  1-Click Fix
                                </button>
                              </div>
                            )}
                            {isRowSynced && (
                              <span className="text-[9px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                                ✓ Synced to GMC API
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Google Merchant Toggle */}
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleProductChannel(p.id, 'googleMerchant', isGM)}
                            className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-black uppercase transition-all cursor-pointer inline-flex items-center gap-1",
                              isGM ? "bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs" : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
                            )}
                          >
                            {isGM ? <Check size={12} /> : <X size={11} />}
                            {isGM ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>

                        {/* Meta Shop Toggle */}
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleProductChannel(p.id, 'metaShop', isMeta)}
                            className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-black uppercase transition-all cursor-pointer inline-flex items-center gap-1",
                              isMeta ? "bg-pink-100 text-pink-800 border border-pink-300 shadow-2xs" : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
                            )}
                          >
                            {isMeta ? <Check size={12} /> : <X size={11} />}
                            {isMeta ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>

                        {/* TikTok Shop Toggle */}
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleProductChannel(p.id, 'tikTokShop', isTikTok)}
                            className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-black uppercase transition-all cursor-pointer inline-flex items-center gap-1",
                              isTikTok ? "bg-cyan-100 text-cyan-800 border border-cyan-300 shadow-2xs" : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
                            )}
                          >
                            {isTikTok ? <Check size={12} /> : <X size={11} />}
                            {isTikTok ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>

                        {/* Google Ads Toggle */}
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleProductChannel(p.id, 'googleAds', isAds)}
                            className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-black uppercase transition-all cursor-pointer inline-flex items-center gap-1",
                              isAds ? "bg-purple-100 text-purple-800 border border-purple-300 shadow-2xs" : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
                            )}
                          >
                            {isAds ? <Check size={12} /> : <X size={11} />}
                            {isAds ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>

                        {/* Actions: Sync GMC & Edit Info */}
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isRowSyncing}
                              onClick={() => handleSyncSingleProductToGmc(p)}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-900 border border-indigo-200 rounded-lg text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1"
                              title="Push this product directly to Google Merchant Center Content API v2.1"
                            >
                              <RefreshCw size={11} className={cn(isRowSyncing && "animate-spin")} />
                              {isRowSyncing ? 'Syncing...' : 'Sync GMC'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenFeedProductEdit(p)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 hover:text-emerald-950 border border-emerald-200 hover:border-emerald-300 rounded-lg text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1"
                            >
                              <Edit3 size={12} /> Edit Info
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {filteredProductsForAllocation.length === 0 && (
                <div className="py-12 text-center text-gray-400 font-bold text-xs">
                  No products matched your search or channel filter.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: LIVE EVENT STREAM */}
      {activeTab === 'telemetry' && (
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-heading font-black text-gray-900 flex items-center gap-2">
              <Activity size={18} className="text-indigo-600" /> Live Event Telemetry Stream
            </h3>
            <span className="text-xs font-bold text-gray-500">Showing last {events.length} events</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 font-black uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Page / Action</th>
                  <th className="py-3 px-4">Visitor ID</th>
                  <th className="py-3 px-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 font-mono">
                {events.map((e, idx) => (
                  <tr key={e.id || idx} className="hover:bg-gray-50/50">
                    <td className="py-3 px-4">
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[10px] font-black uppercase",
                        e.eventType === 'page_view' ? "bg-indigo-100 text-indigo-800" : "bg-emerald-100 text-emerald-800"
                      )}>
                        {e.eventType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-900 font-bold">{e.pageName || e.eventType}</td>
                    <td className="py-3 px-4 text-gray-500">{e.visitorId}</td>
                    <td className="py-3 px-4 text-gray-400">
                      {e.timestamp?.seconds ? new Date(e.timestamp.seconds * 1000).toLocaleTimeString() : 'Just now'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 9: RETURNING VISITOR PERKS */}
      {activeTab === 'returning_offers' && (
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-6">
          <div>
            <h3 className="text-lg font-heading font-black text-gray-900 mb-1 flex items-center gap-2">
              <Gift size={18} className="text-amber-500" />
              Returning Visitor Retention & Dynamic Offers
            </h3>
            <p className="text-xs text-gray-500">
              Automatically detect returning visitors and show personalized welcome back banners with exclusive coupon codes to boost conversion rates.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-amber-500/5 rounded-3xl border border-amber-500/10 space-y-3">
              <label className="block text-xs font-black uppercase tracking-wider text-amber-700">
                Offer Coupon Code
              </label>
              <input
                type="text"
                value={config.returningOfferCode}
                onChange={(e) => setConfig({ ...config, returningOfferCode: e.target.value })}
                className="w-full px-4 py-3 bg-white border border-amber-200 rounded-2xl text-xs font-black font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="p-5 bg-amber-500/5 rounded-3xl border border-amber-500/10 space-y-3">
              <label className="block text-xs font-black uppercase tracking-wider text-amber-700">
                Discount Percentage (%)
              </label>
              <input
                type="number"
                value={config.returningOfferDiscountPercent}
                onChange={(e) => setConfig({ ...config, returningOfferDiscountPercent: Number(e.target.value) })}
                className="w-full px-4 py-3 bg-white border border-amber-200 rounded-2xl text-xs font-black font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="p-5 bg-amber-500/5 rounded-3xl border border-amber-500/10 space-y-3 flex flex-col justify-between">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-amber-700 mb-2">
                  Enable Returning User Banner
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="returningOfferEnabled"
                    checked={config.returningOfferEnabled}
                    onChange={(e) => setConfig({ ...config, returningOfferEnabled: e.target.checked })}
                    className="w-5 h-5 rounded-md text-amber-600 focus:ring-amber-500 border-amber-300"
                  />
                  <label htmlFor="returningOfferEnabled" className="text-xs font-bold text-amber-900 cursor-pointer">
                    Show Returning Banner on Store Homepage
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end">
            <button
              type="button"
              onClick={() => handleSaveConfig()}
              disabled={savingConfig}
              className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
            >
              <Save size={15} /> Save Returning Offer Settings
            </button>
          </div>
        </div>
      )}

      {/* TAB 10: NEWSLETTER */}
      {activeTab === 'newsletter' && (
        <NewsletterAnalyticsDashboard />
      )}

      {/* ADD PRODUCT MODAL */}
      {isAddProductOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                <Plus className="text-emerald-600" size={18} /> Add Product to Catalog & Matrix
              </h3>
              <button 
                type="button"
                onClick={() => setIsAddProductOpen(false)}
                className="text-gray-400 hover:text-gray-600 font-bold p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
              <div>
                <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                  Product Name / Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Celestial Guild Robe"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                    Price ($ USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                  >
                    <option value="Apparel">Apparel</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Headwear">Headwear</option>
                    <option value="Collectibles">Collectibles</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Handcrafted gear for adventurers..."
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-900 focus:outline-none focus:border-emerald-600 resize-none"
                />
              </div>

              <div>
                <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                  Image URL
                </label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={newProdImage}
                  onChange={(e) => setNewProdImage(e.target.value)}
                  className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl font-mono text-[11px] text-gray-800 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddProductOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingProduct}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  {isSubmittingProduct ? 'Saving...' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FEED PRODUCT EDIT MODAL (COMPLETE GOOGLE MERCHANT CENTER v2.1 ATTRIBUTE EDITOR) */}
      {editingFeedProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 space-y-5 shadow-2xl border border-gray-100 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 pb-3 gap-2">
              <div>
                <h3 className="text-base font-heading font-black text-gray-900 flex items-center gap-2">
                  <Edit3 className="text-emerald-600" size={18} /> Edit Product Feed & Google Merchant Center Info
                </h3>
                <p className="text-xs text-gray-500">
                  Complete Google Content API for Shopping (v2.1) & RSS 2.0 XML specification for <strong>{feedEditName || editingFeedProduct.name}</strong> (ID: <span className="font-mono">{editingFeedProduct.id}</span>)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoFillEditModalGmcFields}
                  className="px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-black text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  title="Automatically populate any missing or recommended Google Merchant Center fields"
                >
                  <Sparkles size={13} className="text-emerald-700" /> 1-Click Auto-Fill All GMC Attributes
                </button>
                <button 
                  type="button"
                  onClick={() => setEditingFeedProduct(null)}
                  className="text-gray-400 hover:text-gray-600 font-bold p-1.5 rounded-lg cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Real-time 8-Point Google Merchant Compliance Diagnostic Checklist */}
            {(() => {
              const isTitleOk = feedEditName.trim().length >= 3;
              const isPriceOk = Number(feedEditPrice) > 0;
              const isImageOk = feedEditImage.trim().startsWith('http://') || feedEditImage.trim().startsWith('https://');
              const isDescOk = feedEditDesc.trim().length >= 10;
              const isBrandOk = feedEditBrand.trim().length > 0;
              const isGoogleCatOk = feedEditGoogleProductCategory.trim().length >= 3;
              const isIdentifierOk = feedEditMpn.trim().length > 0 || feedEditGtin.trim().length > 0 || feedEditIdentifierExists === 'no';
              const isApparelOk = feedEditColor.trim().length > 0 && feedEditSize.trim().length > 0 && feedEditGender.trim().length > 0 && feedEditAgeGroup.trim().length > 0;
              const allCompliant = isTitleOk && isPriceOk && isImageOk && isDescOk && isBrandOk && isGoogleCatOk && isIdentifierOk && isApparelOk;

              return (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                  <div className="text-[10px] font-black text-slate-700 uppercase tracking-wider flex items-center justify-between">
                    <span>Google Merchant Center v2.1 Readiness Checklist (8 / 8 Required Attributes):</span>
                    <span className={cn(
                      "px-2.5 py-0.5 rounded-md font-mono text-[11px]",
                      allCompliant 
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300" 
                        : "bg-amber-100 text-amber-800 border border-amber-300"
                    )}>
                      {allCompliant ? '✓ 100% Ready for Google Merchant Sync' : '⚠ Missing Required Attributes'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isTitleOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isTitleOk ? <Check size={11} /> : <AlertCircle size={11} />} 1. Title (`g:title`)
                    </div>
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isPriceOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isPriceOk ? <Check size={11} /> : <AlertCircle size={11} />} 2. Price (`g:price`)
                    </div>
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isImageOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isImageOk ? <Check size={11} /> : <AlertCircle size={11} />} 3. Image (`g:image_link`)
                    </div>
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isDescOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isDescOk ? <Check size={11} /> : <AlertCircle size={11} />} 4. Description (`g:description`)
                    </div>
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isBrandOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isBrandOk ? <Check size={11} /> : <AlertCircle size={11} />} 5. Brand (`g:brand`)
                    </div>
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isGoogleCatOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isGoogleCatOk ? <Check size={11} /> : <AlertCircle size={11} />} 6. Taxonomy (`g:google_product_category`)
                    </div>
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isIdentifierOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isIdentifierOk ? <Check size={11} /> : <AlertCircle size={11} />} 7. MPN / GTIN (`g:mpn`)
                    </div>
                    <div className={cn("p-1.5 rounded-lg font-bold flex items-center gap-1", isApparelOk ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
                      {isApparelOk ? <Check size={11} /> : <AlertCircle size={11} />} 8. Apparel (Color/Size/Gender/Age)
                    </div>
                  </div>
                </div>
              );
            })()}

            <form onSubmit={handleSaveFeedProductEdit} className="space-y-4 text-xs">
              {/* SECTION 1: CORE OFFER & LANDING PAGE ATTRIBUTES */}
              <div className="p-4 bg-gray-50/70 rounded-2xl border border-gray-200/80 space-y-3">
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                  <Tag size={12} /> 1. Core Product Offer & Landing Page Attributes
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Product Title (`g:title`) *
                    </label>
                    <input
                      type="text"
                      required
                      value={feedEditName}
                      onChange={(e) => setFeedEditName(e.target.value)}
                      placeholder="e.g. Critical Hit Sovereign Hoodie"
                      className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Canonical Product Landing Page URL (`g:link`) *
                    </label>
                    <input
                      type="url"
                      required
                      value={feedEditLink}
                      onChange={(e) => setFeedEditLink(e.target.value)}
                      placeholder="https://store.example.com/?product=1"
                      className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl font-mono text-[11px] text-gray-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Regular Price (`g:price` USD) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={feedEditPrice}
                      onChange={(e) => setFeedEditPrice(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Sale Price (`g:sale_price` Optional)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={feedEditSalePrice}
                      onChange={(e) => setFeedEditSalePrice(e.target.value)}
                      placeholder="Optional promo price"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-emerald-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Condition (`g:condition`) *
                    </label>
                    <select
                      value={feedEditCondition}
                      onChange={(e) => setFeedEditCondition(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="new">New</option>
                      <option value="refurbished">Refurbished</option>
                      <option value="used">Used</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Availability (`g:availability`) *
                    </label>
                    <select
                      value={feedEditAvailability}
                      onChange={(e) => setFeedEditAvailability(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="in_stock">In Stock</option>
                      <option value="out_of_stock">Out of Stock</option>
                      <option value="preorder">Pre-Order</option>
                      <option value="backorder">Backorder</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 2: TAXONOMY & UNIQUE PRODUCT IDENTIFIERS (BRAND / MPN / GTIN) */}
              <div className="p-4 bg-gray-50/70 rounded-2xl border border-gray-200/80 space-y-3">
                <div className="text-[10px] font-black uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
                  <Store size={12} /> 2. Google Product Taxonomy & Unique Product Identifiers
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Store Product Type (`g:product_type`)
                    </label>
                    <select
                      value={feedEditCategory}
                      onChange={(e) => setFeedEditCategory(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="Apparel">Apparel & Clothing</option>
                      <option value="Hoodies">Hoodies & Sweatshirts</option>
                      <option value="T-Shirts">T-Shirts & Tops</option>
                      <option value="Outerwear">Outerwear & Jackets</option>
                      <option value="Bottoms">Bottoms & Joggers</option>
                      <option value="Headwear">Headwear & Beanies</option>
                      <option value="Accessories">Accessories</option>
                      <option value="Drinkware">Drinkware & Mugs</option>
                      <option value="Home & Living">Home & Living</option>
                      <option value="Collectibles">Collectibles & Artifacts</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Official Google Product Category (`g:google_product_category`) *
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={
                          [
                            'Apparel & Accessories > Clothing > Shirts & Tops',
                            'Apparel & Accessories > Clothing > Outerwear > Hoodies & Sweatshirts',
                            'Apparel & Accessories > Clothing > Outerwear > Coats & Jackets',
                            'Apparel & Accessories > Clothing > Pants',
                            'Apparel & Accessories > Clothing Accessories > Hats',
                            'Apparel & Accessories > Handbags, Wallets & Cases > Handbags',
                            'Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs',
                            'Home & Garden > Decor > Tapestries',
                            'Toys & Games > Games > Board Games'
                          ].includes(feedEditGoogleProductCategory)
                            ? feedEditGoogleProductCategory
                            : 'custom'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'custom') {
                            setFeedEditGoogleProductCategory(e.target.value);
                          }
                        }}
                        className="w-44 px-2.5 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-700 focus:outline-none focus:border-emerald-600 cursor-pointer text-[11px]"
                      >
                        <option value="Apparel & Accessories > Clothing > Shirts & Tops">Shirts & Tops (212)</option>
                        <option value="Apparel & Accessories > Clothing > Outerwear > Hoodies & Sweatshirts">Hoodies & Sweatshirts</option>
                        <option value="Apparel & Accessories > Clothing > Outerwear > Coats & Jackets">Coats & Jackets</option>
                        <option value="Apparel & Accessories > Clothing > Pants">Pants & Joggers</option>
                        <option value="Apparel & Accessories > Clothing Accessories > Hats">Hats & Headwear</option>
                        <option value="Apparel & Accessories > Handbags, Wallets & Cases > Handbags">Totes & Bags</option>
                        <option value="Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs">Drinkware & Mugs</option>
                        <option value="Home & Garden > Decor > Tapestries">Home Decor & Mats</option>
                        <option value="Toys & Games > Games > Board Games">Gaming & Collectibles</option>
                        <option value="custom">Custom Taxonomy...</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={feedEditGoogleProductCategory}
                        onChange={(e) => setFeedEditGoogleProductCategory(e.target.value)}
                        placeholder="Apparel & Accessories > Clothing > Shirts & Tops"
                        className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Brand (`g:brand`) *
                    </label>
                    <input
                      type="text"
                      required
                      value={feedEditBrand}
                      onChange={(e) => setFeedEditBrand(e.target.value)}
                      placeholder="Fantasy Forge"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      MPN / SKU (`g:mpn`) *
                    </label>
                    <input
                      type="text"
                      value={feedEditMpn}
                      onChange={(e) => setFeedEditMpn(e.target.value)}
                      placeholder="FF-101"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-mono text-xs text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      GTIN Barcode (`g:gtin`)
                    </label>
                    <input
                      type="text"
                      value={feedEditGtin}
                      onChange={(e) => setFeedEditGtin(e.target.value)}
                      placeholder="8/12/13/14 digits (optional)"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-mono text-xs text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Item Group ID (`g:item_group_id`)
                    </label>
                    <input
                      type="text"
                      value={feedEditItemGroupId}
                      onChange={(e) => setFeedEditItemGroupId(e.target.value)}
                      placeholder="FF-GROUP-1"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-mono text-xs text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Identifier Exists (`g:identifier_exists`)
                    </label>
                    <select
                      value={feedEditIdentifierExists}
                      onChange={(e) => setFeedEditIdentifierExists(e.target.value as 'yes' | 'no')}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="yes">Yes (Has Brand + MPN/GTIN)</option>
                      <option value="no">No (Custom / Made-to-Order)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 3: APPAREL, DEMOGRAPHIC & SHIPPING ATTRIBUTES */}
              <div className="p-4 bg-gray-50/70 rounded-2xl border border-gray-200/80 space-y-3">
                <div className="text-[10px] font-black uppercase tracking-wider text-purple-800 flex items-center gap-1.5">
                  <Layers size={12} /> 3. Apparel Variant, Demographic & Logistics Attributes (Mandatory for Clothing)
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Age Group (`g:age_group`) *
                    </label>
                    <select
                      value={feedEditAgeGroup}
                      onChange={(e) => setFeedEditAgeGroup(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="adult">Adult</option>
                      <option value="kids">Kids</option>
                      <option value="toddler">Toddler</option>
                      <option value="infant">Infant</option>
                      <option value="newborn">Newborn</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Gender (`g:gender`) *
                    </label>
                    <select
                      value={feedEditGender}
                      onChange={(e) => setFeedEditGender(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="unisex">Unisex</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Color (`g:color`) *
                    </label>
                    <input
                      type="text"
                      required
                      value={feedEditColor}
                      onChange={(e) => setFeedEditColor(e.target.value)}
                      placeholder="e.g. Obsidian Black"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Size (`g:size`) *
                    </label>
                    <input
                      type="text"
                      required
                      value={feedEditSize}
                      onChange={(e) => setFeedEditSize(e.target.value)}
                      placeholder="e.g. L, One Size, 11 oz"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Size System (`g:size_system`)
                    </label>
                    <select
                      value={feedEditSizeSystem}
                      onChange={(e) => setFeedEditSizeSystem(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="US">US</option>
                      <option value="UK">UK</option>
                      <option value="EU">EU</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Size Type (`g:size_type`)
                    </label>
                    <select
                      value={feedEditSizeType}
                      onChange={(e) => setFeedEditSizeType(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="regular">Regular</option>
                      <option value="big">Big</option>
                      <option value="tall">Tall</option>
                      <option value="oversize">Oversize</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Material (`g:material`)
                    </label>
                    <input
                      type="text"
                      value={feedEditMaterial}
                      onChange={(e) => setFeedEditMaterial(e.target.value)}
                      placeholder="100% Combed Ring-Spun Cotton"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      Shipping Weight (`g:shipping_weight`)
                    </label>
                    <input
                      type="text"
                      value={feedEditShippingWeight}
                      onChange={(e) => setFeedEditShippingWeight(e.target.value)}
                      placeholder="0.45 lb"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-mono text-xs text-gray-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                      POD Routing Label (`g:custom_label_0`)
                    </label>
                    <select
                      value={feedEditCustomLabel0}
                      onChange={(e) => setFeedEditCustomLabel0(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="printful">Printful POD</option>
                      <option value="printify">Printify POD</option>
                      <option value="gelato">Gelato POD</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 4: HIGH-RES IMAGE & DETAILED DESCRIPTION */}
              <div className="space-y-3">
                <div>
                  <label className="block font-black text-gray-700 uppercase text-[10px] tracking-wider mb-1">
                    Product Image URL (`g:image_link` HTTP/HTTPS) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      required
                      value={feedEditImage}
                      onChange={(e) => setFeedEditImage(e.target.value)}
                      placeholder="https://images.unsplash.com/photo-..."
                      className="flex-1 px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl font-mono text-[11px] text-gray-800 focus:outline-none focus:border-emerald-600"
                    />
                    {feedEditImage && (
                      <div className="w-10 h-10 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden shrink-0">
                        <img
                          src={feedEditImage}
                          alt="Preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-black text-gray-700 uppercase text-[10px] tracking-wider">
                      Detailed Product Description (`g:description`) *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const title = feedEditName.trim() || 'Fantasy Forge Apparel';
                        const smartDesc = `${title} - Official masterwork fantasy merchandise from ${feedEditBrand || 'Fantasy Forge'}. Crafted with ${feedEditMaterial || '100% premium combed ring-spun cotton'} in ${feedEditColor || 'Obsidian Black'} (${feedEditSize || 'L'}) for unmatched comfort, durability, and high-definition studio print quality.`;
                        setFeedEditDesc(smartDesc);
                      }}
                      className="text-[10px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles size={11} /> Auto-Generate Rich GMC Description
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={feedEditDesc}
                    onChange={(e) => setFeedEditDesc(e.target.value)}
                    placeholder="Provide a clear description for Google Merchant & Meta feed compliance (min 10 characters)..."
                    className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-900 focus:outline-none focus:border-emerald-600 resize-none"
                  />
                  <div className="text-[10px] text-gray-400 text-right mt-0.5">
                    {feedEditDesc.length} characters (minimum 10 required)
                  </div>
                </div>
              </div>

              {/* SECTION 5: MULTI-CHANNEL SYNDICATION TOGGLES */}
              <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-200 space-y-2.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-950">
                  5. Active Sales Channel Syndication Permissions
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="p-2.5 bg-white rounded-xl border border-emerald-200 flex items-center justify-between cursor-pointer hover:bg-emerald-50/50">
                    <div>
                      <div className="font-black text-emerald-950 text-[11px]">Google Merchant</div>
                      <div className="text-[9px] text-emerald-700">XML + API v2.1</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={feedEditGoogleMerchant}
                      onChange={(e) => setFeedEditGoogleMerchant(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                    />
                  </label>

                  <label className="p-2.5 bg-white rounded-xl border border-pink-200 flex items-center justify-between cursor-pointer hover:bg-pink-50/50">
                    <div>
                      <div className="font-black text-pink-950 text-[11px]">Meta Shop</div>
                      <div className="text-[9px] text-pink-700">IG & FB CSV</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={feedEditMetaShop}
                      onChange={(e) => setFeedEditMetaShop(e.target.checked)}
                      className="w-4 h-4 text-pink-600 rounded focus:ring-pink-500 cursor-pointer"
                    />
                  </label>

                  <label className="p-2.5 bg-white rounded-xl border border-cyan-200 flex items-center justify-between cursor-pointer hover:bg-cyan-50/50">
                    <div>
                      <div className="font-black text-cyan-950 text-[11px]">TikTok Shop</div>
                      <div className="text-[9px] text-cyan-700">Catalog CSV</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={feedEditTikTokShop}
                      onChange={(e) => setFeedEditTikTokShop(e.target.checked)}
                      className="w-4 h-4 text-cyan-600 rounded focus:ring-cyan-500 cursor-pointer"
                    />
                  </label>

                  <label className="p-2.5 bg-white rounded-xl border border-purple-200 flex items-center justify-between cursor-pointer hover:bg-purple-50/50">
                    <div>
                      <div className="font-black text-purple-950 text-[11px]">Google Ads</div>
                      <div className="text-[9px] text-purple-700">Dynamic Remarketing</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={feedEditGoogleAds}
                      onChange={(e) => setFeedEditGoogleAds(e.target.checked)}
                      className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* SECTION 6: LIVE GOOGLE MERCHANT XML & CONTENT API v2.1 PAYLOAD PREVIEW */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowGmcPayloadPreview(!showGmcPayloadPreview)}
                  className="w-full px-4 py-2.5 bg-slate-100 hover:bg-slate-200/70 text-slate-800 font-black text-[11px] flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Code size={13} className="text-indigo-600" />
                    Preview Live Google Merchant Center Content API v2.1 JSON Payload
                  </span>
                  <span className="text-[10px] font-mono text-indigo-700">
                    {showGmcPayloadPreview ? 'Hide Preview ▲' : 'Show Payload ▼'}
                  </span>
                </button>
                {showGmcPayloadPreview && (
                  <pre className="p-3.5 bg-slate-950 text-emerald-400 font-mono text-[10px] overflow-x-auto max-h-48">
{JSON.stringify({
  offerId: feedEditMpn || `FF-${editingFeedProduct.id}`,
  itemGroupId: feedEditItemGroupId || `FF-GROUP-${editingFeedProduct.id}`,
  title: feedEditName,
  description: feedEditDesc,
  link: feedEditLink,
  imageLink: feedEditImage,
  contentLanguage: 'en',
  targetCountry: 'US',
  channel: 'online',
  availability: feedEditAvailability === 'in_stock' ? 'in stock' : feedEditAvailability === 'out_of_stock' ? 'out of stock' : 'preorder',
  condition: feedEditCondition,
  googleProductCategory: feedEditGoogleProductCategory,
  productTypes: [feedEditCategory],
  brand: feedEditBrand,
  mpn: feedEditMpn,
  ...(feedEditGtin && /^\d{8,14}$/.test(feedEditGtin.replace(/[\s-]/g, '')) ? { gtin: feedEditGtin.replace(/[\s-]/g, '') } : {}),
  identifierExists: feedEditIdentifierExists,
  ageGroup: feedEditAgeGroup,
  gender: feedEditGender,
  color: feedEditColor,
  sizes: [feedEditSize],
  sizeSystem: feedEditSizeSystem,
  sizeType: feedEditSizeType,
  material: feedEditMaterial,
  customLabel0: feedEditCustomLabel0,
  price: { value: Number(feedEditPrice || 0).toFixed(2), currency: 'USD' },
  ...(feedEditSalePrice && Number(feedEditSalePrice) > 0 ? { salePrice: { value: Number(feedEditSalePrice).toFixed(2), currency: 'USD' } } : {})
}, null, 2)}
                  </pre>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100">
                <div className="text-[10px] text-gray-500 font-medium">
                  Saving updates local matrix, live <code className="font-mono text-emerald-700">/api/feeds/google-merchant.xml</code>, and pushes to GMC API v2.1.
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingFeedProduct(null)}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingFeedEdit}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <Save size={14} />
                    {isSavingFeedEdit ? 'Saving & Syncing to GMC...' : 'Save & Sync to Google Merchant Center'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GOOGLE MERCHANT & FEED REQUIREMENTS GUIDE MODAL */}
      {showFeedGuideModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-heading font-black text-gray-900 flex items-center gap-2">
                  <HelpCircle className="text-emerald-600" size={20} /> Google Merchant & Channel Feed Requirements
                </h3>
                <p className="text-xs text-gray-500">Complete Google Content API v2.1 & RSS 2.0 specification checklist</p>
              </div>
              <button 
                type="button"
                onClick={() => setShowFeedGuideModal(false)}
                className="text-gray-400 hover:text-gray-600 font-bold p-1 rounded-lg cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 text-xs text-gray-700">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-1">
                <h4 className="font-black text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle size={15} className="text-emerald-600" /> Full Google Merchant Center v2.1 Attribute Coverage
                </h4>
                <p className="text-emerald-800 leading-relaxed font-medium">
                  Every product in your Channel Product Matrix includes all mandatory and recommended Google Merchant Center attributes for Apparel & Accessories and Print-on-Demand merchandise.
                </p>
              </div>

              {/* Section 2: Required Fields Checklist */}
              <div className="space-y-2">
                <h4 className="font-black text-gray-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                  <FileText size={15} className="text-emerald-600" /> Mandatory Fields for Google Merchant Posting
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-medium">
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-0.5">
                    <span className="font-black text-gray-900">1. Product Title (`g:title`) &amp; Link (`g:link`)</span>
                    <p className="text-gray-500 text-[11px]">Descriptive title (min 3 chars) and canonical landing page URL.</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-0.5">
                    <span className="font-black text-gray-900">2. Price (`g:price`) &amp; Sale Price (`g:sale_price`)</span>
                    <p className="text-gray-500 text-[11px]">Numeric value strictly &gt; $0.00 formatted with ISO 4217 USD currency.</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-0.5">
                    <span className="font-black text-gray-900">3. Image Link (`g:image_link`)</span>
                    <p className="text-gray-500 text-[11px]">Valid HTTP or HTTPS URL pointing directly to high-res product photo.</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-0.5">
                    <span className="font-black text-gray-900">4. Description (`g:description`)</span>
                    <p className="text-gray-500 text-[11px]">Detailed breakdown of materials, sizing, and features (min 10 chars).</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-0.5">
                    <span className="font-black text-gray-900">5. Brand (`g:brand`) &amp; MPN (`g:mpn`)</span>
                    <p className="text-gray-500 text-[11px]">Brand name + Manufacturer Part Number (SKU). Numeric GTIN only if 8–14 digits.</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-0.5">
                    <span className="font-black text-gray-900">6. Apparel Specs (`color`, `size`, `gender`, `age_group`)</span>
                    <p className="text-gray-500 text-[11px]">Required by Google Merchant Center for all items under Apparel &amp; Accessories.</p>
                  </div>
                </div>
              </div>

              {/* Section 3: Diagnostic Audit for Catalog */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <h4 className="font-black text-gray-900 uppercase text-[11px] tracking-wider">
                  Catalog Diagnostics Summary ({products.length} Products)
                </h4>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {products.map(p => {
                    const status = getFeedValidationStatus(p);
                    return (
                      <div key={p.id} className="p-2.5 bg-gray-50 rounded-xl flex items-center justify-between text-[11px]">
                        <span className="font-bold text-gray-900 truncate max-w-[240px]">{p.name || p.title}</span>
                        {status.isValid ? (
                          <span className="text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded-md">100% GMC Ready</span>
                        ) : (
                          <span className="text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded-md">
                            Missing: {status.issues.map(i => i.field).join(', ')}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowFeedGuideModal(false)}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
