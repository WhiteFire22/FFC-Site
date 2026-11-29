import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Filter, 
  Sparkles, 
  ArrowLeft, 
  Camera, 
  Grid, 
  SlidersHorizontal, 
  ChevronDown, 
  X, 
  Star, 
  Users, 
  Image as ImageIcon, 
  Flame, 
  Clock, 
  Shirt, 
  Zap, 
  ShieldCheck, 
  Shield, 
  ZoomIn, 
  Instagram, 
  Edit3, 
  FileText,
  Check,
  Copy,
  Code,
  ExternalLink
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { cn } from '../lib/utils';
import GalleryLightbox from './GalleryLightbox';
import InstagramCaptionModal from './InstagramCaptionModal';
import EditUserImageModal from './EditUserImageModal';
import AdminAltTextModal from './AdminAltTextModal';
import { GalleryItem } from '../types';
import { getGalleryItemMetadata } from '../App';
import { buildGalleryItemProductSchema, buildGalleryCollectionSchema } from '../utils/gallerySchema';

interface GalleryPageProps {
  galleryItems: GalleryItem[];
  availableProducts: any[];
  onBack: () => void;
  onItemClick: (item: GalleryItem) => void;
  onUploadClick: () => void;
  onRefresh?: () => void;
}

export default function GalleryPage({ 
  galleryItems, 
  availableProducts = [], 
  onBack, 
  onItemClick,
  onUploadClick,
  onRefresh
}: GalleryPageProps) {
  const { user, profile } = useFirebase();
  const isAdmin = user?.email?.toLowerCase() === 'sithknight2@gmail.com' || profile?.role === 'admin';

  // States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [selectedSource, setSelectedSource] = useState<'all' | 'user' | 'studio'>('all');
  const [onlyFeatured, setOnlyFeatured] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'featured'>('featured');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [instagramItem, setInstagramItem] = useState<GalleryItem | null>(null);
  const [editingUserImageItem, setEditingUserImageItem] = useState<GalleryItem | null>(null);
  const [editingAltTextItem, setEditingAltTextItem] = useState<GalleryItem | null>(null);
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [selectedSchemaItemIndex, setSelectedSchemaItemIndex] = useState<number | 'all'>('all');
  const [schemaCopied, setSchemaCopied] = useState(false);

  const handleOpenLightbox = (index: number) => {
    setLightboxIndex(index);
    setIsLightboxOpen(true);
  };

  // Derive unique tagged shirt options
  const uniqueProducts = useMemo(() => {
    const list = galleryItems.map(item => (item.name || '').trim()).filter(Boolean);
    return Array.from(new Set(list));
  }, [galleryItems]);

  // Statistics for visual enhancement
  const userSubmissionsCount = galleryItems.filter(item => item.isUserSubmission).length;
  const featuredCount = galleryItems.filter(item => item.featured).length;

  // Filtered and sorted items
  const filteredItems = useMemo(() => {
    let result = [...galleryItems];

    // Search query logic
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(item => 
        item.caption.toLowerCase().includes(query) ||
        item.userDisplayName.toLowerCase().includes(query) ||
        item.name.toLowerCase().includes(query)
      );
    }

    // Shirt Tag filter
    if (selectedProduct !== 'all') {
      result = result.filter(item => item.name === selectedProduct);
    }

    // Source filter (user uploads vs in-house studio fallback mockups)
    if (selectedSource === 'user') {
      result = result.filter(item => item.isUserSubmission);
    } else if (selectedSource === 'studio') {
      result = result.filter(item => !item.isUserSubmission);
    }

    // Featured only
    if (onlyFeatured) {
      result = result.filter(item => item.featured);
    }

    // Sort items
    if (sortBy === 'featured') {
      // Featured items first, then original order
      result.sort((a, b) => {
        if (a.featured && !b.featured) return -1;
        if (!a.featured && b.featured) return 1;
        return 0; // maintain default pre-established order (latest uploads prepended)
      });
    } else if (sortBy === 'oldest') {
      // Reverse order (pre-calculated array has newer first)
      result.reverse();
    } // 'newest' uses default array index order which is already prepended newer first

    return result;
  }, [galleryItems, searchQuery, selectedProduct, selectedSource, onlyFeatured, sortBy]);

  // Dynamic Schema.org Product markup injection for all individual gallery items
  // Creates structured ItemList + Product entities graph for search engine crawlers (Google, Bing, Pinterest, Gemini)
  useEffect(() => {
    if (!filteredItems || filteredItems.length === 0) return;

    const collectionSchema = buildGalleryCollectionSchema(filteredItems, availableProducts);

    let scriptEl = document.getElementById('crawler-gallery-products-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'crawler-gallery-products-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(collectionSchema, null, 2);

    return () => {
      if (scriptEl) {
        scriptEl.remove();
      }
    };
  }, [filteredItems, availableProducts]);

  // Reset filters helper
  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedProduct('all');
    setSelectedSource('all');
    setOnlyFeatured(false);
    setSortBy('featured');
  };

  return (
    <div className="min-h-screen bg-brand-bg/40 pb-24 relative w-full max-w-full overflow-x-hidden">
      {/* Visual background ambient glow - constrained to prevent horizontal scrolling */}
      <div className="absolute top-[80px] left-1/4 w-[320px] sm:w-[500px] h-[320px] sm:h-[500px] max-w-[80vw] bg-brand-primary/10 rounded-full blur-[100px] sm:blur-[120px] pointer-events-none" />
      <div className="absolute top-[300px] right-1/4 w-[260px] sm:w-[400px] h-[260px] sm:h-[400px] max-w-[70vw] bg-amber-400/10 rounded-full blur-[80px] sm:blur-[100px] pointer-events-none" />

      {/* Hero Header Block */}
      <div className="bg-gradient-to-b from-white to-transparent dark:from-stone-900 dark:to-transparent pt-24 sm:pt-32 pb-10 sm:pb-12 border-b border-gray-150/40 dark:border-stone-800 relative">
        <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10">
          
          {/* Back Trigger */}
          <button
            id="gallery-back-home-btn"
            onClick={onBack}
            className="group inline-flex items-center gap-2 text-xs font-bold text-gray-500 hover:text-gray-900 dark:text-stone-400 dark:hover:text-stone-100 mb-6 bg-white dark:bg-stone-800 border border-gray-100 dark:border-stone-700 px-4 py-2 rounded-xl transition-all shadow-sm cursor-pointer"
          >
            <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
            <span>Store Home</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
            <div className="space-y-3 sm:space-y-4 max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 px-3.5 py-1.5 rounded-full border border-amber-500/20 text-[10px] font-black tracking-widest uppercase font-mono">
                <Sparkles size={13} className="animate-pulse" />
                <span>Guild Hall Chronicles</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-black tracking-tight text-gray-900 dark:text-stone-100 leading-tight">
                The Mythic <span className="text-amber-600 dark:text-amber-400">Artifact Gallery</span>
              </h1>
              <p className="text-gray-500 dark:text-stone-400 text-sm md:text-base leading-relaxed font-medium">
                Step inside campaign records, epic armor snapshots, cozy forge hoodies, and matched builds shared by our legendary guild members. Click any artifact card to examine gear, load schematics, and customize equipment instantly!
              </p>

              {/* Schema.org Product SEO Status Indicator */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div 
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 text-[10px] sm:text-[11px] font-bold font-mono shadow-2xs"
                  title="Individual gallery items are linked with Schema.org Product structured data for Google Rich Results"
                >
                  <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
                  <span>Schema.org Product SEO</span>
                  <span className="text-[9px] sm:text-[10px] bg-emerald-200/60 dark:bg-emerald-800/60 px-1.5 py-0.2 rounded-full font-black">
                    {filteredItems.length} Products Indexed
                  </span>
                </div>

                <button
                  id="gallery-view-schema-jsonld-btn"
                  type="button"
                  onClick={() => {
                    setSelectedSchemaItemIndex('all');
                    setIsSchemaModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-[10px] sm:text-[11px] font-bold text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white transition-all shadow-2xs cursor-pointer hover:border-amber-400"
                  title="View Schema.org Product JSON-LD output for search engines"
                >
                  <Code size={12} className="text-amber-500" />
                  <span>Inspect JSON-LD</span>
                </button>
              </div>
            </div>

            {/* Upload action and mini-stats side-cards */}
            <div className="flex flex-col sm:flex-row items-stretch gap-3 sm:gap-4 shrink-0 w-full lg:w-auto">
              <div className="bg-white dark:bg-stone-900 border border-gray-100 dark:border-stone-800 p-4 sm:p-5 rounded-[24px] shadow-sm flex flex-col justify-between sm:w-44">
                <div className="flex items-center justify-between text-gray-400 dark:text-stone-400">
                  <span className="text-[10px] font-bold uppercase tracking-wider font-mono">Guild Chronicles</span>
                  <Users size={15} className="text-amber-500" />
                </div>
                <div className="mt-3 sm:mt-4">
                  <span className="text-2xl sm:text-3xl font-black text-gray-950 dark:text-stone-100 block">{userSubmissionsCount}</span>
                  <span className="text-[10px] font-semibold text-gray-400 dark:text-stone-400">Approved adventurer uploads</span>
                </div>
              </div>

              <div className="bg-white dark:bg-stone-900 border border-gray-100 dark:border-stone-800 p-4 sm:p-5 rounded-[24px] shadow-sm flex flex-col justify-between sm:w-44">
                <div className="flex items-center justify-between text-gray-400 dark:text-stone-400">
                  <span className="text-[10px] font-bold uppercase tracking-wider font-mono">Spotlight Best</span>
                  <Star size={15} fill="currentColor" className="text-yellow-400" />
                </div>
                <div className="mt-3 sm:mt-4">
                  <span className="text-2xl sm:text-3xl font-black text-gray-950 dark:text-stone-100 block">{featuredCount}</span>
                  <span className="text-[10px] font-semibold text-gray-400 dark:text-stone-400">Hall of fame spotlights</span>
                </div>
              </div>

              <button
                id="gallery-upload-btn"
                onClick={onUploadClick}
                className={cn(
                  "p-4 sm:p-5 rounded-[24px] shadow-lg flex flex-col justify-between text-left group transition-all hover:scale-[1.02] active:scale-98 cursor-pointer w-full sm:w-auto min-w-[200px]",
                  isAdmin 
                    ? "bg-gradient-to-br from-amber-700 via-amber-600 to-amber-500 text-white shadow-amber-700/25 border border-amber-500/30" 
                    : "bg-brand-primary hover:bg-brand-primary/95 text-white shadow-brand-primary/25"
                )}
              >
                <div className="p-2 bg-white/20 rounded-xl self-start mb-3 flex items-center gap-1.5">
                  {isAdmin ? <Zap size={18} className="text-amber-200" /> : <Flame size={18} />}
                  <span className="text-[9px] font-black uppercase tracking-wider text-white bg-black/20 px-2 py-0.5 rounded font-mono">
                    {isAdmin ? 'Admin Direct' : '+20 Forge Embers'}
                  </span>
                </div>
                <div>
                  <h4 className="font-bold text-sm leading-tight flex items-center gap-1.5 text-white">
                    {isAdmin ? "⚡ Direct Artifact Upload" : "Submit Guild Artifact"}
                  </h4>
                  <p className="text-[10px] text-white/90 font-medium mt-1 leading-snug">
                    {isAdmin 
                      ? "Publish high-res photos immediately to Live Gallery without submittal review!" 
                      : "Share your forged gear snapshot & claim 20 Forge Embers!"}
                  </p>
                </div>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Advanced Filters Deck */}
      <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 mt-8 sm:mt-12">
        <div className="bg-white dark:bg-stone-900 rounded-3xl border border-gray-150/60 dark:border-stone-800 p-4 sm:p-5 shadow-sm space-y-4">
          
          <div className="flex flex-col lg:flex-row gap-3 sm:gap-4 items-stretch lg:items-center justify-between">
            {/* Search Frame */}
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                id="gallery-search-input"
                type="text"
                placeholder="Search artifacts, gear tags, adventurer names..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-10 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-150 dark:border-stone-700 rounded-xl text-xs focus:outline-none focus:border-brand-primary focus:bg-white dark:focus:bg-stone-850 transition-all font-semibold"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filter Pill Badges */}
            <div className="flex flex-wrap gap-2 items-center">
              
              {/* Product selection Tag */}
              <div className="relative flex-1 sm:flex-none">
                <Shirt size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <select
                  id="gallery-product-select"
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  className="w-full sm:w-auto bg-gray-50 dark:bg-stone-800 pl-9 pr-8 py-3 border border-gray-150 dark:border-stone-700 rounded-xl text-xs font-bold focus:outline-none focus:border-brand-primary focus:bg-white transition-all appearance-none cursor-pointer text-gray-800 dark:text-stone-200"
                >
                  <option value="all">🛡️ All Outfits & Gear</option>
                  {uniqueProducts.map((p, idx) => (
                    <option key={`gallery-filter-${p}-${idx}`} value={p}>{p}</option>
                  ))}
                </select>
                <ChevronDown size={12} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>

              {/* Source/Uploader Selector */}
              <div className="flex bg-gray-100 dark:bg-stone-800 p-1 rounded-xl w-full sm:w-auto justify-between sm:justify-start">
                <button
                  onClick={() => setSelectedSource('all')}
                  className={cn(
                    "flex-1 sm:flex-none px-3 sm:px-4 py-2.5 min-h-[44px] rounded-lg font-bold text-[11px] transition-all cursor-pointer text-center flex items-center justify-center",
                    selectedSource === 'all' 
                      ? "bg-white dark:bg-stone-900 text-gray-900 dark:text-stone-100 shadow-sm" 
                      : "text-gray-500 dark:text-stone-400 hover:text-gray-900"
                  )}
                >
                  All Items
                </button>
                <button
                  onClick={() => setSelectedSource('user')}
                  className={cn(
                    "flex-1 sm:flex-none px-3 sm:px-4 py-2.5 min-h-[44px] rounded-lg font-bold text-[11px] transition-all cursor-pointer flex items-center justify-center gap-1",
                    selectedSource === 'user' 
                      ? "bg-white dark:bg-stone-900 text-gray-900 dark:text-stone-100 shadow-sm" 
                      : "text-gray-500 dark:text-stone-400 hover:text-gray-900"
                  )}
                >
                  <Users size={11} />
                  <span>Adventurers</span>
                </button>
                <button
                  onClick={() => setSelectedSource('studio')}
                  className={cn(
                    "flex-1 sm:flex-none px-3 sm:px-4 py-2.5 min-h-[44px] rounded-lg font-bold text-[11px] transition-all cursor-pointer flex items-center justify-center gap-1",
                    selectedSource === 'studio' 
                      ? "bg-white dark:bg-stone-900 text-gray-900 dark:text-stone-100 shadow-sm" 
                      : "text-gray-500 dark:text-stone-400 hover:text-gray-900"
                  )}
                >
                  <Grid size={11} />
                  <span>Guild Armory</span>
                </button>
              </div>

              {/* Sort selector */}
              <div className="relative flex-1 sm:flex-none">
                <SlidersHorizontal size={12} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <select
                  id="gallery-sort-select"
                  value={sortBy}
                  onChange={(e: any) => setSortBy(e.target.value)}
                  className="w-full sm:w-auto bg-gray-50 dark:bg-stone-800 pl-9 pr-8 py-3 border border-gray-150 dark:border-stone-700 rounded-xl text-xs font-bold focus:outline-none focus:border-brand-primary focus:bg-white transition-all appearance-none cursor-pointer text-gray-800 dark:text-stone-200"
                >
                  <option value="featured">✨ Featured Priority</option>
                  <option value="newest">🕒 Newest Uploads</option>
                  <option value="oldest">⏳ Oldest Chronicles</option>
                </select>
                <ChevronDown size={12} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>

            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-stone-800 flex-col sm:flex-row gap-3">
            <div className="flex items-center gap-4">
              {/* Highlight featured flag */}
              <label className="flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-stone-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyFeatured}
                  onChange={(e) => setOnlyFeatured(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 dark:border-stone-600 text-brand-primary focus:ring-brand-primary accent-brand-primary cursor-pointer"
                />
                <span className="flex items-center gap-1">
                  <Star size={12} fill={onlyFeatured ? "currentColor" : "none"} className="text-yellow-400" />
                  Show Only Featured Spotlights
                </span>
              </label>
            </div>

            {/* Reset summary and count status */}
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold text-gray-400 dark:text-stone-400">
                Found <span className="text-gray-900 dark:text-stone-100">{filteredItems.length}</span> matching artifacts
              </span>
              {(searchQuery || selectedProduct !== 'all' || selectedSource !== 'all' || onlyFeatured || sortBy !== 'featured') && (
                <button
                  onClick={handleClearFilters}
                  className="text-[11px] font-black uppercase tracking-wider text-brand-primary hover:text-brand-primary/80 transition-colors cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Grid of Artifacts / Gallery items */}
      <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 mt-8">
        <AnimatePresence mode="popLayout">
          {filteredItems.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-white dark:bg-stone-900 border border-gray-150/65 dark:border-stone-800 rounded-[32px] p-12 sm:p-24 text-center max-w-lg mx-auto shadow-sm"
            >
              <div className="w-16 h-16 bg-amber-50 dark:bg-stone-800 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-200 dark:border-stone-700 text-amber-600 dark:text-amber-400">
                <ImageIcon size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-stone-100 mb-1">No Artifacts Found</h3>
              <p className="text-xs text-gray-500 dark:text-stone-400 leading-relaxed mb-6">
                Try loosening your search terms or picking another tagged armor item to find heroic gear snapshots.
              </p>
              <button
                onClick={handleClearFilters}
                className="bg-brand-primary hover:bg-brand-primary/90 text-white font-bold text-xs px-6 py-2.5 rounded-xl hover:scale-103 transition-transform cursor-pointer"
              >
                Reset Search Filters
              </button>
            </motion.div>
          ) : (
            <motion.div 
              layout
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-4 sm:gap-6"
            >
              {filteredItems.map((item, index) => {
                const metadata = getGalleryItemMetadata(item);
                const matchedProduct = availableProducts.find(p => {
                  if (item.productId && p.id === item.productId) return true;
                  const pName = (p.name || '').toLowerCase().trim();
                  const iName = (item.name || '').toLowerCase().trim();
                  if (!pName || !iName) return false;
                  return pName === iName || pName.includes(iName) || iName.includes(pName);
                });
                const productPrice = matchedProduct?.price ? Number(matchedProduct.price).toFixed(2) : (item.price ? Number(item.price).toFixed(2) : "34.00");
                const itemSlug = (item.name || 'guild-artifact').toLowerCase().replace(/[^a-z0-9]+/g, '-');
                const productSku = `FFC-GALLERY-${itemSlug.toUpperCase()}-${index + 1}`;
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                const itemUrl = matchedProduct ? `${origin}/#product-${matchedProduct.id}` : `${origin}/gallery#artifact-${itemSlug}`;

                return (
                  <motion.div
                    layout
                    key={item.url + '_' + index}
                    itemScope
                    itemType="https://schema.org/Product"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className={cn(
                      "bg-white dark:bg-stone-900 rounded-[24px] sm:rounded-[28px] overflow-hidden border border-gray-150/60 dark:border-stone-800 transition-all flex flex-col group relative hover:shadow-xl hover:border-gray-200 dark:hover:border-stone-700",
                      item.featured && "ring-4 ring-yellow-400/30 border-yellow-400/50 shadow-yellow-500/10"
                    )}
                  >
                    {/* Schema.org Product Microdata for search engine spiders (Google, Bing, Pinterest) */}
                    <meta itemProp="name" content={item.name} />
                    <meta itemProp="image" content={item.url} />
                    <meta itemProp="description" content={item.caption ? `${item.caption}. ${metadata.richAlt}` : metadata.richAlt} />
                    <meta itemProp="sku" content={productSku} />
                    <meta itemProp="material" content={metadata.baseProduct} />
                    <div itemProp="brand" itemScope itemType="https://schema.org/Brand" className="hidden">
                      <meta itemProp="name" content="Fantasy Forge Creations" />
                    </div>
                    <div itemProp="offers" itemScope itemType="https://schema.org/Offer" className="hidden">
                      <meta itemProp="priceCurrency" content="USD" />
                      <meta itemProp="price" content={productPrice} />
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
                    <div itemProp="additionalProperty" itemScope itemType="https://schema.org/PropertyValue" className="hidden">
                      <meta itemProp="name" content="Print Finish" />
                      <meta itemProp="value" content={metadata.printFinish} />
                    </div>
                    <div itemProp="additionalProperty" itemScope itemType="https://schema.org/PropertyValue" className="hidden">
                      <meta itemProp="name" content="Base Armor Garment" />
                      <meta itemProp="value" content={metadata.baseProduct} />
                    </div>

                    {/* Corner Badges: Featured Star if present */}
                    {item.featured && (
                      <div className="absolute top-3.5 left-3.5 z-15 pointer-events-none">
                        <div className="bg-yellow-400 text-gray-950 p-1.5 sm:p-2 rounded-full shadow-md border border-white/20 flex items-center justify-center">
                          <Star size={11} fill="currentColor" />
                        </div>
                      </div>
                    )}

                    {/* Image space inside card - clicking opens full-screen lightbox zoom */}
                    <div 
                      id={`gallery-photo-${index}`}
                      onClick={() => handleOpenLightbox(index)}
                      className="relative aspect-[4/5] bg-gray-950 overflow-hidden shrink-0 cursor-pointer"
                      title="Click photo to inspect print in full-screen zoom"
                    >
                      <img
                        src={item.url}
                        alt={item.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                      />
                      
                      {/* Zoom inspection overlay hint */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none z-10">
                        <div className="bg-stone-900/90 text-white text-xs font-black uppercase tracking-wider px-3.5 py-2 rounded-full border border-white/20 shadow-2xl flex items-center gap-2 backdrop-blur-md transform translate-y-2 group-hover:translate-y-0 transition-transform">
                          <ZoomIn size={14} className="text-amber-400" />
                          <span>Inspect Print</span>
                        </div>
                      </div>

                      {/* Gradient bottom cover */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3.5 sm:p-4 flex flex-col justify-end h-3/4 pointer-events-none">
                        <div className="flex items-center gap-2 mb-1.5">
                          <img 
                            src={item.userPhotoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${item.userDisplayName}`}
                            className="w-5 h-5 rounded-full border border-white/50 shrink-0"
                            alt={item.userDisplayName}
                          />
                          <span className="text-white text-[10px] font-bold tracking-wide uppercase truncate">
                            {item.userDisplayName}
                          </span>
                        </div>
                        <p className="text-white text-xs font-black tracking-wide uppercase line-clamp-2">
                          "{item.caption}"
                        </p>
                      </div>

                      {/* Context-aware action buttons overlay */}
                      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                        {/* Small, context-aware 'Share to Instagram' icon on card overlay */}
                        <button
                          id={`gallery-ig-overlay-btn-${index}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInstagramItem(item);
                          }}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all cursor-pointer border border-white/30 backdrop-blur-sm group/ig"
                          title="Share to Instagram (Pre-filled caption generator)"
                          aria-label="Share this artifact to Instagram"
                        >
                          <Instagram size={16} className="group-hover/ig:rotate-6 transition-transform" />
                        </button>

                        {/* Edit User Image button (user who uploaded it or admin) */}
                        {(isAdmin || (user && (user.uid === item.userId || user.email === item.userId || (item.uploadedBy && user.displayName === item.uploadedBy)))) && (
                          <button
                            id={`gallery-edit-photo-overlay-btn-${index}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingUserImageItem(item);
                            }}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-stone-900/80 hover:bg-stone-800 text-amber-400 flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all cursor-pointer border border-amber-500/30 backdrop-blur-sm"
                            title="Edit your uploaded artifact"
                            aria-label="Edit your uploaded image"
                          >
                            <Edit3 size={15} />
                          </button>
                        )}

                        {/* Admin Alt Text Edit button */}
                        {isAdmin && (
                          <button
                            id={`gallery-admin-alt-overlay-btn-${index}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingAltTextItem(item);
                            }}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-stone-900/80 hover:bg-stone-800 text-indigo-400 flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all cursor-pointer border border-indigo-500/30 backdrop-blur-sm"
                            title="Admin: Edit image alt text"
                            aria-label="Edit image alt text"
                          >
                            <FileText size={15} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Card info footer */}
                    <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between bg-white dark:bg-stone-900">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 flex items-center gap-1.5 font-mono">
                          <Shirt size={10} className="text-brand-primary shrink-0" />
                          <span>Tagged Armor:</span>
                        </div>
                        <h4 className="text-xs font-black text-gray-900 dark:text-stone-100 mt-1 uppercase tracking-wide group-hover:text-brand-primary transition-colors line-clamp-1">
                          {item.name}
                        </h4>
                        <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5 truncate">
                          <span>{metadata.baseProduct}</span>
                          <span className="text-gray-300 dark:text-stone-600">•</span>
                          <span className="text-stone-500 dark:text-stone-400 truncate">{metadata.printFinish}</span>
                        </div>
                      </div>
                      
                      <div className="mt-3 sm:mt-4 pt-2 border-t border-gray-100 dark:border-stone-800 flex items-center justify-between text-xs gap-1 flex-wrap">
                        <button
                          id={`gallery-inspect-btn-${index}`}
                          type="button"
                          onClick={() => handleOpenLightbox(index)}
                          className="min-h-[44px] min-w-[44px] px-2 py-2 text-stone-600 dark:text-stone-400 hover:text-amber-500 font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                          title="Zoom & Inspect print photo"
                        >
                          <ZoomIn size={14} className="text-amber-500" />
                          <span>Inspect</span>
                        </button>

                        <button
                          id={`gallery-share-ig-footer-btn-${index}`}
                          type="button"
                          onClick={() => setInstagramItem(item)}
                          className="min-h-[44px] min-w-[44px] px-2 py-2 text-stone-600 dark:text-stone-400 hover:text-rose-500 font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                          title="Generate caption & share on Instagram"
                        >
                          <Instagram size={14} className="text-rose-500" />
                          <span>Share IG</span>
                        </button>

                        <button
                          id={`gallery-schema-card-btn-${index}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSchemaItemIndex(index);
                            setIsSchemaModalOpen(true);
                          }}
                          className="min-h-[44px] min-w-[44px] px-2 py-2 text-stone-500 dark:text-stone-500 hover:text-emerald-600 dark:hover:text-emerald-400 font-mono text-[10px] font-bold flex items-center justify-center gap-0.5 cursor-pointer transition-colors"
                          title="View Schema.org Product JSON-LD for this item"
                        >
                          <ShieldCheck size={13} className="text-emerald-500" />
                          <span>Schema</span>
                        </button>

                        <button
                          id={`gallery-examine-gear-btn-${index}`}
                          type="button"
                          onClick={() => onItemClick(item)}
                          className="min-h-[44px] min-w-[44px] px-2.5 py-2 text-brand-primary hover:text-brand-primary/80 font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ml-auto"
                          title="Examine tagged armor item details"
                        >
                          <span>Examine &rarr;</span>
                        </button>
                      </div>
                    </div>

                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Floating Action Upload Button on Mobile & Tablets */}
      <div className="fixed bottom-6 right-6 z-40 lg:hidden">
        <button
          id="gallery-floating-upload-btn"
          onClick={onUploadClick}
          className="bg-brand-primary hover:bg-brand-primary/95 text-white font-black text-xs py-3 px-5 rounded-full shadow-2xl flex items-center gap-2 border border-white/20 active:scale-95 transition-transform"
        >
          <Flame size={16} />
          <span>Submit Artifact</span>
        </button>
      </div>

      {/* Lightbox Zoom Modal for Print Inspection */}
      <GalleryLightbox
        isOpen={isLightboxOpen}
        items={filteredItems}
        availableProducts={availableProducts}
        initialIndex={lightboxIndex}
        onClose={() => setIsLightboxOpen(false)}
        onSelectProduct={(item) => onItemClick(item)}
        onShareInstagram={(item) => setInstagramItem(item)}
        onEditUserImage={(item) => setEditingUserImageItem(item)}
        onEditAltText={(item) => setEditingAltTextItem(item)}
        currentUser={user}
        isAdmin={isAdmin}
      />

      {/* Pre-filled Instagram Caption Generator Modal */}
      <InstagramCaptionModal
        isOpen={!!instagramItem}
        onClose={() => setInstagramItem(null)}
        item={instagramItem}
      />

      {/* User Artifact Edit Modal */}
      <EditUserImageModal
        isOpen={!!editingUserImageItem}
        item={editingUserImageItem}
        onClose={() => setEditingUserImageItem(null)}
        onUpdateSuccess={() => {
          onRefresh?.();
        }}
      />

      {/* Admin Image Alt Text Modal */}
      <AdminAltTextModal
        isOpen={!!editingAltTextItem}
        item={editingAltTextItem}
        onClose={() => setEditingAltTextItem(null)}
        onUpdateSuccess={() => {
          onRefresh?.();
        }}
      />

      {/* Schema.org Product Structured Data Inspector Modal */}
      <AnimatePresence>
        {isSchemaModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSchemaModalOpen(false)}
              className="absolute inset-0 bg-stone-950/80 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-3xl max-h-[85vh] bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col z-10"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-gray-150 dark:border-stone-800 flex items-center justify-between bg-stone-50/70 dark:bg-stone-950/50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-stone-100 flex items-center gap-2">
                      <span>Schema.org Product Markup Inspector</span>
                      <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-mono px-2 py-0.5 rounded-full font-bold">
                        JSON-LD Active
                      </span>
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-stone-400">
                      Generated dynamically via <code className="font-mono text-amber-600 dark:text-amber-400">getGalleryItemMetadata</code> for search engine crawlers
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSchemaModalOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-800 cursor-pointer transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* View Target Switcher */}
              <div className="px-6 py-3 bg-gray-50 dark:bg-stone-950/30 border-b border-gray-150 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-600 dark:text-stone-300 font-mono uppercase text-[10px]">Inspect Target:</span>
                  <select
                    value={selectedSchemaItemIndex}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedSchemaItemIndex(val === 'all' ? 'all' : parseInt(val, 10));
                    }}
                    className="bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-xs text-gray-900 dark:text-stone-100 rounded-lg px-2.5 py-1.5 font-medium outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="all">Full Gallery Collection Graph ({filteredItems.length} Products)</option>
                    {filteredItems.map((item, idx) => (
                      <option key={idx} value={idx}>
                        Item #{idx + 1}: {item.name} ({getGalleryItemMetadata(item).baseProduct})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const schemaData = selectedSchemaItemIndex === 'all'
                        ? buildGalleryCollectionSchema(filteredItems, availableProducts)
                        : buildGalleryItemProductSchema(filteredItems[selectedSchemaItemIndex], availableProducts, true);
                      navigator.clipboard.writeText(JSON.stringify(schemaData, null, 2));
                      setSchemaCopied(true);
                      setTimeout(() => setSchemaCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 bg-brand-primary hover:bg-brand-primary/90 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm cursor-pointer transition-all active:scale-98"
                  >
                    {schemaCopied ? <Check size={13} /> : <Copy size={13} />}
                    <span>{schemaCopied ? 'Copied to Clipboard!' : 'Copy JSON-LD'}</span>
                  </button>

                  <a
                    href="https://search.google.com/test/rich-results"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 hover:border-amber-400 text-xs font-bold text-gray-700 dark:text-stone-300 px-3 py-1.5 rounded-lg shadow-2xs transition-colors"
                  >
                    <span>Rich Results Test</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>

              {/* Code display body */}
              <div className="p-6 overflow-y-auto font-mono text-xs leading-relaxed space-y-4">
                {selectedSchemaItemIndex !== 'all' && typeof selectedSchemaItemIndex === 'number' && filteredItems[selectedSchemaItemIndex] && (() => {
                  const currentItem = filteredItems[selectedSchemaItemIndex];
                  const currentMeta = getGalleryItemMetadata(currentItem);
                  return (
                    <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 rounded-xl p-3.5 space-y-1.5 font-sans">
                      <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wide font-mono">
                        Extracted Rich Metadata:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-700 dark:text-stone-300">
                        <div><strong className="font-semibold text-stone-900 dark:text-stone-100">Base Garment:</strong> {currentMeta.baseProduct}</div>
                        <div><strong className="font-semibold text-stone-900 dark:text-stone-100">Print Finish:</strong> {currentMeta.printFinish}</div>
                        <div className="sm:col-span-2"><strong className="font-semibold text-stone-900 dark:text-stone-100">Schema Alt Text:</strong> {currentMeta.richAlt}</div>
                      </div>
                    </div>
                  );
                })()}

                <div className="relative rounded-2xl bg-stone-950 p-4 border border-stone-800 text-emerald-400 overflow-x-auto shadow-inner">
                  <pre className="text-[11px] leading-snug">
                    {JSON.stringify(
                      selectedSchemaItemIndex === 'all'
                        ? buildGalleryCollectionSchema(filteredItems, availableProducts)
                        : buildGalleryItemProductSchema(filteredItems[selectedSchemaItemIndex], availableProducts, true),
                      null,
                      2
                    )}
                  </pre>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
