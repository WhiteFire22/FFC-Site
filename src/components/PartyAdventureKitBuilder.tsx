import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, Sparkles, Plus, Trash2, Check, ShoppingBag, 
  Shield, ArrowRight, Flame, Gift, RefreshCw, X, ChevronDown, 
  SlidersHorizontal, Star, Award, Layers, Compass, HelpCircle,
  Key, Mail, Loader2, Copy
} from 'lucide-react';
import { Product, ProductVariant } from '../types';
import { cn } from '../lib/utils';
import { getHighResImageUrl, getColorHex } from '../utils/variantUtils';
import { subscribeToItemVisibility } from '../lib/catalogVisibility';
import {
  loadOneTimeCampaignsFromFirestore,
  issueOneTimeSignupCode,
  evaluateTieredCouponDiscount,
  formatCampaignRewardSummary,
  OneTimeCodeCampaign,
} from '../lib/oneTimeDiscountCodes';

export interface PartyMemberSlot {
  id: string;
  roleTitle: string;
  characterName: string;
  roleIcon: string;
  productId: number | string;
  size: string;
  color: string;
  quantity: number;
}

const PARTY_ROLE_OPTIONS = [
  { title: 'Dungeon Master', icon: '👑', defaultKeywords: ['dungeon master', 'hoodie', 'dragon', 'alchemist'] },
  { title: 'Arcane Wizard / Sorcerer', icon: '🔮', defaultKeywords: ['sorcerer', 'spell', 'wizard', 'magic', 'tee'] },
  { title: 'Frontline Warrior / Barbarian', icon: '⚔️', defaultKeywords: ['adventure', 'cotton', 'heavy', 'tee'] },
  { title: 'Shadow Rogue / Scout', icon: '🗡️', defaultKeywords: ['stealth', 'dark', 'tee', 'hoodie'] },
  { title: 'Holy Paladin / Cleric', icon: '🛡️', defaultKeywords: ['shield', 'armor', 'paladin', 'tee'] },
  { title: 'Woodland Ranger / Hunter', icon: '🏹', defaultKeywords: ['ranger', 'green', 'adventure', 'tee'] },
  { title: 'Melodic Bard / Skald', icon: '🎶', defaultKeywords: ['bard', 'dragon', 'flight', 'tee'] },
  { title: 'Master Artificer / Alchemist', icon: '🧪', defaultKeywords: ['alchemist', 'potion', 'hoodie', 'mug'] },
  { title: 'Loot Carrier (Bag of Holding)', icon: '🎒', defaultKeywords: ['bag', 'tote', 'holding'] },
  { title: 'Tavern Drinker / Brewer', icon: '🍺', defaultKeywords: ['mug', 'tavern', 'stein', 'loot'] },
  { title: 'Young Apprentice (Youth)', icon: '🧒', defaultKeywords: ['youth', 'adventure', 'tee'] },
  { title: 'Little Halfling (Baby / Toddler)', icon: '👶', defaultKeywords: ['bodysuit', 'baby', 'onesie', 'toddler'] },
  { title: 'Party Familiar / Mascot', icon: '🐾', defaultKeywords: ['cap', 'hat', 'familiar', 'tee'] }
];

interface PartyAdventureKitBuilderProps {
  products: Product[];
  onAddToCart: (product: Product, variant?: ProductVariant) => void;
  onAddMultipleToCart?: (items: { product: Product; variant?: ProductVariant; quantity?: number }[]) => void;
  onSelectProduct?: (productId: number) => void;
  onOpenCart?: () => void;
  standalone?: boolean;
}

export default function PartyAdventureKitBuilder({
  products,
  onAddToCart,
  onAddMultipleToCart,
  onSelectProduct,
  onOpenCart,
  standalone = false
}: PartyAdventureKitBuilderProps) {
  const [campaignName, setCampaignName] = useState('The Dragon Slayer Guild');
  const [activePickerSlotId, setActivePickerSlotId] = useState<string | null>(null);
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [productSearchTerm, setProductSearchTerm] = useState<string>('');
  const [addedSuccess, setAddedSuccess] = useState(false);

  const [disabledProductIds, setDisabledProductIds] = useState<string[]>([]);
  const [hiddenProductIds, setHiddenProductIds] = useState<string[]>([]);

  // Active One-Time Code Promotions assigned to the Party Bundle page ('party-kit')
  const [partyCampaigns, setPartyCampaigns] = useState<OneTimeCodeCampaign[]>([]);
  const [selectedPartyCampaignId, setSelectedPartyCampaignId] = useState<string>('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupName, setSignupName] = useState('');
  const [issuingPartyCode, setIssuingPartyCode] = useState(false);
  const [issuedPartyCodeResult, setIssuedPartyCodeResult] = useState<{
    code?: string;
    message: string;
    alreadyIssued?: boolean;
    error?: boolean;
  } | null>(null);
  const [copiedIssuedCode, setCopiedIssuedCode] = useState(false);

  useEffect(() => {
    const unsub = subscribeToItemVisibility((disabled, hidden) => {
      setDisabledProductIds(disabled || []);
      setHiddenProductIds(hidden || []);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    let mounted = true;
    loadOneTimeCampaignsFromFirestore()
      .then((all) => {
        if (!mounted) return;
        const matching = all.filter(
          (c) =>
            c.isActive &&
            (!c.appliesToPages ||
              c.appliesToPages.length === 0 ||
              c.appliesToPages.includes('party-kit') ||
              c.appliesToPages.includes('all-optin'))
        );
        setPartyCampaigns(matching);
        if (matching.length > 0) {
          const preferred = matching.find((c) => c.appliesToPages?.includes('party-kit')) || matching[0];
          setSelectedPartyCampaignId(preferred.id);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const availableVisibleProducts = useMemo(() => {
    return (products || []).filter(p => {
      const pIdStr = String(p.id);
      return !disabledProductIds.includes(pIdStr) && !hiddenProductIds.includes(pIdStr);
    });
  }, [products, disabledProductIds, hiddenProductIds]);

  // Helper to match catalog item by keywords
  const findProductByKeywords = (keywords: string[]): Product => {
    const pool = availableVisibleProducts.length > 0 ? availableVisibleProducts : products;
    if (!pool || pool.length === 0) {
      return { id: 1, name: 'Guildmaster Custom Graphic Armor', thumbnail_url: '' };
    }
    for (const kw of keywords) {
      const match = pool.find(p => p.name.toLowerCase().includes(kw.toLowerCase()));
      if (match) return match;
    }
    return pool[0];
  };

  // Initial standard 4-member party slots
  const [partySlots, setPartySlots] = useState<PartyMemberSlot[]>(() => {
    const dmProd = findProductByKeywords(['dungeon master', 'hoodie', 'dragon']);
    const wizProd = findProductByKeywords(['sorcerer', 'spell', 'wizard', 'tee']);
    const fighterProd = findProductByKeywords(['adventure', 'heavy', 'tee']);
    const lootProd = findProductByKeywords(['bag', 'tote', 'holding']);

    return [
      {
        id: 'slot-1',
        roleTitle: 'Dungeon Master',
        characterName: 'Guild Master',
        roleIcon: '👑',
        productId: dmProd.id,
        size: 'L',
        color: 'Black',
        quantity: 1
      },
      {
        id: 'slot-2',
        roleTitle: 'Arcane Wizard / Sorcerer',
        characterName: 'Spellweaver',
        roleIcon: '🔮',
        productId: wizProd.id,
        size: 'M',
        color: 'Navy',
        quantity: 1
      },
      {
        id: 'slot-3',
        roleTitle: 'Frontline Warrior / Barbarian',
        characterName: 'Vanguard',
        roleIcon: '⚔️',
        productId: fighterProd.id,
        size: 'XL',
        color: 'Dark Heather',
        quantity: 1
      },
      {
        id: 'slot-4',
        roleTitle: 'Loot Carrier (Bag of Holding)',
        characterName: 'Quartermaster',
        roleIcon: '🎒',
        productId: lootProd.id,
        size: 'One Size',
        color: 'Natural',
        quantity: 1
      }
    ];
  });

  // Calculate pricing & dynamic bundle discounts
  const totalItemCount = partySlots.reduce((sum, slot) => sum + slot.quantity, 0);

  // Tiered discount rules:
  // 1 item: 0%
  // 2 items: 10%
  // 3 items: 15% (Free Shipping!)
  // 4+ items: 20% (Free Shipping + 100 Bonus Forge Embers!)
  const discountPercentage = useMemo(() => {
    if (totalItemCount >= 4) return 20;
    if (totalItemCount === 3) return 15;
    if (totalItemCount === 2) return 10;
    return 0;
  }, [totalItemCount]);

  const configuredSlotDetails = useMemo(() => {
    return partySlots.map(slot => {
      const prod = products.find(p => String(p.id) === String(slot.productId)) || products[0] || {
        id: slot.productId,
        name: 'Custom Guild Gear',
        thumbnail_url: ''
      };

      const basePrice = prod.variants && prod.variants.length > 0
        ? Number(prod.variants[0].price || 24.99)
        : Number((prod as any).price || (prod as any).startingPrice || 24.99);

      const sizes = prod.variants && prod.variants.length > 0
        ? Array.from(new Set(prod.variants.map(v => v.size).filter(Boolean))) as string[]
        : ['S', 'M', 'L', 'XL', '2XL'];

      const colors = prod.variants && prod.variants.length > 0
        ? Array.from(new Set(prod.variants.map(v => v.color).filter(Boolean))) as string[]
        : ['Black', 'Navy', 'Dark Heather'];

      const effectiveSize = sizes.includes(slot.size) ? slot.size : (sizes[0] || 'L');
      const effectiveColor = colors.includes(slot.color) ? slot.color : (colors[0] || 'Black');

      return {
        ...slot,
        product: prod,
        unitPrice: basePrice,
        subtotalPrice: basePrice * slot.quantity,
        effectiveSize,
        effectiveColor,
        availableSizes: sizes,
        availableColors: colors
      };
    });
  }, [partySlots, products]);

  const rawRetailSubtotal = configuredSlotDetails.reduce((sum, item) => sum + item.subtotalPrice, 0);
  const bundleSavings = Number(((rawRetailSubtotal * discountPercentage) / 100).toFixed(2));
  const finalBundleTotal = Number((rawRetailSubtotal - bundleSavings).toFixed(2));

  // Quick Preset Starters
  const handleLoadPreset = (presetType: 'tabletop' | 'family' | 'tavern' | 'duo' | 'empty') => {
    if (presetType === 'empty') {
      const base = products[0] || { id: 1 };
      setPartySlots([
        {
          id: `slot-${Date.now()}-1`,
          roleTitle: 'Guild Hero',
          characterName: 'Party Leader',
          roleIcon: '⚔️',
          productId: base.id,
          size: 'L',
          color: 'Black',
          quantity: 1
        }
      ]);
      setCampaignName('My Custom Adventure Guild');
      return;
    }

    if (presetType === 'duo') {
      const p1 = findProductByKeywords(['tee', 'cotton', 'adventure']);
      const p2 = findProductByKeywords(['cap', 'hat', 'helm', 'tee']);
      setCampaignName('Frontline Vanguard Duo');
      setPartySlots([
        {
          id: `slot-${Date.now()}-1`,
          roleTitle: 'Frontline Warrior',
          characterName: 'Shieldbearer',
          roleIcon: '⚔️',
          productId: p1.id,
          size: 'L',
          color: 'Dark Heather',
          quantity: 1
        },
        {
          id: `slot-${Date.now()}-2`,
          roleTitle: 'Shadow Scout',
          characterName: 'Pathfinder',
          roleIcon: '🗡️',
          productId: p2.id,
          size: 'One Size',
          color: 'Black',
          quantity: 1
        }
      ]);
      return;
    }

    if (presetType === 'tavern') {
      const p1 = findProductByKeywords(['hoodie', 'sweatshirt', 'fleece']);
      const p2 = findProductByKeywords(['tee', 'cotton', 'alchemist']);
      const p3 = findProductByKeywords(['mug', 'tavern', 'loot']);
      setCampaignName('The Tavern Hearthfire Trio');
      setPartySlots([
        {
          id: `slot-${Date.now()}-1`,
          roleTitle: 'Cozy Hearthkeeper',
          characterName: 'DM Dave',
          roleIcon: '☕',
          productId: p1.id,
          size: 'XL',
          color: 'Charcoal',
          quantity: 1
        },
        {
          id: `slot-${Date.now()}-2`,
          roleTitle: 'Game Night Strategist',
          characterName: 'Tactician',
          roleIcon: '🎲',
          productId: p2.id,
          size: 'L',
          color: 'Forest Green',
          quantity: 1
        },
        {
          id: `slot-${Date.now()}-3`,
          roleTitle: 'Tavern Drinker / Brewer',
          characterName: 'Brewmaster',
          roleIcon: '🍺',
          productId: p3.id,
          size: '11oz',
          color: 'White',
          quantity: 1
        }
      ]);
      return;
    }

    if (presetType === 'family') {
      const p1 = findProductByKeywords(['tee', 'cotton', 'adventure']);
      const p2 = findProductByKeywords(['hoodie', 'sweatshirt']);
      const p3 = findProductByKeywords(['youth', 'adventure', 'tee']);
      const p4 = findProductByKeywords(['bodysuit', 'baby', 'onesie', 'toddler']);
      setCampaignName('The Henderson Adventurer Family');
      setPartySlots([
        {
          id: `slot-${Date.now()}-1`,
          roleTitle: 'Senior Guildmaster (Dad)',
          characterName: 'Papa Bear',
          roleIcon: '👑',
          productId: p1.id,
          size: 'XL',
          color: 'Navy',
          quantity: 1
        },
        {
          id: `slot-${Date.now()}-2`,
          roleTitle: 'Battle Tactician (Mom)',
          characterName: 'High Priestess',
          roleIcon: '🛡️',
          productId: p2.id,
          size: 'M',
          color: 'Burgundy',
          quantity: 1
        },
        {
          id: `slot-${Date.now()}-3`,
          roleTitle: 'Young Apprentice (Youth)',
          characterName: 'Sprout',
          roleIcon: '🧒',
          productId: p3.id,
          size: 'Y-M',
          color: 'True Royal',
          quantity: 1
        },
        {
          id: `slot-${Date.now()}-4`,
          roleTitle: 'Little Halfling (Baby)',
          characterName: 'Tiny Tot',
          roleIcon: '👶',
          productId: p4.id,
          size: '3-6M',
          color: 'White',
          quantity: 1
        }
      ]);
      return;
    }

    // Default tabletop
    const p1 = findProductByKeywords(['dungeon master', 'hoodie', 'dragon']);
    const p2 = findProductByKeywords(['sorcerer', 'spell', 'wizard', 'tee']);
    const p3 = findProductByKeywords(['adventure', 'cotton', 'tee']);
    const p4 = findProductByKeywords(['bag', 'tote', 'holding']);
    setCampaignName('The Critical Rollers Campaign');
    setPartySlots([
      {
        id: `slot-${Date.now()}-1`,
        roleTitle: 'Dungeon Master',
        characterName: 'Game Master',
        roleIcon: '👑',
        productId: p1.id,
        size: 'L',
        color: 'Black',
        quantity: 1
      },
      {
        id: `slot-${Date.now()}-2`,
        roleTitle: 'Arcane Wizard / Sorcerer',
        characterName: 'Spellcaster',
        roleIcon: '🔮',
        productId: p2.id,
        size: 'M',
        color: 'Navy',
        quantity: 1
      },
      {
        id: `slot-${Date.now()}-3`,
        roleTitle: 'Frontline Warrior / Barbarian',
        characterName: 'Champion',
        roleIcon: '⚔️',
        productId: p3.id,
        size: 'XL',
        color: 'Dark Heather',
        quantity: 1
      },
      {
        id: `slot-${Date.now()}-4`,
        roleTitle: 'Loot Carrier (Bag of Holding)',
        characterName: 'Quartermaster',
        roleIcon: '🎒',
        productId: p4.id,
        size: 'One Size',
        color: 'Natural',
        quantity: 1
      }
    ]);
  };

  const handleAddSlot = () => {
    if (partySlots.length >= 8) return;
    const pool = availableVisibleProducts.length > 0 ? availableVisibleProducts : products;
    const defaultProd = pool[partySlots.length % pool.length] || pool[0];
    const role = PARTY_ROLE_OPTIONS[partySlots.length % PARTY_ROLE_OPTIONS.length];

    setPartySlots(prev => [
      ...prev,
      {
        id: `slot-${Date.now()}-${prev.length + 1}`,
        roleTitle: role.title,
        characterName: `Hero ${prev.length + 1}`,
        roleIcon: role.icon,
        productId: defaultProd.id,
        size: 'L',
        color: 'Black',
        quantity: 1
      }
    ]);
  };

  const handleRemoveSlot = (id: string) => {
    if (partySlots.length <= 1) return;
    setPartySlots(prev => prev.filter(s => s.id !== id));
  };

  const handleUpdateSlot = (id: string, updates: Partial<PartyMemberSlot>) => {
    setPartySlots(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  // Product selection modal filtering
  const filteredProducts = useMemo(() => {
    return availableVisibleProducts.filter(p => {
      const name = p.name.toLowerCase();
      const matchesSearch = !productSearchTerm || name.includes(productSearchTerm.toLowerCase());
      if (!matchesSearch) return false;

      if (productCategoryFilter === 'tees') return name.includes('tee') || name.includes('shirt');
      if (productCategoryFilter === 'hoodies') return name.includes('hoodie') || name.includes('sweatshirt') || name.includes('fleece');
      if (productCategoryFilter === 'mugs') return name.includes('mug') || name.includes('stein');
      if (productCategoryFilter === 'bags') return name.includes('tote') || name.includes('bag');
      if (productCategoryFilter === 'baby') return name.includes('onesie') || name.includes('bodysuit') || name.includes('baby');
      if (productCategoryFilter === 'hats') return name.includes('cap') || name.includes('hat');
      return true;
    });
  }, [availableVisibleProducts, productCategoryFilter, productSearchTerm]);

  const handleSelectProductForSlot = (slotId: string, prod: Product) => {
    const sizes = prod.variants && prod.variants.length > 0
      ? Array.from(new Set(prod.variants.map(v => v.size).filter(Boolean))) as string[]
      : ['S', 'M', 'L', 'XL', '2XL'];

    const colors = prod.variants && prod.variants.length > 0
      ? Array.from(new Set(prod.variants.map(v => v.color).filter(Boolean))) as string[]
      : ['Black', 'Navy', 'Dark Heather'];

    handleUpdateSlot(slotId, {
      productId: prod.id,
      size: sizes[0] || 'L',
      color: colors[0] || 'Black'
    });
    setActivePickerSlotId(null);
  };

  // One-click Add Complete Adventure Kit to Bag
  const handleAddKitToBag = () => {
    const itemsToAdd = configuredSlotDetails.map(item => {
      const variant = item.product.variants?.find(v => 
        (!item.effectiveSize || v.size === item.effectiveSize) && 
        (!item.effectiveColor || v.color === item.effectiveColor)
      ) || item.product.variants?.[0];

      return {
        product: {
          ...item.product,
          name: `${item.product.name} [${item.characterName} - ${item.roleTitle}]`
        },
        variant,
        quantity: item.quantity
      };
    });

    if (onAddMultipleToCart) {
      onAddMultipleToCart(itemsToAdd);
    } else {
      itemsToAdd.forEach(it => {
        onAddToCart(it.product, it.variant);
      });
    }

    setAddedSuccess(true);
    setTimeout(() => {
      setAddedSuccess(false);
      if (onOpenCart) onOpenCart();
    }, 1200);
  };

  return (
    <div className={cn("w-full transition-colors", standalone ? "pt-24 pb-20 px-4 sm:px-6 lg:px-8 2xl:px-10 w-full max-w-full" : "my-12")}>
      {/* Hero Header */}
      <div className="text-center max-w-4xl mx-auto mb-10 px-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs font-black uppercase tracking-widest mb-4">
          <Users size={14} className="animate-pulse" />
          <span>Mix & Match Adventure Bundler</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-black font-heading text-stone-900 dark:text-white tracking-tight mb-4">
          Build Your Party Adventure Kit
        </h1>
        <p className="text-stone-600 dark:text-stone-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          Outfit your whole gaming party, family guild, or tavern crew. Handpick any shirts, hoodies, totes, or mugs, customize each hero's role and size, and save up to <span className="font-bold text-amber-600 dark:text-amber-400">20% off with Free Delivery</span>.
        </p>

        {/* Tiered Discount Meter */}
        <div className="mt-8 max-w-2xl mx-auto p-4 sm:p-5 rounded-3xl bg-stone-900 text-stone-100 border border-amber-500/30 shadow-xl">
          <div className="flex items-center justify-between text-xs font-bold mb-2">
            <span className="flex items-center gap-1.5 text-amber-400">
              <Sparkles size={14} />
              <span>Current Party Size: {totalItemCount} Items</span>
            </span>
            <span className="text-white font-mono font-black">
              {discountPercentage > 0 ? `${discountPercentage}% Bundle Savings Active` : 'Add 2+ items to unlock savings'}
            </span>
          </div>

          {/* Meter Bar */}
          <div className="w-full bg-stone-800 rounded-full h-3.5 p-0.5 border border-stone-700 overflow-hidden relative">
            <div 
              className="bg-linear-to-r from-amber-500 via-amber-400 to-emerald-400 h-full rounded-full transition-all duration-500 shadow-sm"
              style={{ width: `${Math.min(100, (totalItemCount / 4) * 100)}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3 text-[11px] text-center font-medium">
            <div className={cn("p-1.5 rounded-xl border transition-all", totalItemCount >= 2 ? "bg-amber-500/20 border-amber-500/50 text-amber-300 font-bold" : "border-stone-800 text-stone-500")}>
              <span>2 Items: 10% Off</span>
            </div>
            <div className={cn("p-1.5 rounded-xl border transition-all", totalItemCount >= 3 ? "bg-amber-500/20 border-amber-500/50 text-amber-300 font-bold" : "border-stone-800 text-stone-500")}>
              <span>3 Items: 15% + Free Ship</span>
            </div>
            <div className={cn("p-1.5 rounded-xl border transition-all", totalItemCount >= 4 ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-bold" : "border-stone-800 text-stone-500")}>
              <span>4+ Items: 20% + 100 Embers</span>
            </div>
          </div>
        </div>

        {/* One-Time Party Bundle Tiered Code Promotion Banner (if a One-Time Code Campaign is assigned to /party-kit) */}
        {partyCampaigns.length > 0 && (() => {
          const activeCamp = partyCampaigns.find((c) => c.id === selectedPartyCampaignId) || partyCampaigns[0];
          if (!activeCamp) return null;
          const tierPreview = activeCamp.isTiered && activeCamp.discountTiers?.length
            ? evaluateTieredCouponDiscount(activeCamp, totalItemCount, 9999)
            : null;
          const sortedTiers = [...(activeCamp.discountTiers || [])].sort((a, b) => a.minItems - b.minItems);

          const handleClaimPartyOneTimeCode = async (e: React.FormEvent) => {
            e.preventDefault();
            if (!signupEmail.trim() || !signupEmail.includes('@')) {
              setIssuedPartyCodeResult({
                error: true,
                message: 'Please enter a valid email address to receive your one-time Party Bundle code.',
              });
              return;
            }
            setIssuingPartyCode(true);
            setIssuedPartyCodeResult(null);
            try {
              const res = await issueOneTimeSignupCode({
                email: signupEmail.trim(),
                name: signupName.trim() || 'Party Leader',
                campaignId: activeCamp.id,
                source: 'Party Adventure Kit Page (/party-kit)',
                pageId: 'party-kit',
              });
              if (res.success && res.codeRecord) {
                try {
                  localStorage.setItem('fantasy_forge_active_coupon', res.codeRecord.code);
                } catch {
                  // ignore storage errors
                }
                setIssuedPartyCodeResult({
                  code: res.codeRecord.code,
                  alreadyIssued: res.alreadyIssued,
                  message: res.message,
                });
              } else {
                setIssuedPartyCodeResult({
                  error: true,
                  message: res.message || 'Unable to generate one-time code right now.',
                });
              }
            } catch (err: any) {
              setIssuedPartyCodeResult({
                error: true,
                message: err?.message || 'Error generating one-time Party Bundle code.',
              });
            } finally {
              setIssuingPartyCode(false);
            }
          };

          return (
            <div className="mt-5 max-w-2xl mx-auto p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-amber-950/90 via-stone-900 to-stone-950 text-stone-100 border border-amber-500/40 shadow-xl text-left">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400">
                    <Key size={15} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                        {activeCamp.name}
                      </span>
                      <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-amber-500 text-stone-950">
                        {formatCampaignRewardSummary(activeCamp)}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-300 mt-0.5">
                      Sign up below to receive a personal one-time code by email — discount scales with how many items you choose!
                    </p>
                  </div>
                </div>

                {partyCampaigns.length > 1 && (
                  <select
                    value={activeCamp.id}
                    onChange={(e) => setSelectedPartyCampaignId(e.target.value)}
                    className="bg-stone-800 border border-stone-700 text-amber-300 text-[11px] font-bold rounded-xl px-2.5 py-1.5 outline-none"
                  >
                    {partyCampaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Interactive Tier Step Pills mapped to current totalItemCount */}
              {sortedTiers.length > 0 && (
                <div className="mb-3.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {sortedTiers.map((t) => {
                      const isUnlocked = totalItemCount >= t.minItems;
                      const isActiveTier = tierPreview?.activeTier?.id === t.id;
                      return (
                        <div
                          key={t.id}
                          className={cn(
                            "p-2 rounded-xl border text-center transition-all",
                            isActiveTier
                              ? "bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm ring-1 ring-amber-400/50"
                              : isUnlocked
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                              : "bg-stone-900/70 border-stone-800 text-stone-400"
                          )}
                        >
                          <p className="text-[10px] font-black uppercase tracking-wider">
                            {t.minItems}+ Items
                          </p>
                          <p className="text-xs font-black font-mono mt-0.5 text-white">
                            {t.discountType === 'percent' ? `${t.discountValue}% OFF` : `$${Number(t.discountValue).toFixed(0)} OFF`}
                          </p>
                          {t.freeShipping && (
                            <p className="text-[9px] text-emerald-300 font-bold mt-0.5">+ Free Ship</p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {tierPreview && (
                    <div className="mt-2 flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-xl bg-stone-900/90 border border-stone-800">
                      <span className="text-amber-300 font-bold">
                        {tierPreview.activeTier
                          ? `Unlocked with ${totalItemCount} items: ${
                              tierPreview.activeTier.discountType === 'percent'
                                ? `${tierPreview.activeTier.discountValue}% OFF`
                                : `$${Number(tierPreview.activeTier.discountValue).toFixed(2)} OFF`
                            }${tierPreview.freeShippingUnlocked ? ' + Free Shipping' : ''}`
                          : `Current Party: ${totalItemCount} item(s)`}
                      </span>
                      {tierPreview.upsellHint && (
                        <span className="text-emerald-300 font-semibold">
                          {tierPreview.upsellHint}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Email Claim Form */}
              <form onSubmit={handleClaimPartyOneTimeCode} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder="Your Name (optional)"
                  className="sm:w-40 bg-stone-900/90 border border-stone-700 rounded-xl px-3 py-2 text-xs text-white placeholder-stone-500 focus:border-amber-500 outline-none"
                />
                <div className="relative flex-1">
                  <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="Enter your email to email & unlock your 1-time code..."
                    className="w-full bg-stone-900/90 border border-stone-700 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-stone-500 focus:border-amber-500 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={issuingPartyCode}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-black text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
                >
                  {issuingPartyCode ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <>
                      <Key size={13} />
                      <span>Email My Code</span>
                    </>
                  )}
                </button>
              </form>

              {issuedPartyCodeResult && (
                <div
                  className={cn(
                    "mt-3 p-3 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2",
                    issuedPartyCodeResult.error
                      ? "bg-red-500/10 border-red-500/30 text-red-300"
                      : "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
                  )}
                >
                  <div>
                    <p className="font-bold">{issuedPartyCodeResult.message}</p>
                    {issuedPartyCodeResult.code && (
                      <p className="text-[11px] text-emerald-300/90 mt-0.5">
                        Locked to <strong>{signupEmail.trim().toLowerCase()}</strong> • Single-use at checkout.
                      </p>
                    )}
                  </div>
                  {issuedPartyCodeResult.code && (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-black text-xs px-3 py-1.5 rounded-xl bg-stone-950 border border-amber-500/40 text-amber-300">
                        {issuedPartyCodeResult.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(issuedPartyCodeResult.code || '');
                          setCopiedIssuedCode(true);
                          setTimeout(() => setCopiedIssuedCode(false), 2000);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Copy size={12} />
                        <span>{copiedIssuedCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* Preset Starters Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-400 mr-1">
            Quick Starters:
          </span>
          <button
            type="button"
            onClick={() => handleLoadPreset('tabletop')}
            className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all border border-stone-200 dark:border-stone-700 flex items-center gap-1.5 cursor-pointer"
          >
            <span>🎲</span>
            <span>4-Player Tabletop</span>
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset('family')}
            className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all border border-stone-200 dark:border-stone-700 flex items-center gap-1.5 cursor-pointer"
          >
            <span>👨‍👩‍👧‍👦</span>
            <span>Family Adventurers</span>
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset('tavern')}
            className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all border border-stone-200 dark:border-stone-700 flex items-center gap-1.5 cursor-pointer"
          >
            <span>☕</span>
            <span>Tavern Chill Trio</span>
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset('duo')}
            className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all border border-stone-200 dark:border-stone-700 flex items-center gap-1.5 cursor-pointer"
          >
            <span>⚔️</span>
            <span>Frontline Duo</span>
          </button>
        </div>
      </div>

      {/* Main Builder Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10">
        {/* Left 2 Cols: Party Roster Member Cards */}
        <div className="lg:col-span-2 space-y-4">
          {/* Campaign Title & Member Count Bar */}
          <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xl">📜</span>
              <input 
                type="text"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                placeholder="Name your party or campaign..."
                className="font-heading font-black text-base sm:text-lg text-stone-900 dark:text-stone-100 bg-transparent border-b border-dashed border-stone-300 dark:border-stone-700 focus:border-amber-500 outline-none pb-0.5 w-full sm:w-72"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <span className="text-xs font-mono text-stone-500 font-bold">
                {partySlots.length} / 8 Heroes
              </span>
              <button
                type="button"
                onClick={handleAddSlot}
                disabled={partySlots.length >= 8}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-black text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Plus size={14} />
                <span>Add Hero Slot</span>
              </button>
            </div>
          </div>

          {/* Slots List */}
          <div className="space-y-4">
            {configuredSlotDetails.map((slot, index) => {
              const hexColor = getColorHex(slot.effectiveColor);

              return (
                <motion.div
                  key={slot.id}
                  layout
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white dark:bg-stone-900 border-2 border-stone-200/80 dark:border-stone-800 hover:border-amber-500/40 rounded-3xl p-5 sm:p-6 transition-all shadow-sm relative group"
                >
                  {/* Top Bar of Slot: Role Selector & Character Name */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-stone-100 dark:border-stone-800">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl p-2 bg-stone-100 dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700">
                        {slot.roleIcon}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <select
                            value={slot.roleTitle}
                            onChange={(e) => {
                              const found = PARTY_ROLE_OPTIONS.find(r => r.title === e.target.value);
                              handleUpdateSlot(slot.id, {
                                roleTitle: e.target.value,
                                roleIcon: found?.icon || '🛡️'
                              });
                            }}
                            className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-transparent border-none outline-none cursor-pointer font-sans"
                          >
                            {PARTY_ROLE_OPTIONS.map(r => (
                              <option key={r.title} value={r.title} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">
                                {r.icon} {r.title}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          type="text"
                          value={slot.characterName}
                          onChange={(e) => handleUpdateSlot(slot.id, { characterName: e.target.value })}
                          placeholder="Character or Member Name"
                          className="font-heading font-black text-sm text-stone-900 dark:text-stone-100 bg-transparent outline-none border-b border-transparent hover:border-stone-300 dark:hover:border-stone-700 focus:border-amber-500 transition-colors mt-0.5"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                      <span className="text-xs font-mono font-bold text-stone-700 dark:text-stone-300">
                        ${slot.subtotalPrice.toFixed(2)}
                      </span>
                      {partySlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(slot.id)}
                          className="p-2 text-stone-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors cursor-pointer"
                          title="Remove Hero Slot"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Body of Slot: Selected Product & Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                    {/* Product Preview Thumbnail & Swap Button */}
                    <div className="sm:col-span-2 flex items-center gap-4">
                      <div className="w-20 h-20 rounded-2xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 overflow-hidden shrink-0 relative group/thumb">
                        <img 
                          src={getHighResImageUrl(slot.product.thumbnail_url) || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=300'}
                          alt={slot.product.name}
                          className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-sm text-stone-900 dark:text-stone-100 leading-snug line-clamp-2">
                          {slot.product.name}
                        </h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                            ${slot.unitPrice.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActivePickerSlotId(slot.id)}
                            className="text-xs font-bold text-stone-500 dark:text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 underline underline-offset-2 cursor-pointer transition-colors"
                          >
                            Swap Gear ⇄
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Sizing & Color Selectors */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-stone-400 mb-1">
                          Fit Size
                        </label>
                        <select
                          value={slot.effectiveSize}
                          onChange={(e) => handleUpdateSlot(slot.id, { size: e.target.value })}
                          className="w-full bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-2.5 py-2 text-xs text-stone-900 dark:text-stone-100 font-bold focus:border-amber-500 focus:outline-none cursor-pointer"
                        >
                          {slot.availableSizes.map(sz => (
                            <option key={sz} value={sz}>{sz}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-stone-400 mb-1">
                          Color
                        </label>
                        <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-2 py-1.5">
                          <span 
                            className="w-3.5 h-3.5 rounded-full border border-stone-400 shrink-0" 
                            style={{ backgroundColor: hexColor }} 
                          />
                          <select
                            value={slot.effectiveColor}
                            onChange={(e) => handleUpdateSlot(slot.id, { color: e.target.value })}
                            className="w-full bg-transparent text-xs text-stone-900 dark:text-stone-100 font-bold focus:outline-none truncate cursor-pointer"
                          >
                            {slot.availableColors.map(col => (
                              <option key={col} value={col} className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">
                                {col}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Bottom Add Hero Button */}
          {partySlots.length < 8 && (
            <button
              type="button"
              onClick={handleAddSlot}
              className="w-full py-4 rounded-3xl border-2 border-dashed border-stone-300 dark:border-stone-800 hover:border-amber-500 dark:hover:border-amber-500/60 bg-stone-50/50 dark:bg-stone-900/30 text-stone-600 dark:text-stone-300 font-bold text-sm flex items-center justify-center gap-2 hover:text-amber-600 dark:hover:text-amber-400 transition-all cursor-pointer"
            >
              <Plus size={18} />
              <span>Add Another Party Member Slot ({partySlots.length} of 8 max)</span>
            </button>
          )}
        </div>

        {/* Right Column: Adventure Kit Summary & One-Click Package CTA */}
        <div className="sticky top-24 bg-stone-900 text-stone-100 border-2 border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-stone-800">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                Custom Tabletop Bundle
              </span>
              <h3 className="font-heading font-black text-xl text-white">
                {campaignName}
              </h3>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-xl shrink-0">
              🛡️
            </div>
          </div>

          {/* Roster Overview Badges */}
          <div className="space-y-1.5 text-xs text-stone-300 max-h-48 overflow-y-auto pr-1">
            {configuredSlotDetails.map((slot, idx) => (
              <div key={slot.id} className="flex items-center justify-between p-2 rounded-xl bg-stone-800/60 border border-stone-700/50">
                <span className="flex items-center gap-1.5 truncate">
                  <span>{slot.roleIcon}</span>
                  <span className="font-bold text-white truncate">{slot.characterName}</span>
                  <span className="text-[10px] text-stone-400">({slot.effectiveSize} • {slot.effectiveColor})</span>
                </span>
                <span className="font-mono text-stone-300 shrink-0 ml-2">
                  ${slot.subtotalPrice.toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          {/* Pricing Calculation Breakdown */}
          <div className="space-y-2.5 text-xs pb-4 border-b border-stone-800 pt-2 font-medium">
            <div className="flex justify-between text-stone-400">
              <span>Standard Retail ({totalItemCount} Items)</span>
              <span className="line-through font-mono">${rawRetailSubtotal.toFixed(2)}</span>
            </div>

            {discountPercentage > 0 ? (
              <div className="flex justify-between text-amber-400 font-bold">
                <span className="flex items-center gap-1">
                  <Flame size={12} />
                  <span>Party Kit Savings ({discountPercentage}%)</span>
                </span>
                <span className="font-mono">-${bundleSavings.toFixed(2)}</span>
              </div>
            ) : (
              <div className="flex justify-between text-stone-500">
                <span>Party Kit Savings (Add 2nd item for 10% off)</span>
                <span>$0.00</span>
              </div>
            )}

            <div className="flex justify-between text-stone-300">
              <span>Delivery Courier</span>
              <span className={cn("font-bold", totalItemCount >= 3 ? "text-emerald-400" : "text-stone-300")}>
                {totalItemCount >= 3 ? "FREE Realm Delivery" : "$5.99 Standard"}
              </span>
            </div>

            {totalItemCount >= 4 && (
              <div className="flex justify-between text-emerald-400 font-bold">
                <span className="flex items-center gap-1">
                  <Award size={12} />
                  <span>Grand Guild Bonus</span>
                </span>
                <span>+100 Forge Embers</span>
              </div>
            )}

            <div className="flex justify-between items-baseline text-base font-black text-white pt-3 border-t border-stone-800">
              <span>Bundle Price</span>
              <div className="text-right">
                <span className="text-2xl text-amber-400 font-heading">
                  ${finalBundleTotal.toFixed(2)}
                </span>
                <span className="block text-[10px] font-normal text-stone-400">
                  Before applicable local sales tax
                </span>
              </div>
            </div>
          </div>

          {/* Action CTA Button */}
          <button
            type="button"
            onClick={handleAddKitToBag}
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
                <span>Entire Party Kit Added!</span>
              </>
            ) : (
              <>
                <ShoppingBag size={20} />
                <span>Package Kit into Bag (${finalBundleTotal.toFixed(2)})</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-stone-400 uppercase tracking-wider">
            <Shield size={12} className="text-amber-400" />
            <span>30-Day Guild Happiness Guarantee Included</span>
          </div>
        </div>
      </div>

      {/* Modal: Gear Product Picker */}
      <AnimatePresence>
        {activePickerSlotId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActivePickerSlotId(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-3xl bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-2xl z-10 overflow-hidden max-h-[85vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
                <div>
                  <h3 className="font-heading font-black text-xl text-stone-900 dark:text-stone-100">
                    Select Gear for Hero Slot
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Choose any apparel, bag, or ceramic piece from the forge armory.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePickerSlotId(null)}
                  className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Filters & Search Bar */}
              <div className="p-4 border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/40 space-y-3">
                <input
                  type="text"
                  value={productSearchTerm}
                  onChange={(e) => setProductSearchTerm(e.target.value)}
                  placeholder="Search gear by name (e.g. dragon, hoodie, tote, mug)..."
                  className="w-full px-4 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs outline-none focus:border-amber-500 font-medium text-stone-900 dark:text-stone-100"
                />

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'All Artifacts' },
                    { id: 'tees', label: 'Tees & Tops' },
                    { id: 'hoodies', label: 'Heavy Hoodies' },
                    { id: 'mugs', label: 'Tavern Mugs' },
                    { id: 'bags', label: 'Bags of Holding' },
                    { id: 'hats', label: 'Guild Caps' },
                    { id: 'baby', label: 'Baby Bodysuits' }
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setProductCategoryFilter(cat.id)}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                        productCategoryFilter === cat.id
                          ? "bg-amber-500 text-stone-950 font-black shadow-xs"
                          : "bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 hover:bg-stone-100"
                      )}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Product Grid */}
              <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {filteredProducts.map(p => {
                  const price = p.variants && p.variants.length > 0
                    ? Number(p.variants[0].price || 24.99)
                    : Number((p as any).price || 24.99);

                  return (
                    <div
                      key={p.id}
                      onClick={() => handleSelectProductForSlot(activePickerSlotId!, p)}
                      className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-amber-500 bg-white dark:bg-stone-900 hover:shadow-lg transition-all cursor-pointer group flex flex-col justify-between"
                    >
                      <div>
                        <div className="aspect-square rounded-xl bg-stone-100 dark:bg-stone-800 overflow-hidden mb-2.5">
                          <img 
                            src={getHighResImageUrl(p.thumbnail_url) || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=300'}
                            alt={p.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <h5 className="font-bold text-xs text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug">
                          {p.name}
                        </h5>
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-100 dark:border-stone-800">
                        <span className="font-black text-xs text-amber-600 dark:text-amber-400">
                          ${price.toFixed(2)}
                        </span>
                        <span className="text-[10px] font-black uppercase bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 px-2 py-0.5 rounded-md group-hover:bg-amber-500 group-hover:text-stone-950 transition-colors">
                          Select
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
