import React, { useState, Suspense, lazy } from 'react';
import { motion } from 'motion/react';
import { Gift, Sparkles, Check, ShoppingBag, ArrowRight, Shield, Flame, Users, Heart, SlidersHorizontal } from 'lucide-react';
import { Product, ProductVariant } from '../types';
import { cn } from '../lib/utils';
import { getHighResImageUrl, getColorHex } from '../utils/variantUtils';
import { getLocalDisabledProductIds, getLocalHiddenProductIds, subscribeToItemVisibility } from '../lib/catalogVisibility';

const PartyAdventureKitBuilder = lazy(() => import('./PartyAdventureKitBuilder'));

interface GiftGuideBundlerProps {
  products: Product[];
  onAddToCart: (product: Product, variant?: ProductVariant) => void;
  onAddMultipleToCart?: (items: { product: Product; variant?: ProductVariant; quantity?: number }[]) => void;
  onSelectProduct?: (productId: number) => void;
  onOpenCart?: () => void;
  onNavigate?: (view: string) => void;
}

interface BundlePreset {
  id: string;
  title: string;
  badge: string;
  tagline: string;
  discountPercentage: number;
  icon: string;
  description: string;
  defaultItems: {
    roleTitle: string;
    productKeywords: string[];
    defaultSize: string;
    suggestedColor: string;
  }[];
}

const BUNDLE_PRESETS: BundlePreset[] = [
  {
    id: 'dm-party-set',
    title: 'The Dungeon Master & Party Guild Pack',
    badge: 'Most Popular Tabletop Gift',
    tagline: 'Equip your Game Master and frontline adventurers for the campaign.',
    discountPercentage: 15,
    icon: '🎲',
    description: 'Perfect for campaign kickoffs, anniversary gifts, and weekly game sessions. Includes custom apparel for the DM and up to 3 party members.',
    defaultItems: [
      { roleTitle: 'Dungeon Master (Guildmaster)', productKeywords: ['dungeon master', 'hoodie', 'dragon', 'alchemist'], defaultSize: 'L', suggestedColor: 'Black' },
      { roleTitle: 'Arcane Spellcaster', productKeywords: ['sorcerer', 'spell', 'wizard', 'magic', 'tee'], defaultSize: 'M', suggestedColor: 'Navy' },
      { roleTitle: 'Frontline Warrior', productKeywords: ['adventure', 'cotton', 'heavy', 'tee'], defaultSize: 'XL', suggestedColor: 'Dark Heather' },
      { roleTitle: 'Loot Carrier (Bag of Holding)', productKeywords: ['bag', 'tote', 'holding'], defaultSize: 'One Size', suggestedColor: 'Natural' }
    ]
  },
  {
    id: 'family-adventurers',
    title: 'Matching Family Adventurer Guild',
    badge: 'Family & Halfling Favorite',
    tagline: 'Coordinated fantasy outfits for parents, kids, and newborn apprentices.',
    discountPercentage: 15,
    icon: '🛡️',
    description: 'Bring the whole party into the realm with matching adult, youth, and toddler/baby adventurer apparel crafted from ultra-soft combed cotton.',
    defaultItems: [
      { roleTitle: 'Parent / Senior Guildmaster', productKeywords: ['tee', 'cotton', 'adventure'], defaultSize: 'L', suggestedColor: 'Heather Grey' },
      { roleTitle: 'Parent / Battle Tactician', productKeywords: ['hoodie', 'sweatshirt', 'tee'], defaultSize: 'M', suggestedColor: 'Burgundy' },
      { roleTitle: 'Youth Apprentice (Ages 6-12)', productKeywords: ['youth', 'adventure', 'tee'], defaultSize: 'Y-M', suggestedColor: 'True Royal' },
      { roleTitle: 'Newborn Halfling / Squire', productKeywords: ['bodysuit', 'baby', 'toddler', 'guild'], defaultSize: '3-6M', suggestedColor: 'White' }
    ]
  },
  {
    id: 'cozy-tavern-night',
    title: 'Tavern Fireplace & Game Night Set',
    badge: 'Cozy Tabletop Essentials',
    tagline: 'Heavy warmth fleece, hot potion mug, and breathable gaming tee.',
    discountPercentage: 12,
    icon: '☕',
    description: 'The ultimate care package for long gaming sessions into the winter nights. Features a premium fleece hoodie, dishwasher-safe ceramic tavern mug, and soft tee.',
    defaultItems: [
      { roleTitle: 'Warm Heavy Hoodie', productKeywords: ['hoodie', 'sweatshirt', 'fleece'], defaultSize: 'L', suggestedColor: 'Charcoal' },
      { roleTitle: 'Breathable Game Night Tee', productKeywords: ['tee', 'cotton', 'alchemist'], defaultSize: 'L', suggestedColor: 'Forest Green' },
      { roleTitle: 'Tavern Ceramic Mug', productKeywords: ['mug', 'tavern', 'loot'], defaultSize: '11oz', suggestedColor: 'White' }
    ]
  }
];

export default function GiftGuideBundler({ 
  products, 
  onAddToCart, 
  onAddMultipleToCart, 
  onSelectProduct,
  onOpenCart,
  onNavigate 
}: GiftGuideBundlerProps) {
  const [bundlerMode, setBundlerMode] = useState<'presets' | 'custom'>('presets');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(BUNDLE_PRESETS[0].id);
  const [bundleSelections, setBundleSelections] = useState<Record<string, { productId: number | string; size: string; color: string }>>({});
  const [addedSuccess, setAddedSuccess] = useState(false);

  const [disabledProductIds, setDisabledProductIds] = useState<string[]>(getLocalDisabledProductIds);
  const [hiddenProductIds, setHiddenProductIds] = useState<string[]>(getLocalHiddenProductIds);

  React.useEffect(() => {
    const unsub = subscribeToItemVisibility((disabled, hidden) => {
      setDisabledProductIds(disabled || []);
      setHiddenProductIds(hidden || []);
    });
    return () => unsub();
  }, []);

  const visibleProducts = React.useMemo(() => {
    return (products || []).filter(p => {
      const pIdStr = String(p.id).trim();
      return !disabledProductIds.includes(pIdStr) && !hiddenProductIds.includes(pIdStr);
    });
  }, [products, disabledProductIds, hiddenProductIds]);

  const activePreset = BUNDLE_PRESETS.find(p => p.id === selectedPresetId) || BUNDLE_PRESETS[0];

  // Helper to find best matching product for a keyword list (strictly from visible non-hidden items)
  const findProductForRole = (keywords: string[]): Product => {
    const pool = visibleProducts.length > 0 ? visibleProducts : products;
    if (!pool || pool.length === 0) {
      return { id: 1, name: 'Guildmaster Graphic Tee', thumbnail_url: '' };
    }
    for (const kw of keywords) {
      const match = pool.find(p => p.name.toLowerCase().includes(kw.toLowerCase()));
      if (match) return match;
    }
    return pool[0];
  };

  // Calculate pricing
  const configuredItems = activePreset.defaultItems.map((item, idx) => {
    const matchedProd = findProductForRole(item.productKeywords);
    const customConfig = bundleSelections[`${activePreset.id}-${idx}`];
    const targetProd = customConfig ? (visibleProducts.find(p => p.id === customConfig.productId) || matchedProd) : matchedProd;
    
    // Determine price
    const priceNum = targetProd.variants && targetProd.variants.length > 0
      ? Number(targetProd.variants[0].price || 24.99)
      : Number((targetProd as any).price || (targetProd as any).startingPrice || 24.99);

    const sizes = targetProd.variants ? Array.from(new Set(targetProd.variants.map(v => v.size).filter(Boolean))) : ['S', 'M', 'L', 'XL', '2XL'];
    const colors = targetProd.variants ? Array.from(new Set(targetProd.variants.map(v => v.color).filter(Boolean))) : ['Black', 'Navy', 'Dark Heather'];

    const chosenSize = customConfig?.size || (sizes.includes(item.defaultSize) ? item.defaultSize : sizes[0] || 'L');
    const chosenColor = customConfig?.color || (colors.includes(item.suggestedColor) ? item.suggestedColor : colors[0] || 'Black');

    return {
      roleTitle: item.roleTitle,
      product: targetProd,
      price: priceNum,
      chosenSize,
      chosenColor,
      availableSizes: sizes,
      availableColors: colors
    };
  });

  const subtotal = configuredItems.reduce((sum, item) => sum + item.price, 0);
  const discountAmount = (subtotal * activePreset.discountPercentage) / 100;
  const bundleTotal = subtotal - discountAmount;

  const handleUpdateItemConfig = (idx: number, updates: Partial<{ productId: number | string; size: string; color: string }>) => {
    const key = `${activePreset.id}-${idx}`;
    const current = bundleSelections[key] || {
      productId: configuredItems[idx].product.id,
      size: configuredItems[idx].chosenSize,
      color: configuredItems[idx].chosenColor
    };
    setBundleSelections(prev => ({
      ...prev,
      [key]: { ...current, ...updates }
    }));
  };

  const handleAddAllToCart = () => {
    if (onAddMultipleToCart) {
      const itemsToAdd = configuredItems.map(item => {
        const variant = item.product.variants?.find(v => 
          (!item.chosenSize || v.size === item.chosenSize) && 
          (!item.chosenColor || v.color === item.chosenColor)
        ) || item.product.variants?.[0];

        return {
          product: item.product,
          variant: variant,
          quantity: 1
        };
      });

      onAddMultipleToCart(itemsToAdd);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 3000);
    } else {
      configuredItems.forEach(item => {
        const variant = item.product.variants?.find(v => 
          (!item.chosenSize || v.size === item.chosenSize) && 
          (!item.chosenColor || v.color === item.chosenColor)
        );
        onAddToCart(item.product, variant);
      });
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 3000);
    }
  };

  return (
    <section id="gift-guide-bundler" className="py-12 bg-linear-to-b from-stone-900 via-stone-950 to-stone-900 text-stone-100 rounded-3xl p-6 sm:p-10 shadow-2xl border border-amber-500/20 my-10">
      {/* Header */}
      <div className="max-w-4xl mx-auto text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-widest mb-4">
          <Gift size={14} className="animate-bounce" />
          <span>Tabletop Gift Guide & Party Bundles</span>
        </div>
        <h2 className="font-heading font-black text-3xl sm:text-4xl text-white tracking-tight mb-3">
          Build Your Party Adventurer Set
        </h2>
        <p className="text-stone-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          Curated gift packs for your game master, campaign party, or family guild. Bundle 3+ items to unlock instant <span className="text-amber-400 font-bold">15% bundle discounts</span> and free domestic delivery.
        </p>

        {/* Mode Selector Toggle */}
        <div className="inline-flex p-1.5 rounded-2xl bg-stone-950 border border-stone-800 shadow-inner mt-6">
          <button
            type="button"
            onClick={() => setBundlerMode('presets')}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
              bundlerMode === 'presets'
                ? "bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20"
                : "text-stone-400 hover:text-stone-200"
            )}
          >
            <span>🎲</span>
            <span>Curated Party Presets</span>
          </button>
          <button
            type="button"
            onClick={() => setBundlerMode('custom')}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2",
              bundlerMode === 'custom'
                ? "bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20"
                : "text-stone-400 hover:text-stone-200"
            )}
          >
            <SlidersHorizontal size={13} />
            <span>Mix & Match Party Kit Builder</span>
            <span className="text-[9px] bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded font-mono">NEW</span>
          </button>
        </div>
      </div>

      {bundlerMode === 'custom' ? (
        <div className="bg-stone-950/80 rounded-3xl p-2 sm:p-6 border border-stone-800">
          <Suspense
            fallback={
              <div className="py-16 text-center text-stone-400 flex flex-col items-center justify-center">
                <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                <p className="text-sm font-medium">Equipping Party Kit Builder...</p>
              </div>
            }
          >
            <PartyAdventureKitBuilder
              products={visibleProducts}
              onAddToCart={onAddToCart}
              onAddMultipleToCart={onAddMultipleToCart}
              onSelectProduct={onSelectProduct}
              onOpenCart={onOpenCart}
            />
          </Suspense>
        </div>
      ) : (
        <>
          {/* Preset Tabs */}
      <div className="flex flex-wrap justify-center gap-3 mb-10">
        {BUNDLE_PRESETS.map(preset => {
          const isSelected = preset.id === selectedPresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedPresetId(preset.id)}
              className={cn(
                "flex items-center gap-3 px-5 py-3 rounded-2xl text-left border-2 transition-all cursor-pointer",
                isSelected
                  ? "bg-amber-500/15 border-amber-500 text-white shadow-lg shadow-amber-500/10 scale-[1.02]"
                  : "bg-stone-800/60 border-stone-700/60 text-stone-300 hover:border-stone-500 hover:bg-stone-800"
              )}
            >
              <span className="text-2xl">{preset.icon}</span>
              <div>
                <div className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
                  <span>{preset.title}</span>
                  <span className="text-[10px] font-black uppercase bg-amber-500 text-stone-950 px-1.5 py-0.5 rounded">
                    Save {preset.discountPercentage}%
                  </span>
                </div>
                <div className="text-[10px] text-stone-400 font-medium truncate max-w-[200px]">
                  {preset.tagline}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Bundle Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start max-w-6xl mx-auto">
        {/* Left Column: Item configurator cards (2 cols wide) */}
        <div className="lg:col-span-2 space-y-4 rounded-3xl bg-stone-900/40 border border-stone-800/80 p-4 sm:p-5 backdrop-blur-xs shadow-xl">
          <div className="flex items-center justify-between px-2 text-xs font-bold text-stone-400 uppercase tracking-wider">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Configuring {configuredItems.length} Party Artifacts
            </span>
            <span className="text-amber-400 font-black">100% Pre-Shrunk Ringspun Cotton</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {configuredItems.map((item, idx) => {
              const hexColor = getColorHex(item.chosenColor);

              return (
                <div 
                  key={idx}
                  className="bg-stone-900/90 border border-stone-700/70 rounded-2xl p-4 flex flex-col justify-between hover:border-amber-400/60 hover:shadow-lg hover:shadow-amber-500/10 transition-all group relative overflow-hidden"
                >
                  <div className="flex gap-3 items-start mb-3">
                    <div 
                      onClick={() => onSelectProduct && onSelectProduct(Number(item.product.id))}
                      className="w-16 h-16 rounded-xl bg-stone-900 border border-stone-700/60 overflow-hidden shrink-0 cursor-pointer relative group-hover:border-amber-400/50 transition-colors"
                    >
                      <img 
                        src={getHighResImageUrl(item.product.thumbnail_url) || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=300'} 
                        alt={item.product.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                        <Users size={11} />
                        <span>{item.roleTitle}</span>
                      </div>
                      <h4 
                        onClick={() => onSelectProduct && onSelectProduct(Number(item.product.id))}
                        className="font-bold text-xs text-white leading-snug truncate hover:text-amber-300 cursor-pointer transition-colors mt-0.5"
                        title={item.product.name}
                      >
                        {item.product.name}
                      </h4>
                      <div className="text-xs font-black text-stone-300 mt-1">
                        ${item.price.toFixed(2)} USD
                      </div>
                    </div>
                  </div>

                  {/* Size & Color Selectors */}
                  <div className="pt-3 border-t border-stone-700/60 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-stone-400 mb-1">
                        Size
                      </label>
                      <select
                        value={item.chosenSize}
                        onChange={(e) => handleUpdateItemConfig(idx, { size: e.target.value })}
                        className="w-full bg-stone-900 border border-stone-700 rounded-lg px-2 py-1.5 text-xs text-stone-100 font-bold focus:border-amber-400 focus:outline-none"
                      >
                        {item.availableSizes.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-stone-400 mb-1">
                        Color
                      </label>
                      <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-700 rounded-lg px-2 py-1">
                        <span 
                          className="w-3.5 h-3.5 rounded-full border border-stone-600 shrink-0" 
                          style={{ backgroundColor: hexColor }} 
                        />
                        <select
                          value={item.chosenColor}
                          onChange={(e) => handleUpdateItemConfig(idx, { color: e.target.value })}
                          className="w-full bg-transparent text-xs text-stone-100 font-bold focus:outline-none truncate"
                        >
                          {item.availableColors.map(c => (
                            <option key={c} value={c} className="bg-stone-900 text-stone-100">{c}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Bundle Pricing Summary & One-Click CTA */}
        <div className="bg-stone-800/95 border-2 border-amber-500/40 rounded-3xl p-6 shadow-xl sticky top-24">
          <div className="flex items-center justify-between pb-4 border-b border-stone-700 mb-5">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                Custom Party Bundle
              </span>
              <h3 className="font-heading font-black text-xl text-white">
                {activePreset.title}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black text-lg">
              {activePreset.icon}
            </div>
          </div>

          <p className="text-xs text-stone-300 leading-relaxed mb-6">
            {activePreset.description}
          </p>

          {/* Pricing Breakdown */}
          <div className="space-y-2.5 text-xs pb-5 border-b border-stone-700 mb-6 font-medium">
            <div className="flex justify-between text-stone-400">
              <span>Standard Retail ({configuredItems.length} items)</span>
              <span className="line-through">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-amber-400 font-bold">
              <span>Party Guild Savings ({activePreset.discountPercentage}%)</span>
              <span>-${discountAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-stone-400">
              <span>Fulfillment & Shipping</span>
              <span className="text-emerald-400 font-bold">Free Tracked Delivery</span>
            </div>
            <div className="flex justify-between text-base font-black text-white pt-3 border-t border-stone-700/80">
              <span>Bundle Total</span>
              <span className="text-2xl text-amber-400 font-heading">
                ${bundleTotal.toFixed(2)} <span className="text-xs text-stone-400 font-normal">USD</span>
              </span>
            </div>
          </div>

          {/* Add All To Cart Button */}
          <button
            type="button"
            onClick={handleAddAllToCart}
            className={cn(
              "w-full py-4 rounded-2xl font-black text-base transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg",
              addedSuccess
                ? "bg-emerald-600 text-white shadow-emerald-500/20"
                : "bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-amber-500/20 hover:scale-[1.02] active:scale-[0.98]"
            )}
          >
            {addedSuccess ? (
              <>
                <Check size={20} className="stroke-[3]" />
                <span>Entire Party Set Added!</span>
              </>
            ) : (
              <>
                <ShoppingBag size={20} />
                <span>Add Complete Set to Bag (${bundleTotal.toFixed(2)})</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-stone-400 uppercase tracking-wider mt-4">
            <Shield size={12} className="text-amber-400" />
            <span>30-Day Guild Satisfaction Guarantee</span>
          </div>
        </div>
      </div>
        </>
      )}
    </section>
  );
}
