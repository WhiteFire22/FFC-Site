import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { subscribeToItemVisibility } from '../lib/catalogVisibility';
import { 
  Sparkles, 
  ShoppingBag, 
  ShieldCheck, 
  Award, 
  Flame, 
  Copy, 
  Check, 
  Share2, 
  ArrowRight, 
  Swords, 
  Scroll, 
  Gem, 
  Hammer, 
  ExternalLink, 
  ChevronRight, 
  Star, 
  CheckCircle2, 
  Shield, 
  Zap, 
  Heart,
  Package,
  Layers,
  Search,
  Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { Product, CartItem, AffiliateProfile, AffiliateLandingTemplate } from '../types';

interface AffiliateLandingPageProps {
  affiliateCode: string;
  onAddToCart: (item: CartItem) => void;
  liveProducts: Product[];
  onNavigate: (view: string) => void;
  onOpenCodeModal?: () => void;
}

export default function AffiliateLandingPage({
  affiliateCode,
  onAddToCart,
  liveProducts,
  onNavigate,
  onOpenCodeModal
}: AffiliateLandingPageProps) {
  const [affiliate, setAffiliate] = useState<AffiliateProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addedItemIds, setAddedItemIds] = useState<Record<string | number, boolean>>({});
  const [copiedLink, setCopiedLink] = useState(false);
  const [searchAlternateCode, setSearchAlternateCode] = useState('');
  const [disabledProductIds, setDisabledProductIds] = useState<string[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToItemVisibility((disabledIds) => {
      setDisabledProductIds(disabledIds || []);
    });
    return () => unsubscribe();
  }, []);

  const cleanCode = (affiliateCode || '').trim().toUpperCase();

  useEffect(() => {
    async function loadAffiliateProfile() {
      if (!cleanCode) {
        setError('No affiliate code specified.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const q = query(collection(db, 'affiliates'), where('code', '==', cleanCode));
        const snap = await getDocs(q);

        if (snap.empty) {
          setError(`No affiliate found with code "${cleanCode}".`);
          setLoading(false);
          return;
        }

        const docSnap = snap.docs[0];
        const data = docSnap.data();

        if (data.status === 'suspended') {
          setError(`The promoter code "${cleanCode}" is suspended.`);
          setLoading(false);
          return;
        }

        const profile: AffiliateProfile = {
          id: docSnap.id,
          userId: data.userId || '',
          userName: data.userName || data.code,
          userEmail: data.userEmail || '',
          code: data.code,
          commissionRate: data.commissionRate || 0.1,
          status: data.status || 'active',
          createdAt: data.createdAt || '',
          customTrackingUrl: data.customTrackingUrl,
          targetLandingPath: data.targetLandingPath,
          landingPageTemplate: data.landingPageTemplate || 'hero-lore',
          landingHeadline: data.landingHeadline || `Welcome to ${data.userName || data.code}'s Guild Armory`,
          landingBio: data.landingBio || 'Masterwork apparel and tabletop relics handpicked for our guild company. Equip yourself with the finest gear of the realm.',
          landingMotto: data.landingMotto || 'Forged in flame, proven in legend.',
          featuredProductIds: data.featuredProductIds || []
        };

        setAffiliate(profile);

        // Store attribution in localStorage
        localStorage.setItem('fantasy_forge_affiliate_ref', cleanCode);

        // Record a visit log
        try {
          await addDoc(collection(db, 'affiliate_clicks'), {
            affiliateCode: cleanCode,
            referrerUrl: document.referrer || window.location.href,
            source: 'personalized_landing_page',
            createdAt: new Date().toISOString()
          });
        } catch (_) {}

      } catch (err: any) {
        console.error("Error loading affiliate landing page:", err);
        setError("Failed to load affiliate details. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    loadAffiliateProfile();
  }, [cleanCode]);

  // Resolve featured products (excluding turned-off/disabled products)
  const featuredProducts: Product[] = React.useMemo(() => {
    if (!affiliate || !liveProducts.length) return [];
    
    const activeProducts = liveProducts.filter(p => !disabledProductIds.includes(String(p.id)));

    if (affiliate.featuredProductIds && affiliate.featuredProductIds.length > 0) {
      const selected = affiliate.featuredProductIds
        .map(id => activeProducts.find(p => String(p.id) === String(id)))
        .filter((p): p is Product => Boolean(p));
      if (selected.length > 0) return selected;
    }

    // Fallback: first 4 active live products
    return activeProducts.slice(0, 4);
  }, [affiliate, liveProducts, disabledProductIds]);

  const handleAddItem = (product: Product) => {
    const defaultVariant = product.variants?.[0];
    const cartItem: CartItem = {
      id: product.id,
      name: product.name,
      price: defaultVariant?.price || product.price || 24.99,
      quantity: 1,
      thumbnail_url: product.thumbnail_url,
      selectedVariant: defaultVariant ? {
        id: defaultVariant.id,
        name: defaultVariant.name,
        size: defaultVariant.size,
        color: defaultVariant.color,
        price: defaultVariant.price,
        image_url: defaultVariant.image_url
      } : undefined
    };

    onAddToCart(cartItem);

    setAddedItemIds(prev => ({ ...prev, [product.id]: true }));
    setTimeout(() => {
      setAddedItemIds(prev => ({ ...prev, [product.id]: false }));
    }, 2200);
  };

  const handleCopyShareLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="w-12 h-12 rounded-full border-3 border-amber-500/20 border-t-amber-500 animate-spin mb-4" />
        <h3 className="text-lg font-heading font-black text-amber-200 tracking-wide">
          Unrolling Guild Codex...
        </h3>
        <p className="text-xs text-stone-400 mt-1">
          Loading {cleanCode}'s personal armory showcase
        </p>
      </div>
    );
  }

  if (error || !affiliate) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 text-center max-w-lg mx-auto">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mb-5 shadow-lg">
          <Shield size={32} />
        </div>
        <h2 className="text-2xl font-heading font-black text-stone-900 dark:text-stone-100 mb-2">
          Promoter Armory Not Found
        </h2>
        <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed mb-6">
          {error || `The guild or promoter code "${cleanCode}" could not be located in our archives.`}
        </p>

        {/* Alternate Code search */}
        <div className="w-full space-y-3 mb-6">
          <div className="flex gap-2">
            <input
              type="text"
              value={searchAlternateCode}
              onChange={(e) => setSearchAlternateCode(e.target.value.toUpperCase())}
              placeholder="Enter another code (e.g. DRAGONSLAYER)"
              className="flex-1 px-4 py-3 bg-stone-100 dark:bg-stone-900 border border-stone-300 dark:border-stone-800 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
            />
            <button
              onClick={() => {
                if (searchAlternateCode.trim()) {
                  window.location.href = `/join/${searchAlternateCode.trim().toUpperCase()}`;
                }
              }}
              className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs rounded-xl transition-all cursor-pointer"
            >
              Search
            </button>
          </div>
        </div>

        <button
          onClick={() => onNavigate('catalog')}
          className="px-6 py-3 bg-stone-800 hover:bg-stone-700 text-stone-100 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2"
        >
          <span>Browse Standard Armory Catalog</span>
          <ArrowRight size={14} />
        </button>
      </div>
    );
  }

  const template = affiliate.landingPageTemplate || 'hero-lore';

  return (
    <div className="w-full text-stone-100">
      {/* Persistent Affiliate Attribution Top Bar */}
      <div className="bg-gradient-to-r from-stone-950 via-[#1e1713] to-stone-950 border-b border-amber-900/30 py-2.5 px-4 sticky top-16 z-30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-stone-400">
              Browsing under promoter banner:
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-black font-mono text-[11px] tracking-wider uppercase">
              {affiliate.userName} ({affiliate.code})
            </span>
            <span className="hidden sm:inline text-stone-500">&bull;</span>
            <span className="hidden sm:inline text-amber-400/90 font-bold">
              ⚔️ 100 Bonus Embers & Guild Attributed
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyShareLink}
              className="px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 font-bold text-[11px]"
              title="Copy landing page link"
            >
              {copiedLink ? <Check size={12} className="text-emerald-400" /> : <Share2 size={12} />}
              <span>{copiedLink ? 'Link Copied!' : 'Share Page'}</span>
            </button>

            {onOpenCodeModal && (
              <button
                onClick={onOpenCodeModal}
                className="px-2.5 py-1 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors cursor-pointer text-[11px] font-bold"
              >
                Change Code
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RENDER TEMPLATE */}
      {template === 'hero-lore' && (
        <HeroLoreTemplate 
          affiliate={affiliate} 
          featuredProducts={featuredProducts} 
          onAddItem={handleAddItem}
          addedItemIds={addedItemIds}
          onNavigate={onNavigate}
        />
      )}

      {template === 'loot-showcase' && (
        <LootShowcaseTemplate 
          affiliate={affiliate} 
          featuredProducts={featuredProducts} 
          onAddItem={handleAddItem}
          addedItemIds={addedItemIds}
          onNavigate={onNavigate}
        />
      )}

      {template === 'guild-recruit' && (
        <GuildRecruitTemplate 
          affiliate={affiliate} 
          featuredProducts={featuredProducts} 
          onAddItem={handleAddItem}
          addedItemIds={addedItemIds}
          onNavigate={onNavigate}
        />
      )}

      {template === 'armory-gear' && (
        <ArmoryGearTemplate 
          affiliate={affiliate} 
          featuredProducts={featuredProducts} 
          onAddItem={handleAddItem}
          addedItemIds={addedItemIds}
          onNavigate={onNavigate}
        />
      )}

      {/* Universal Footer Banner: Full Catalog Exploration */}
      <div className="bg-[#12100e] border-t border-amber-900/30 py-16 px-4 text-center">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <Swords size={24} />
          </div>
          <h3 className="text-2xl sm:text-3xl font-heading font-black text-amber-100">
            Seeking More Masterwork Relics?
          </h3>
          <p className="text-xs sm:text-sm text-stone-400 max-w-xl mx-auto leading-relaxed">
            Your referral attribution to <strong className="text-amber-400">{affiliate.userName}</strong> remains active across the entire Fantasy Forge catalog. Explore our full armory of hoodies, tees, totes, and drinking vessels.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => onNavigate('catalog')}
              className="px-8 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-amber-500/20 transition-all cursor-pointer flex items-center gap-2"
            >
              <span>Explore Entire Armory</span>
              <ArrowRight size={15} />
            </button>
            <button
              onClick={() => onNavigate('home')}
              className="px-6 py-3.5 bg-stone-900 hover:bg-stone-800 text-stone-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* TEMPLATE 1: HERO LORE (Obsidian, Runic, Illuminated Scroll)             */
/* ========================================================================= */
function HeroLoreTemplate({
  affiliate,
  featuredProducts,
  onAddItem,
  addedItemIds,
  onNavigate
}: {
  affiliate: AffiliateProfile;
  featuredProducts: Product[];
  onAddItem: (p: Product) => void;
  addedItemIds: Record<string | number, boolean>;
  onNavigate: (v: string) => void;
}) {
  return (
    <div className="min-h-screen bg-[#110f0d] text-stone-100">
      {/* Hero Banner Section */}
      <div className="relative pt-20 pb-20 px-4 overflow-hidden border-b border-amber-900/30">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(245,158,11,0.12),transparent_70%)] pointer-events-none" />
        
        <div className="max-w-5xl mx-auto text-center relative z-10 space-y-6">
          {/* Creator Heraldic Badge */}
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-stone-900/90 border border-amber-500/40 text-amber-400 text-xs font-black uppercase tracking-widest shadow-lg shadow-amber-500/10">
            <Scroll size={14} className="text-amber-500" />
            <span>Champion's Chronicle &bull; {affiliate.code}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-heading font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-100 to-amber-300 max-w-4xl mx-auto leading-tight">
            {affiliate.landingHeadline}
          </h1>

          {/* Adventurer Creed / Motto */}
          {affiliate.landingMotto && (
            <div className="inline-block px-5 py-2 rounded-2xl bg-amber-950/40 border border-amber-500/30 text-amber-300/90 font-serif italic text-sm sm:text-base">
              &ldquo;{affiliate.landingMotto}&rdquo;
            </div>
          )}

          {/* Lore / Story Parchment Card */}
          <div className="max-w-2xl mx-auto bg-stone-900/80 border border-amber-900/40 rounded-3xl p-6 sm:p-8 text-left shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-amber-500" />
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black font-heading text-lg">
                ⚔️
              </div>
              <div>
                <h3 className="font-heading font-black text-amber-100 text-sm sm:text-base">
                  Oath of {affiliate.userName}
                </h3>
                <span className="text-[10px] text-stone-400 uppercase tracking-wider block">
                  Guild Representative & Promoter
                </span>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-sans">
              {affiliate.landingBio}
            </p>
          </div>

          {/* Initiation Perks Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto pt-4 text-left">
            <div className="p-3.5 rounded-2xl bg-stone-900/60 border border-stone-800 flex items-center gap-3">
              <Flame size={20} className="text-amber-500 shrink-0" />
              <div>
                <span className="text-xs font-black text-amber-200 block">100 Free Embers</span>
                <span className="text-[10px] text-stone-400 block">Credited upon guild account signup</span>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-900/60 border border-stone-800 flex items-center gap-3">
              <ShieldCheck size={20} className="text-amber-500 shrink-0" />
              <div>
                <span className="text-xs font-black text-amber-200 block">Masterwork Tested</span>
                <span className="text-[10px] text-stone-400 block">Vetted for tabletop durability</span>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-900/60 border border-stone-800 flex items-center gap-3">
              <Sparkles size={20} className="text-amber-500 shrink-0" />
              <div>
                <span className="text-xs font-black text-amber-200 block">Creator Supported</span>
                <span className="text-[10px] text-stone-400 block">Direct guild commission attribution</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Featured Quest Pack Section */}
      <div className="py-20 px-4 max-w-6xl mx-auto text-left">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-black uppercase tracking-wider mb-2">
              <Sparkles size={12} />
              <span>Personal Quest Pack</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black text-amber-100">
              {affiliate.userName}'s Curated Loadout
            </h2>
            <p className="text-xs text-stone-400 mt-1">
              Handpicked artifacts favored for dungeon expeditions and tavern rest.
            </p>
          </div>

          <button
            onClick={() => onNavigate('catalog')}
            className="text-amber-400 hover:text-amber-300 text-xs font-black flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>View Full Armory</span>
            <ChevronRight size={14} />
          </button>
        </div>

        {/* Quest Pack Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts.map((product) => {
            const isAdded = Boolean(addedItemIds[product.id]);
            const price = Number(product.price || product.retail_price || 24.99).toFixed(2);

            return (
              <div 
                key={product.id}
                className="bg-stone-900/80 border border-amber-900/40 hover:border-amber-500/60 rounded-3xl p-4 transition-all duration-300 flex flex-col justify-between group shadow-xl hover:-translate-y-1"
              >
                <div>
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-stone-950 mb-3">
                    <img 
                      src={product.thumbnail_url} 
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-stone-900/80 backdrop-blur-xs text-amber-400 text-[9px] font-black uppercase border border-amber-500/30">
                      Quest Pick
                    </div>
                  </div>

                  <h3 className="text-sm font-heading font-black text-amber-100 line-clamp-1 group-hover:text-amber-400 transition-colors mb-1">
                    {product.name}
                  </h3>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-mono font-black text-amber-400">
                      ${price}
                    </span>
                    <span className="text-[10px] text-stone-400 uppercase font-bold">
                      Masterwork Grade
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onAddItem(product)}
                  className={cn(
                    "w-full py-2.5 px-3 rounded-xl font-black text-xs transition-all cursor-pointer flex items-center justify-center gap-2",
                    isAdded
                      ? "bg-emerald-500 text-stone-950 shadow-md"
                      : "bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-md shadow-amber-500/10 active:scale-95"
                  )}
                >
                  {isAdded ? (
                    <>
                      <Check size={14} />
                      <span>Added to Satchel!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={14} />
                      <span>Equip / Add to Satchel</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* TEMPLATE 2: LOOT SHOWCASE (Vault, Gold Accents, High-Conversion)          */
/* ========================================================================= */
function LootShowcaseTemplate({
  affiliate,
  featuredProducts,
  onAddItem,
  addedItemIds,
  onNavigate
}: {
  affiliate: AffiliateProfile;
  featuredProducts: Product[];
  onAddItem: (p: Product) => void;
  addedItemIds: Record<string | number, boolean>;
  onNavigate: (v: string) => void;
}) {
  return (
    <div className="min-h-screen bg-[#0e0c0b] text-stone-100">
      {/* High-conversion banner */}
      <div className="relative pt-16 pb-16 px-4 bg-gradient-to-b from-amber-950/30 via-stone-950 to-[#0e0c0b] border-b border-yellow-500/20 text-center">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 text-xs font-black uppercase tracking-widest">
            <Gem size={14} />
            <span>Vault of Certified Loot &bull; Code: {affiliate.code}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-heading font-black text-stone-100 tracking-tight">
            {affiliate.landingHeadline}
          </h1>

          <p className="text-xs sm:text-sm text-stone-300 max-w-xl mx-auto leading-relaxed">
            {affiliate.landingBio}
          </p>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 text-xs font-mono font-bold">
            <span>⚡ Automated referral perks applied at checkout</span>
          </div>
        </div>
      </div>

      {/* Vault Grid */}
      <div className="py-16 px-4 max-w-6xl mx-auto text-left">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-heading font-black text-yellow-100 flex items-center gap-2">
              <Award className="text-yellow-500" size={22} />
              <span>{affiliate.userName}&apos;s Top Tier Picks</span>
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Limited handcrafted batches from the Fantasy Forge blacksmith anvil.
            </p>
          </div>

          <button
            onClick={() => onNavigate('catalog')}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-yellow-400 rounded-xl text-xs font-black transition-all cursor-pointer border border-yellow-500/30 flex items-center gap-1.5"
          >
            <span>Explore All Loot</span>
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredProducts.map((product) => {
            const isAdded = Boolean(addedItemIds[product.id]);
            const price = Number(product.price || product.retail_price || 24.99).toFixed(2);

            return (
              <div
                key={product.id}
                className="bg-stone-900 border border-yellow-900/30 hover:border-yellow-500/50 rounded-3xl p-5 transition-all flex flex-col justify-between group shadow-xl relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-yellow-500/5 rounded-full blur-2xl pointer-events-none" />

                <div>
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-stone-950 mb-4">
                    <img 
                      src={product.thumbnail_url} 
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-stone-900/90 text-yellow-400 font-mono text-[11px] font-black border border-yellow-500/30">
                      ${price}
                    </span>
                  </div>

                  <h3 className="text-base font-heading font-black text-stone-100 group-hover:text-yellow-400 transition-colors mb-1">
                    {product.name}
                  </h3>
                  <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed mb-4">
                    Hand-printed in USA using eco-friendly water-based discharge inks. Soft, durable, ready for the quest.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onAddItem(product)}
                  className={cn(
                    "w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2",
                    isAdded
                      ? "bg-emerald-500 text-stone-950"
                      : "bg-yellow-500 hover:bg-yellow-400 text-stone-950 shadow-lg shadow-yellow-500/20 active:scale-95"
                  )}
                >
                  {isAdded ? (
                    <>
                      <Check size={14} />
                      <span>Added to Satchel!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={14} />
                      <span>Instant Add to Satchel</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* TEMPLATE 3: GUILD RECRUIT (Medieval Banners, Company Call to Arms)        */
/* ========================================================================= */
function GuildRecruitTemplate({
  affiliate,
  featuredProducts,
  onAddItem,
  addedItemIds,
  onNavigate
}: {
  affiliate: AffiliateProfile;
  featuredProducts: Product[];
  onAddItem: (p: Product) => void;
  addedItemIds: Record<string | number, boolean>;
  onNavigate: (v: string) => void;
}) {
  return (
    <div className="min-h-screen bg-[#0e120f] text-stone-100">
      {/* Guild Recruitment Header */}
      <div className="relative pt-20 pb-20 px-4 bg-gradient-to-b from-emerald-950/40 via-stone-950 to-[#0e120f] border-b border-emerald-900/40 text-center">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-xs font-black uppercase tracking-widest">
            <Swords size={14} />
            <span>Official Guild Recruitment &bull; Company {affiliate.code}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-heading font-black text-stone-100 tracking-tight leading-tight">
            {affiliate.landingHeadline}
          </h1>

          {affiliate.landingMotto && (
            <div className="inline-block px-5 py-2 rounded-2xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 font-serif italic text-sm">
              &ldquo;{affiliate.landingMotto}&rdquo;
            </div>
          )}

          <div className="max-w-xl mx-auto bg-stone-900/90 border border-emerald-900/40 rounded-3xl p-6 text-left space-y-3">
            <span className="text-[10px] uppercase font-black tracking-widest text-emerald-400 block">
              Recruitment Manifesto
            </span>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-sans">
              {affiliate.landingBio}
            </p>
          </div>

          {/* Rank Progression Explainer */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto text-left pt-2">
            <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-emerald-900/40">
              <span className="text-[10px] uppercase font-black text-emerald-500 block">Rank 1: Recruit</span>
              <span className="text-xs font-bold text-stone-200">100 Free Embers on Join</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-emerald-900/40">
              <span className="text-[10px] uppercase font-black text-emerald-500 block">Rank 2: Vanguard</span>
              <span className="text-xs font-bold text-stone-200">Exclusive Guild Artifacts</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-emerald-900/40">
              <span className="text-[10px] uppercase font-black text-emerald-500 block">Rank 3: Oathkeeper</span>
              <span className="text-xs font-bold text-stone-200">Perpetual Promoter Perks</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recommended Recruit Loadout */}
      <div className="py-20 px-4 max-w-6xl mx-auto text-left">
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-black uppercase tracking-wider mb-2">
            <ShieldCheck size={12} />
            <span>Company Standard Issue</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-heading font-black text-emerald-100">
            Recommended Guild Loadout
          </h2>
          <p className="text-xs text-stone-400 mt-1">
            Standard gear issued to company champions under {affiliate.userName}&apos;s flag.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts.map((product) => {
            const isAdded = Boolean(addedItemIds[product.id]);
            const price = Number(product.price || product.retail_price || 24.99).toFixed(2);

            return (
              <div
                key={product.id}
                className="bg-stone-900/90 border border-emerald-900/40 hover:border-emerald-500/60 rounded-3xl p-4 transition-all flex flex-col justify-between group shadow-xl"
              >
                <div>
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-stone-950 mb-3">
                    <img 
                      src={product.thumbnail_url} 
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 text-[9px] font-black uppercase border border-emerald-500/40">
                      Standard Issue
                    </div>
                  </div>

                  <h3 className="text-sm font-heading font-black text-stone-100 line-clamp-1 mb-1">
                    {product.name}
                  </h3>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-mono font-black text-emerald-400">
                      ${price}
                    </span>
                    <span className="text-[10px] text-stone-400 uppercase font-bold">
                      Guild Approved
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onAddItem(product)}
                  className={cn(
                    "w-full py-2.5 px-3 rounded-xl font-black text-xs transition-all cursor-pointer flex items-center justify-center gap-2",
                    isAdded
                      ? "bg-emerald-400 text-stone-950"
                      : "bg-emerald-500 hover:bg-emerald-400 text-stone-950 shadow-md shadow-emerald-500/20 active:scale-95"
                  )}
                >
                  {isAdded ? (
                    <>
                      <Check size={14} />
                      <span>Added to Satchel!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={14} />
                      <span>Equip Loadout</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ========================================================================= */
/* TEMPLATE 4: ARMORY GEAR (Tactical Blacksmith Specs & Field Notes)         */
/* ========================================================================= */
function ArmoryGearTemplate({
  affiliate,
  featuredProducts,
  onAddItem,
  addedItemIds,
  onNavigate
}: {
  affiliate: AffiliateProfile;
  featuredProducts: Product[];
  onAddItem: (p: Product) => void;
  addedItemIds: Record<string | number, boolean>;
  onNavigate: (v: string) => void;
}) {
  return (
    <div className="min-h-screen bg-[#0e1014] text-stone-100 font-sans">
      {/* Tactical Forge Header */}
      <div className="relative pt-20 pb-20 px-4 bg-gradient-to-b from-blue-950/30 via-stone-950 to-[#0e1014] border-b border-blue-900/30 text-center">
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-400 text-xs font-black uppercase font-mono tracking-widest">
            <Hammer size={14} />
            <span>Blacksmith Specs &bull; Field Inspector: {affiliate.code}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-heading font-black text-stone-100 tracking-tight">
            {affiliate.landingHeadline}
          </h1>

          <p className="text-xs sm:text-sm text-stone-300 max-w-xl mx-auto leading-relaxed">
            {affiliate.landingBio}
          </p>

          {/* Technical Spec Summary Pills */}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <span className="px-3 py-1 rounded-lg bg-stone-900 border border-blue-900/40 text-blue-300 font-mono text-xs font-bold">
              Grade: S-Tier Masterwork
            </span>
            <span className="px-3 py-1 rounded-lg bg-stone-900 border border-blue-900/40 text-blue-300 font-mono text-xs font-bold">
              Fabric: 100% Combed Ringspun Cotton
            </span>
            <span className="px-3 py-1 rounded-lg bg-stone-900 border border-blue-900/40 text-blue-300 font-mono text-xs font-bold">
              Inks: Water-Based Discharge
            </span>
          </div>
        </div>
      </div>

      {/* Technical Armor Specs Grid */}
      <div className="py-20 px-4 max-w-6xl mx-auto text-left">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h2 className="text-2xl font-heading font-black text-blue-100 flex items-center gap-2">
              <Hammer className="text-blue-500" size={22} />
              <span>Technical Gear Specification</span>
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Inspector field ratings and fabric density metrics.
            </p>
          </div>

          <button
            onClick={() => onNavigate('catalog')}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-blue-400 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer border border-blue-500/30"
          >
            All Specs &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {featuredProducts.map((product) => {
            const isAdded = Boolean(addedItemIds[product.id]);
            const price = Number(product.price || product.retail_price || 24.99).toFixed(2);

            return (
              <div
                key={product.id}
                className="bg-stone-900/90 border border-blue-900/40 rounded-3xl p-6 transition-all hover:border-blue-500/60 flex flex-col sm:flex-row gap-5 shadow-xl"
              >
                <div className="w-full sm:w-40 aspect-square rounded-2xl overflow-hidden bg-stone-950 shrink-0">
                  <img 
                    src={product.thumbnail_url} 
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono font-bold uppercase text-blue-400">
                        Spec ID: #{product.id}
                      </span>
                      <span className="text-sm font-mono font-black text-stone-100">
                        ${price}
                      </span>
                    </div>

                    <h3 className="text-base font-heading font-black text-stone-100 mb-2">
                      {product.name}
                    </h3>

                    {/* Spec metrics */}
                    <div className="space-y-1 text-[11px] font-mono text-stone-400 mb-4 bg-stone-950/60 p-2.5 rounded-xl border border-stone-800">
                      <div className="flex justify-between">
                        <span>Durability Index:</span>
                        <span className="text-emerald-400 font-bold">100 / 100</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Colorfast Wash:</span>
                        <span className="text-blue-300 font-bold">Cold &bull; Low Heat</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Inspector Verdict:</span>
                        <span className="text-amber-400 font-bold">Approved for Battle</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddItem(product)}
                    className={cn(
                      "w-full py-2.5 px-4 rounded-xl font-black text-xs font-mono uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2",
                      isAdded
                        ? "bg-emerald-400 text-stone-950"
                        : "bg-blue-500 hover:bg-blue-400 text-stone-950 shadow-md shadow-blue-500/20 active:scale-95"
                    )}
                  >
                    {isAdded ? (
                      <>
                        <Check size={14} />
                        <span>Equipped in Satchel!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag size={14} />
                        <span>Issue Spec to Satchel</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
