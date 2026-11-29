import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Key, 
  Crown, 
  Sparkles, 
  Gift, 
  ShoppingBag, 
  ShieldCheck, 
  Heart, 
  Tag, 
  Percent, 
  Truck, 
  Flame, 
  Check, 
  ArrowRight, 
  X, 
  Lock, 
  Unlock, 
  Layers, 
  ChevronRight,
  Clock,
  Eye,
  Camera,
  Plus,
  SlidersHorizontal,
  Search,
  ExternalLink
} from 'lucide-react';
import { Product, ProductVariant, SecretLink, SecretLinkBannerTheme } from '../types';
import { useFirebase } from './FirebaseProvider';
import { cn } from '../lib/utils';
import { getEffectiveProductThumbnail, getCustomProductImages } from '../lib/productCustomImages';
import ProductModal from './ProductModal';
import HighlightText from './HighlightText';

interface SecretLinkShowcaseProps {
  activeSecretLink?: SecretLink | null;
  unlockedSecretLinks?: SecretLink[];
  allProducts: Product[];
  onAddToCart: (product: Product, variant?: ProductVariant) => void;
  onAddMultipleToCart?: (items: { product: Product; variant?: ProductVariant; quantity?: number }[]) => void;
  onNavigateToShop?: () => void;
  onLockLink?: (token: string) => void;
  onSelectSecretLink?: (link: SecretLink) => void;
}

export default function SecretLinkShowcase({
  activeSecretLink,
  unlockedSecretLinks = [],
  allProducts = [],
  onAddToCart,
  onAddMultipleToCart,
  onNavigateToShop,
  onLockLink,
  onSelectSecretLink
}: SecretLinkShowcaseProps) {
  const { wishlist, toggleWishlist } = useFirebase();
  const [selectedProductId, setSelectedProductId] = useState<number | string | null>(null);
  const [addedAnimationId, setAddedAnimationId] = useState<string | number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Determine current active secret link
  const currentLink = activeSecretLink || unlockedSecretLinks[0] || null;

  // Banner theme styles
  const themeKey: SecretLinkBannerTheme = currentLink?.bannerTheme || 'obsidian_gold';
  const themeConfig = useMemo(() => {
    switch (themeKey) {
      case 'emerald_mystic':
        return {
          heroBg: 'from-[#061e14] via-[#092d1e] to-[#04140d]',
          border: 'border-emerald-500/40',
          accent: 'text-emerald-400',
          badgeBg: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300',
          btnPrimary: 'bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black',
          glow: 'bg-emerald-500/15'
        };
      case 'ruby_ember':
        return {
          heroBg: 'from-[#23090b] via-[#350d11] to-[#180507]',
          border: 'border-rose-500/40',
          accent: 'text-rose-400',
          badgeBg: 'bg-rose-500/20 border-rose-500/40 text-rose-300',
          btnPrimary: 'bg-rose-500 hover:bg-rose-400 text-white font-black',
          glow: 'bg-rose-500/15'
        };
      case 'royal_amethyst':
        return {
          heroBg: 'from-[#170a24] via-[#241038] to-[#100619]',
          border: 'border-purple-500/40',
          accent: 'text-purple-400',
          badgeBg: 'bg-purple-500/20 border-purple-500/40 text-purple-300',
          btnPrimary: 'bg-purple-500 hover:bg-purple-400 text-white font-black',
          glow: 'bg-purple-500/15'
        };
      case 'parchment_scroll':
        return {
          heroBg: 'from-[#231b14] via-[#2f241a] to-[#1c150f]',
          border: 'border-amber-400/40',
          accent: 'text-amber-300',
          badgeBg: 'bg-amber-500/25 border-amber-400/40 text-amber-200',
          btnPrimary: 'bg-amber-500 hover:bg-amber-400 text-stone-950 font-black',
          glow: 'bg-amber-500/20'
        };
      case 'obsidian_gold':
      default:
        return {
          heroBg: 'from-[#141210] via-[#1f1a15] to-[#110e0c]',
          border: 'border-amber-500/40',
          accent: 'text-amber-400',
          badgeBg: 'bg-amber-500/20 border-amber-500/40 text-amber-300',
          btnPrimary: 'bg-amber-500 hover:bg-amber-400 text-stone-950 font-black',
          glow: 'bg-amber-500/15'
        };
    }
  }, [themeKey]);

  // Filter ONLY products chosen for this Secret Link
  const secretProducts = useMemo(() => {
    if (!currentLink || !Array.isArray(allProducts)) return [];

    const targetIds = new Set<string>();
    if (currentLink.targetProductId) {
      targetIds.add(String(currentLink.targetProductId).trim());
    }
    if (currentLink.unlockedProductIds && Array.isArray(currentLink.unlockedProductIds)) {
      currentLink.unlockedProductIds.forEach(id => targetIds.add(String(id).trim()));
    }

    let items = allProducts.filter(p => targetIds.has(String(p.id).trim()));

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      items = items.filter(p => 
        (p.name || '').toLowerCase().includes(q) || 
        (p.description || '').toLowerCase().includes(q)
      );
    }

    return items;
  }, [currentLink, allProducts, searchQuery]);

  // Discount percentage from perks
  const discountPercent = currentLink?.exclusivePerks?.discountPercent || 0;

  // Calculate discounted price
  const calculateDiscountedPrice = (rawPrice: number | string | undefined) => {
    const numeric = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice || '29.99'));
    if (isNaN(numeric) || numeric <= 0) return { original: 29.99, discounted: 29.99, saved: 0 };
    if (!discountPercent || discountPercent <= 0) return { original: numeric, discounted: numeric, saved: 0 };
    const discounted = Math.max(0.99, numeric * (1 - discountPercent / 100));
    return {
      original: numeric,
      discounted,
      saved: numeric - discounted
    };
  };

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    const primaryVariant = product.variants?.[0];
    onAddToCart(product, primaryVariant);
    setAddedAnimationId(product.id);
    setTimeout(() => setAddedAnimationId(null), 1800);
  };

  if (!currentLink) {
    return (
      <div className="pt-28 pb-20 max-w-3xl mx-auto px-4 text-center">
        <div className="w-20 h-20 rounded-3xl bg-stone-900 border border-amber-500/30 flex items-center justify-center text-amber-500 mx-auto mb-6">
          <Lock size={36} />
        </div>
        <h2 className="text-3xl font-heading font-black text-stone-100 mb-3">
          Restricted Armory Vault
        </h2>
        <p className="text-stone-400 mb-8 max-w-md mx-auto text-sm leading-relaxed">
          You need an active VIP secret link or invitation token to unlock confidential listings and tailored artisan commissions.
        </p>
        <button
          onClick={onNavigateToShop}
          className="px-6 py-3.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg cursor-pointer transition-all inline-flex items-center gap-2"
        >
          <span>Return to Public Armory</span>
          <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 pt-20 pb-24">
      {/* 1. HERO BANNER: Atmospheric & Bespoke to the Secret Link */}
      <div className={`relative overflow-hidden bg-gradient-to-b ${themeConfig.heroBg} border-b ${themeConfig.border} py-16 sm:py-20 px-4 sm:px-6 lg:px-8`}>
        {/* Ambient atmospheric glows */}
        <div className={`absolute top-0 right-1/4 w-96 h-96 ${themeConfig.glow} blur-3xl pointer-events-none rounded-full`} />
        <div className="absolute bottom-0 left-10 w-72 h-72 bg-amber-500/10 blur-3xl pointer-events-none rounded-full" />

        <div className="relative max-w-7xl mx-auto z-10">
          {/* Multi-vault switcher if customer has multiple secret links unlocked */}
          {unlockedSecretLinks.length > 1 && (
            <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-none">
              <span className="text-[11px] font-mono text-stone-400 uppercase tracking-widest shrink-0 mr-1">
                Unlocked Vaults ({unlockedSecretLinks.length}):
              </span>
              {unlockedSecretLinks.map(link => {
                const isSelected = link.id === currentLink.id;
                return (
                  <button
                    key={link.id}
                    onClick={() => onSelectSecretLink && onSelectSecretLink(link)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer border",
                      isSelected
                        ? "bg-amber-500 text-stone-950 border-amber-400 shadow-md font-black"
                        : "bg-stone-900/80 hover:bg-stone-800 text-stone-300 border-stone-800"
                    )}
                  >
                    <Key size={12} className={isSelected ? "text-stone-950" : "text-amber-400"} />
                    <span>{link.recipientName}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-3xl space-y-4">
              {/* Recipient Confidentiality Badge */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-black uppercase tracking-widest ${themeConfig.badgeBg}`}>
                  <Crown size={14} className="text-amber-400" />
                  <span>VIP Secret Access • {currentLink.recipientName}</span>
                </div>

                {discountPercent > 0 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-black text-xs">
                    <Percent size={13} />
                    <span>{discountPercent}% VIP Discount Active</span>
                  </span>
                )}
              </div>

              {/* Welcome Headline */}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-black text-white tracking-tight leading-tight">
                {currentLink.welcomeHeadline || currentLink.title}
              </h1>

              {/* Welcome Message */}
              <p className="text-stone-300 text-base sm:text-lg leading-relaxed max-w-2xl font-sans">
                {currentLink.welcomeMessage || currentLink.description || 'Welcome to your private armory vault. These items have been curated exclusively for your order and are hidden from public shoppers.'}
              </p>

              {/* VIP Perks Bar */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {discountPercent > 0 && (
                  <div className="flex items-center gap-1.5 bg-stone-900/80 border border-stone-800 px-3 py-1.5 rounded-xl text-xs text-stone-200">
                    <Tag size={13} className="text-amber-400" />
                    <span>{discountPercent}% Off All Vault Items</span>
                  </div>
                )}
                {currentLink.exclusivePerks?.freeShipping && (
                  <div className="flex items-center gap-1.5 bg-stone-900/80 border border-stone-800 px-3 py-1.5 rounded-xl text-xs text-stone-200">
                    <Truck size={13} className="text-emerald-400" />
                    <span>Complimentary Teleport Dispatch</span>
                  </div>
                )}
                {currentLink.exclusivePerks?.priorityForging && (
                  <div className="flex items-center gap-1.5 bg-stone-900/80 border border-stone-800 px-3 py-1.5 rounded-xl text-xs text-stone-200">
                    <Flame size={13} className="text-orange-400" />
                    <span>Priority Blacksmith Queue</span>
                  </div>
                )}
                {currentLink.exclusivePerks?.customGift && (
                  <div className="flex items-center gap-1.5 bg-stone-900/80 border border-stone-800 px-3 py-1.5 rounded-xl text-xs text-stone-200">
                    <Gift size={13} className="text-purple-400" />
                    <span>Gift: {currentLink.exclusivePerks.customGift}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Action Box */}
            <div className="bg-stone-900/90 border border-stone-800 p-6 rounded-3xl backdrop-blur-md shadow-2xl flex flex-col gap-3 min-w-[280px] w-full lg:w-auto">
              <div className="flex items-center justify-between text-xs pb-3 border-b border-stone-800">
                <span className="text-stone-400 font-medium">Vault Status:</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <ShieldCheck size={14} /> Active Session
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-400 font-medium">Secret Items:</span>
                <span className="text-white font-mono font-bold">
                  {secretProducts.length} Exclusive Item{secretProducts.length !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-400 font-medium">Store Catalog Status:</span>
                <span className="text-amber-400 font-bold text-[11px]">
                  🔒 Hidden from Main Store
                </span>
              </div>

              {onLockLink && (
                <button
                  type="button"
                  onClick={() => onLockLink(currentLink.token)}
                  className="mt-2 text-stone-400 hover:text-stone-200 text-xs py-2 px-3 rounded-xl border border-stone-800 hover:border-stone-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock size={13} />
                  <span>Lock Vault Session</span>
                </button>
              )}
            </div>
          </div>

          {/* Bespoke Blacksmith Dossier (if exclusive options notes provided) */}
          {currentLink.exclusiveOptionsNotes && (
            <div className="mt-8 p-6 rounded-3xl bg-black/40 border border-amber-500/30 backdrop-blur-md relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-black uppercase text-amber-400 tracking-wider">
                      Master Blacksmith Dossier &amp; Specifications
                    </span>
                  </div>
                  <h4 className="text-base font-heading font-black text-white mt-1 mb-1.5">
                    Tailored Customization &amp; Design Notes
                  </h4>
                  <p className="text-sm text-stone-300 leading-relaxed whitespace-pre-line font-sans">
                    {currentLink.exclusiveOptionsNotes}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. SECRET PRODUCTS SHOWCASE (SHOWING ONLY CHOSEN ITEMS) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-8 border-b border-stone-800 gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl sm:text-3xl font-heading font-black text-white">
                Secret Vault Items
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono font-black text-xs border border-amber-500/30">
                {secretProducts.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-400 mt-1">
              These pieces are exclusively unlocked by your secret link and secluded from the regular store catalog.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search within secret collection */}
            {secretProducts.length > 4 && (
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  placeholder="Filter vault items..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="bg-stone-900 border border-stone-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-stone-500 outline-none focus:border-amber-500 transition-colors w-44"
                />
              </div>
            )}

            {onNavigateToShop && (
              <button
                type="button"
                onClick={onNavigateToShop}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white rounded-xl text-xs font-bold border border-stone-800 transition-colors cursor-pointer shrink-0"
              >
                <span>Browse Full Store</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {secretProducts.length === 0 ? (
          <div className="text-center py-16 bg-stone-900/60 rounded-3xl border border-dashed border-stone-800 p-8 max-w-xl mx-auto space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-stone-800 flex items-center justify-center text-amber-500 mx-auto">
              <Layers size={28} />
            </div>
            <h3 className="text-xl font-heading font-black text-white">
              No Secret Products Assigned Yet
            </h3>
            <p className="text-xs text-stone-400 leading-relaxed">
              This secret link is currently active, but no store items have been chosen for this secret link page yet. 
              As an administrator, open <strong>Admin &gt; Secret Links</strong>, edit this link, and select which products should show here.
            </p>
            {onNavigateToShop && (
              <button
                type="button"
                onClick={onNavigateToShop}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs rounded-xl shadow cursor-pointer transition-all inline-flex items-center gap-2"
              >
                <span>Explore General Armory</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        ) : (
          /* Grid of Chosen Secret Items */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-7">
            {secretProducts.map(product => {
              const primaryId = product.id;
              const isWishlisted = wishlist.some(w => Number(w.productId) === Number(primaryId));
              const effectiveThumb = getEffectiveProductThumbnail(primaryId, product.thumbnail_url);
              const customData = getCustomProductImages(primaryId);
              const hasCustomPhotos = customData && customData.customImages && customData.customImages.length > 0;
              const { original, discounted, saved } = calculateDiscountedPrice(product.price);
              const isAdded = addedAnimationId === product.id;

              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  onClick={() => setSelectedProductId(product.id)}
                  className="group bg-stone-900 rounded-[32px] border border-stone-800 hover:border-amber-500/50 shadow-lg hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 overflow-hidden cursor-pointer flex flex-col justify-between"
                >
                  <div className="aspect-square overflow-hidden bg-stone-800 relative">
                    {/* Secret Vault Badge */}
                    <div className="absolute top-3.5 left-3.5 z-10 bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 text-stone-950 px-3 py-1 rounded-full font-black text-[10px] tracking-wider shadow-lg flex items-center gap-1.5 border border-amber-300">
                      <Crown size={12} className="text-stone-950" />
                      <span>VAULT EXCLUSIVE</span>
                    </div>

                    {/* Wishlist Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlist(product);
                      }}
                      className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-stone-900/90 backdrop-blur-sm border border-stone-700/60 shadow flex items-center justify-center text-stone-400 hover:text-red-500 hover:scale-110 transition-all outline-none cursor-pointer"
                      title="Save to Wishlist"
                    >
                      <Heart size={16} className={isWishlisted ? "fill-red-500 text-red-500" : "text-stone-400"} />
                    </button>

                    {/* Product Image */}
                    {effectiveThumb ? (
                      <img 
                        src={effectiveThumb} 
                        alt={product.name} 
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-stone-800 text-stone-600">
                        <Crown size={48} className="opacity-20" />
                      </div>
                    )}

                    {hasCustomPhotos && (
                      <div className="absolute bottom-3 left-3 bg-stone-950/85 backdrop-blur-md text-amber-300 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm border border-amber-500/30">
                        <Camera size={10} className="text-amber-400" />
                        <span>Bespoke Photo</span>
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-heading font-black text-lg text-stone-100 group-hover:text-amber-400 transition-colors leading-snug line-clamp-2 mb-2">
                        <HighlightText text={product.name} highlight={searchQuery} />
                      </h3>

                      {product.variants && product.variants.length > 0 && (
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400 mb-3">
                          <span>{product.variants.length} variant{product.variants.length !== 1 ? 's' : ''} available</span>
                          <span>•</span>
                          <span className="text-amber-400 font-bold">100% Cotton &amp; Blacksmith Grade</span>
                        </div>
                      )}
                    </div>

                    {/* Pricing with VIP discount breakdown */}
                    <div className="pt-4 border-t border-stone-800 flex items-center justify-between mt-auto">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-heading font-black text-amber-400">
                            ${discounted.toFixed(2)}
                          </span>
                          {discountPercent > 0 && (
                            <span className="text-xs font-bold text-stone-500 line-through font-mono">
                              ${original.toFixed(2)}
                            </span>
                          )}
                        </div>
                        {discountPercent > 0 && (
                          <span className="text-[10px] font-bold text-emerald-400 block font-mono">
                            Save ${saved.toFixed(2)} with VIP Perk
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(e, product)}
                        className={cn(
                          "px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-md",
                          isAdded
                            ? "bg-emerald-500 text-white"
                            : "bg-amber-500 hover:bg-amber-400 text-stone-950 hover:scale-105"
                        )}
                      >
                        {isAdded ? (
                          <>
                            <Check size={14} />
                            <span>Added!</span>
                          </>
                        ) : (
                          <>
                            <Plus size={14} />
                            <span>Add</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* 3. FOOTER CALLOUT BANNER */}
        <div className="mt-16 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 border border-stone-800 rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="max-w-xl text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-amber-400 tracking-wider mb-2">
              <ShoppingBag size={14} />
              <span>Full Store Access With Your VIP Discount</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-heading font-black text-white">
              Want to explore the public armory as well?
            </h3>
            <p className="text-xs sm:text-sm text-stone-300 mt-1 leading-relaxed">
              Your {discountPercent > 0 ? `${discountPercent}% VIP discount and perks` : 'exclusive status'} remain active across all standard apparel, dungeon tees, hoodies, and tabletop accessories during this session.
            </p>
          </div>

          {onNavigateToShop && (
            <button
              type="button"
              onClick={onNavigateToShop}
              className="px-6 py-3.5 bg-stone-100 hover:bg-white text-stone-950 font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg transition-all hover:scale-103 cursor-pointer shrink-0 flex items-center gap-2"
            >
              <span>Explore Public Armory</span>
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Product Detail Modal */}
      {selectedProductId && (
        <ProductModal 
          productId={selectedProductId}
          onClose={() => setSelectedProductId(null)}
          onAddToCart={onAddToCart}
          onAddMultipleToCart={onAddMultipleToCart}
          allProducts={allProducts}
        />
      )}
    </div>
  );
}
