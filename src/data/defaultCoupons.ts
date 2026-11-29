/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CouponDiscountTier {
  id: string;
  minItems: number;
  minSubtotal?: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
  freeShipping?: boolean;
  label?: string;
}

export interface ForgeCoupon {
  id: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderSubtotal: number;
  minItemCount: number;
  requiredCategory: string; // 'all' | 'apparel' | 'drinkware' | 'accessories'
  requireGuildMember: boolean;
  freeShipping?: boolean;
  firstTimeOnly?: boolean;
  minLoyaltyTier?: 'all' | 'bronze' | 'silver' | 'gold' | 'mithril';
  maxOrderDiscount?: number;
  description: string;
  isActive: boolean;
  allowStacking?: boolean; // Defaults to false: promotions do not stack unless explicitly enabled
  isOneTime?: boolean; // True when generated for a single email via a One-Time Signup Code Campaign
  recipientEmail?: string; // Strictly required checkout email for one-time codes
  campaignId?: string;
  campaignName?: string;
  status?: 'unused' | 'used' | 'revoked';
  usedAt?: string;
  usedByEmail?: string;
  orderId?: string;
  isTiered?: boolean; // True when discount scales based on item count / tiers
  discountTiers?: CouponDiscountTier[];
  appliesToPages?: string[]; // e.g. ['party-kit', 'home', 'catalog']
  targetContentScope?: 'all' | 'party_bundle' | 'category' | 'specific_products';
  createdAt: string;
  targetType?: 'all' | 'single' | 'group';
  targetProductIds?: (string | number)[];
  targetProductNames?: string[];
}

export const getDeletedCouponCodes = (): string[] => {
  try {
    const raw = localStorage.getItem('fantasyforge_deleted_coupons');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const addDeletedCouponCode = (idOrCode: string) => {
  try {
    const current = getDeletedCouponCodes();
    const updated = Array.from(new Set([...current, String(idOrCode).trim().toUpperCase()]));
    localStorage.setItem('fantasyforge_deleted_coupons', JSON.stringify(updated));
  } catch {}
};

export const clearDeletedCouponCode = (idOrCode: string) => {
  try {
    const current = getDeletedCouponCodes();
    const upper = String(idOrCode).trim().toUpperCase();
    const updated = current.filter(c => c !== upper);
    localStorage.setItem('fantasyforge_deleted_coupons', JSON.stringify(updated));
  } catch {}
};

export const DEFAULT_FORGE_COUPONS: ForgeCoupon[] = [
  {
    id: 'FORGE10',
    code: 'FORGE10',
    discountType: 'percent',
    discountValue: 10,
    minOrderSubtotal: 0,
    minItemCount: 1,
    requiredCategory: 'all',
    requireGuildMember: false,
    allowStacking: false,
    description: 'Welcome Lead Capture Perk: 10% off your entire order!',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'FORGE15',
    code: 'FORGE15',
    discountType: 'percent',
    discountValue: 15,
    minOrderSubtotal: 0,
    minItemCount: 1,
    requiredCategory: 'all',
    requireGuildMember: false,
    allowStacking: false,
    description: 'Grand Opening Celebration: 15% off custom guild armor sets and party equipment ($30 min).',
    isActive: false,
    createdAt: '2026-01-02T00:00:00.000Z'
  },
  {
    id: 'COZYWELCOME',
    code: 'COZYWELCOME',
    discountType: 'percent',
    discountValue: 10,
    minOrderSubtotal: 20,
    minItemCount: 1,
    requiredCategory: 'all',
    requireGuildMember: false,
    firstTimeOnly: true,
    allowStacking: false,
    description: 'Tavern Herald Welcome Scroll: 10% discount for new adventurers entering the guild on their first quest ($20 min).',
    isActive: false,
    createdAt: '2026-01-03T00:00:00.000Z'
  },
  {
    id: 'GUILDEMBER15',
    code: 'GUILDEMBER15',
    discountType: 'percent',
    discountValue: 15,
    minOrderSubtotal: 40,
    minItemCount: 2,
    requiredCategory: 'all',
    requireGuildMember: false,
    allowStacking: false,
    description: 'Adventurer Dispatch Newsletter: 15% off storewide when equipping 2 or more party members ($40 min).',
    isActive: false,
    createdAt: '2026-01-04T00:00:00.000Z'
  },
  {
    id: 'GUILDFORGE',
    code: 'GUILDFORGE',
    discountType: 'percent',
    discountValue: 15,
    minOrderSubtotal: 35,
    minItemCount: 1,
    requiredCategory: 'all',
    requireGuildMember: true,
    allowStacking: false,
    description: 'VIP Guild Patron Exclusive: 15% off forged equipment for signed-in guild adventurers ($35 min).',
    isActive: false,
    createdAt: '2026-01-05T00:00:00.000Z'
  },
  {
    id: 'PARTYPACK20',
    code: 'PARTYPACK20',
    discountType: 'percent',
    discountValue: 20,
    minOrderSubtotal: 65,
    minItemCount: 3,
    requiredCategory: 'all',
    requireGuildMember: false,
    allowStacking: false,
    description: 'Full Adventuring Party Pack: 20% off when equipping 3 or more gear pieces ($65 min spend).',
    isActive: false,
    createdAt: '2026-01-06T00:00:00.000Z'
  },
  {
    id: 'DRAGONHOARD25',
    code: 'DRAGONHOARD25',
    discountType: 'percent',
    discountValue: 25,
    minOrderSubtotal: 100,
    minItemCount: 5,
    requiredCategory: 'all',
    requireGuildMember: false,
    allowStacking: false,
    description: 'Dragon Hoard Mega Raid: 25% off massive guild orders of 5 or more items ($100 min spend).',
    isActive: false,
    createdAt: '2026-01-06T12:00:00.000Z'
  },
  {
    id: 'FREESHIP50',
    code: 'FREESHIP50',
    discountType: 'flat',
    discountValue: 0,
    minOrderSubtotal: 50,
    minItemCount: 1,
    requiredCategory: 'all',
    requireGuildMember: false,
    freeShipping: true,
    allowStacking: false,
    description: 'Dispatch Griffin Courier: 100% Free Shipping on orders of $50 or more across the realm.',
    isActive: false,
    createdAt: '2026-01-07T00:00:00.000Z'
  },
  {
    id: 'APPARELHERO',
    code: 'APPARELHERO',
    discountType: 'percent',
    discountValue: 15,
    minOrderSubtotal: 25,
    minItemCount: 1,
    requiredCategory: 'apparel',
    requireGuildMember: false,
    allowStacking: false,
    description: 'Hero Wardrobe Bonus: 15% off any Apparel & Cloaks order ($25 min spend).',
    isActive: false,
    createdAt: '2026-01-07T12:00:00.000Z'
  },
  {
    id: 'FIRSTQUEST',
    code: 'FIRSTQUEST',
    discountType: 'flat',
    discountValue: 10,
    minOrderSubtotal: 45,
    minItemCount: 1,
    requiredCategory: 'all',
    requireGuildMember: true,
    firstTimeOnly: true,
    allowStacking: false,
    description: 'First Quest Bounty: $10.00 off your very first guild order when logged in ($45 min spend).',
    isActive: false,
    createdAt: '2026-01-08T00:00:00.000Z'
  },
  {
    id: 'FLAT5OFF',
    code: 'FLAT5OFF',
    discountType: 'flat',
    discountValue: 5,
    minOrderSubtotal: 25,
    minItemCount: 1,
    requiredCategory: 'all',
    requireGuildMember: false,
    allowStacking: false,
    description: 'Guild Coin Bounty: $5.00 instant deduction on orders of $25 or more.',
    isActive: false,
    createdAt: '2026-01-08T12:00:00.000Z'
  }
];
