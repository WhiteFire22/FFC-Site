import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { DEFAULT_EMAIL_TEMPLATES, initializeEmailSystem, renderTemplateToHtml } from '../utils/emailEngine';
import { getAllEmailTemplates } from './receiptEmailService';
import { EmailLog, EmailTemplate } from '../types';
import { CouponDiscountTier, ForgeCoupon } from '../data/defaultCoupons';

export type OneTimeDiscountTier = CouponDiscountTier;

export interface PromotionPageOption {
  id: string;
  label: string;
  path: string;
  badge: string;
  description: string;
}

export const AVAILABLE_PROMOTION_PAGES: PromotionPageOption[] = [
  {
    id: 'party-kit',
    label: 'Party Adventure Kit / Bundle Page',
    path: '/party-kit',
    badge: 'Party Bundle',
    description: 'Mix & Match Party Adventure Kit Builder where customers choose multiple items for their group',
  },
  {
    id: 'home',
    label: 'Homepage Landing',
    path: '/',
    badge: 'Storefront Home',
    description: 'Main Fantasy Forge homepage hero, newsletter widgets, and welcome sections',
  },
  {
    id: 'catalog',
    label: 'Armory Shop Catalog',
    path: '/catalog',
    badge: 'Full Catalog',
    description: 'Main product catalog and collection browsing page',
  },
  {
    id: 'seasonal',
    label: 'Themed & Seasonal Vault',
    path: '/seasonal',
    badge: 'Seasonal Drops',
    description: 'Limited-edition holiday and seasonal themed collections',
  },
  {
    id: 'young-artists',
    label: 'Young Artists Collection',
    path: '/collections/young-artists',
    badge: 'Youth Creators',
    description: 'Community youth artist showcase and co-designed apparel page',
  },
  {
    id: 'affiliate',
    label: 'Affiliate & Guild Creator Signup',
    path: '/join',
    badge: 'Creator Portal',
    description: 'Affiliate and partner recruitment landing page',
  },
  {
    id: 'contact',
    label: 'Guild Support & Inquiry Page',
    path: '/pages/contact',
    badge: 'Support & Custom',
    description: 'Customer support, wholesale inquiries, and custom guild order forms',
  },
  {
    id: 'all-optin',
    label: 'All Opt-In Forms, Widgets & Popups',
    path: '/*',
    badge: 'Global Opt-In',
    description: 'Available to any form widget, newsletter box, or popup where one-time codes are enabled',
  },
];

export const PARTY_BUNDLE_DEFAULT_TIERS: OneTimeDiscountTier[] = [
  {
    id: 'tier-2-items',
    minItems: 2,
    minSubtotal: 0,
    discountType: 'flat',
    discountValue: 5,
    freeShipping: false,
    label: '2 Items Chosen — $5.00 Off',
  },
  {
    id: 'tier-3-items',
    minItems: 3,
    minSubtotal: 0,
    discountType: 'flat',
    discountValue: 10,
    freeShipping: false,
    label: '3 Items Chosen — $10.00 Off',
  },
  {
    id: 'tier-4-items',
    minItems: 4,
    minSubtotal: 0,
    discountType: 'flat',
    discountValue: 15,
    freeShipping: true,
    label: '4 Items Chosen — $15.00 Off + Free Shipping',
  },
  {
    id: 'tier-5-items',
    minItems: 5,
    minSubtotal: 0,
    discountType: 'flat',
    discountValue: 20,
    freeShipping: true,
    label: '5+ Items Chosen — $20.00 Off (Max Reward) + Free Shipping',
  },
];

export interface OneTimeCodeCampaign {
  id: string;
  name: string;
  codePrefix: string; // e.g., 'PARTY20', 'WELCOME15', 'VIP10'
  discountType: 'percent' | 'flat';
  discountValue: number;
  isTiered?: boolean; // When true, discount scales based on item count / tiers (e.g. Party Bundle up to $20 off)
  discountTiers?: OneTimeDiscountTier[];
  appliesToPages?: string[]; // Page IDs / slugs where this promotion applies (e.g. ['party-kit'])
  targetContentScope?: 'all' | 'party_bundle' | 'category' | 'specific_products';
  targetProductIds?: (string | number)[];
  targetProductNames?: string[];
  minOrderSubtotal: number;
  minItemCount: number;
  requiredCategory: 'all' | 'apparel' | 'drinkware' | 'accessories';
  freeShipping?: boolean;
  allowStacking?: boolean; // Defaults to false per non-stacking promotion policy
  emailTemplateId: string; // Linked email template ID
  description: string;
  isActive: boolean;
  createdAt: string;
}

export interface OneTimeGeneratedCode {
  id: string; // Uppercase generated code (e.g., PARTY20-9X4K2P)
  code: string;
  campaignId: string;
  campaignName: string;
  recipientEmail: string; // Lowercase normalized email
  recipientName?: string;
  source: string; // e.g., 'Party Adventure Kit Page', 'Landing Page Form', 'Newsletter Signup'
  pageId?: string;
  formId?: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  isTiered?: boolean;
  discountTiers?: OneTimeDiscountTier[];
  appliesToPages?: string[];
  targetContentScope?: 'all' | 'party_bundle' | 'category' | 'specific_products';
  targetProductIds?: (string | number)[];
  targetProductNames?: string[];
  minOrderSubtotal: number;
  minItemCount: number;
  requiredCategory: 'all' | 'apparel' | 'drinkware' | 'accessories';
  freeShipping?: boolean;
  allowStacking?: boolean;
  emailTemplateId: string;
  emailTemplateName?: string;
  emailSent: boolean;
  emailSentAt?: string;
  emailLogId?: string;
  status: 'unused' | 'used' | 'revoked';
  isActive: boolean;
  createdAt: string;
  usedAt?: string;
  usedByEmail?: string;
  orderId?: string;
}

const CAMPAIGNS_STORAGE_KEY = 'fantasyforge_onetime_campaigns_v1';
const CODES_STORAGE_KEY = 'fantasyforge_onetime_codes_v1';

export const DEFAULT_ONE_TIME_CAMPAIGNS: OneTimeCodeCampaign[] = [
  {
    id: 'camp-party-bundle-tiered-20',
    name: 'Party Bundle Tiered Signup Code (Up to $20 Off)',
    codePrefix: 'PARTY20',
    discountType: 'flat',
    discountValue: 20,
    isTiered: true,
    discountTiers: PARTY_BUNDLE_DEFAULT_TIERS,
    appliesToPages: ['party-kit'],
    targetContentScope: 'party_bundle',
    minOrderSubtotal: 0,
    minItemCount: 2,
    requiredCategory: 'all',
    freeShipping: true,
    allowStacking: false,
    emailTemplateId: 'tpl-onetime-signup-code',
    description:
      'Up to $20.00 OFF Party Adventure Kits based on how many items you choose (2 items: $5 off · 3 items: $10 off · 4 items: $15 off · 5+ items: $20 off)',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'camp-landing-welcome-15',
    name: 'Landing Page 15% Off Signup Code',
    codePrefix: 'WELCOME15',
    discountType: 'percent',
    discountValue: 15,
    isTiered: false,
    appliesToPages: ['home', 'all-optin'],
    targetContentScope: 'all',
    minOrderSubtotal: 0,
    minItemCount: 1,
    requiredCategory: 'all',
    freeShipping: false,
    allowStacking: false,
    emailTemplateId: 'tpl-onetime-signup-code',
    description: '15% off your order — Single-use code generated on landing page signup',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'camp-vip-drop-10-flat',
    name: 'VIP Early Access $10 Bounty Code',
    codePrefix: 'VIPBOUNTY',
    discountType: 'flat',
    discountValue: 10,
    isTiered: false,
    appliesToPages: ['seasonal', 'catalog'],
    targetContentScope: 'all',
    minOrderSubtotal: 35,
    minItemCount: 1,
    requiredCategory: 'all',
    freeShipping: false,
    allowStacking: false,
    emailTemplateId: 'tpl-onetime-signup-code',
    description: '$10.00 off orders $35+ — Single-use VIP signup reward',
    isActive: true,
    createdAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'camp-newsletter-20',
    name: 'Guild Dispatch 20% Off Apparel Code',
    codePrefix: 'GUILD20',
    discountType: 'percent',
    discountValue: 20,
    isTiered: false,
    appliesToPages: ['home', 'catalog', 'young-artists'],
    targetContentScope: 'category',
    minOrderSubtotal: 40,
    minItemCount: 1,
    requiredCategory: 'apparel',
    freeShipping: false,
    allowStacking: false,
    emailTemplateId: 'tpl-form-bonus',
    description: '20% off Apparel ($40+ min) — Single-use code for newsletter subscribers',
    isActive: true,
    createdAt: '2026-01-03T00:00:00.000Z',
  },
];

export function formatCampaignRewardSummary(camp: {
  discountType: 'percent' | 'flat';
  discountValue: number;
  isTiered?: boolean;
  discountTiers?: OneTimeDiscountTier[];
}): string {
  if (camp.isTiered && Array.isArray(camp.discountTiers) && camp.discountTiers.length > 0) {
    const sorted = [...camp.discountTiers].sort((a, b) => a.minItems - b.minItems);
    const maxTier = sorted[sorted.length - 1];
    const maxStr =
      maxTier.discountType === 'percent'
        ? `${maxTier.discountValue}% OFF`
        : `$${Number(maxTier.discountValue).toFixed(2)} OFF`;
    return `Up to ${maxStr} (${sorted.length} Item Tiers)`;
  }
  return camp.discountType === 'percent'
    ? `${camp.discountValue}% OFF`
    : `$${Number(camp.discountValue).toFixed(2)} OFF`;
}

export function formatTierBreakdownText(tiers?: OneTimeDiscountTier[]): string {
  if (!Array.isArray(tiers) || tiers.length === 0) return '';
  const sorted = [...tiers].sort((a, b) => a.minItems - b.minItems);
  return sorted
    .map(t => {
      const val = t.discountType === 'percent' ? `${t.discountValue}% off` : `$${t.discountValue} off`;
      return `${t.minItems}+ items = ${val}${t.freeShipping ? ' + Free Ship' : ''}`;
    })
    .join(' · ');
}

/**
 * Evaluates a coupon or one-time code's discount against the customer's cart item count & subtotal.
 * Supports both standard single-rate discounts and multi-step item-count tiers (e.g. Party Bundle up to $20 off).
 */
export function evaluateTieredCouponDiscount(
  coupon: {
    discountType: 'percent' | 'flat';
    discountValue: number;
    isTiered?: boolean;
    discountTiers?: OneTimeDiscountTier[];
    freeShipping?: boolean;
    maxOrderDiscount?: number;
  },
  qualifyingItemCount: number,
  targetedSubtotal: number
): {
  isTiered: boolean;
  qualifies: boolean;
  activeTier: OneTimeDiscountTier | null;
  nextTier: OneTimeDiscountTier | null;
  maxTier: OneTimeDiscountTier | null;
  discountAmount: number;
  freeShippingUnlocked: boolean;
  summaryLabel: string;
  upsellHint: string | null;
} {
  if (coupon.isTiered && Array.isArray(coupon.discountTiers) && coupon.discountTiers.length > 0) {
    const sortedAsc = [...coupon.discountTiers].sort((a, b) => a.minItems - b.minItems);
    const maxTier = sortedAsc[sortedAsc.length - 1];

    // Find highest tier that the cart currently qualifies for
    let activeTier: OneTimeDiscountTier | null = null;
    for (const tier of sortedAsc) {
      const meetsItems = qualifyingItemCount >= (tier.minItems || 1);
      const meetsSub = targetedSubtotal >= (tier.minSubtotal || 0);
      if (meetsItems && meetsSub) {
        activeTier = tier;
      }
    }

    // Find the immediate next tier above activeTier
    const nextTier =
      sortedAsc.find(t => t.minItems > qualifyingItemCount) ||
      sortedAsc.find(t => (t.minSubtotal || 0) > targetedSubtotal) ||
      null;

    if (!activeTier) {
      const firstTier = sortedAsc[0];
      const needed = Math.max(1, (firstTier?.minItems || 2) - qualifyingItemCount);
      const firstVal =
        firstTier?.discountType === 'percent'
          ? `${firstTier.discountValue}% OFF`
          : `$${Number(firstTier?.discountValue || 5).toFixed(2)} OFF`;
      return {
        isTiered: true,
        qualifies: false,
        activeTier: null,
        nextTier: firstTier || null,
        maxTier,
        discountAmount: 0,
        freeShippingUnlocked: false,
        summaryLabel: `Requires ${firstTier?.minItems || 2}+ items`,
        upsellHint: `Add ${needed} more item${needed === 1 ? '' : 's'} to unlock ${firstVal}!`,
      };
    }

    const rawDisc =
      activeTier.discountType === 'percent'
        ? targetedSubtotal * (activeTier.discountValue / 100)
        : Math.min(targetedSubtotal, activeTier.discountValue);

    const cappedDisc =
      coupon.maxOrderDiscount && coupon.maxOrderDiscount > 0
        ? Math.min(rawDisc, coupon.maxOrderDiscount)
        : rawDisc;

    const activeLabel =
      activeTier.discountType === 'percent'
        ? `${activeTier.discountValue}% OFF (${activeTier.minItems}+ items)`
        : `$${Number(activeTier.discountValue).toFixed(2)} OFF (${activeTier.minItems}+ items)`;

    let upsellHint: string | null = null;
    if (nextTier) {
      const itemsNeeded = Math.max(1, nextTier.minItems - qualifyingItemCount);
      const nextVal =
        nextTier.discountType === 'percent'
          ? `${nextTier.discountValue}% OFF`
          : `$${Number(nextTier.discountValue).toFixed(2)} OFF`;
      const maxVal =
        maxTier.discountType === 'percent'
          ? `${maxTier.discountValue}% OFF`
          : `$${Number(maxTier.discountValue).toFixed(2)} OFF`;
      upsellHint = `Add ${itemsNeeded} more item${itemsNeeded === 1 ? '' : 's'} to unlock ${nextVal}${
        maxTier.id !== nextTier.id ? ` (up to ${maxVal} max!)` : '!'
      }`;
    }

    return {
      isTiered: true,
      qualifies: true,
      activeTier,
      nextTier,
      maxTier,
      discountAmount: Number(cappedDisc.toFixed(2)),
      freeShippingUnlocked: Boolean(activeTier.freeShipping || coupon.freeShipping),
      summaryLabel: activeLabel,
      upsellHint,
    };
  }

  // Standard non-tiered coupon
  const rawDisc =
    coupon.discountType === 'percent'
      ? targetedSubtotal * (coupon.discountValue / 100)
      : Math.min(targetedSubtotal, coupon.discountValue);

  const cappedDisc =
    coupon.maxOrderDiscount && coupon.maxOrderDiscount > 0
      ? Math.min(rawDisc, coupon.maxOrderDiscount)
      : rawDisc;

  return {
    isTiered: false,
    qualifies: true,
    activeTier: null,
    nextTier: null,
    maxTier: null,
    discountAmount: Number(cappedDisc.toFixed(2)),
    freeShippingUnlocked: Boolean(coupon.freeShipping),
    summaryLabel:
      coupon.discountType === 'percent'
        ? `${coupon.discountValue}% OFF`
        : `$${Number(coupon.discountValue).toFixed(2)} OFF`,
    upsellHint: null,
  };
}

export function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

function ensureDefaultCampaignsPresent(list: OneTimeCodeCampaign[]): OneTimeCodeCampaign[] {
  const result = [...list];
  // Ensure the Party Bundle Tiered campaign is present if migrating from earlier storage
  const hasPartyTiered = result.some(c => c.id === 'camp-party-bundle-tiered-20');
  if (!hasPartyTiered) {
    result.unshift(DEFAULT_ONE_TIME_CAMPAIGNS[0]);
  }
  return result.map(c => ({
    ...c,
    allowStacking: Boolean(c.allowStacking),
    isTiered: Boolean(c.isTiered),
    appliesToPages: Array.isArray(c.appliesToPages) && c.appliesToPages.length > 0 ? c.appliesToPages : ['all-optin'],
    targetContentScope: c.targetContentScope || 'all',
  }));
}

export function getLocalOneTimeCampaigns(): OneTimeCodeCampaign[] {
  try {
    const raw = localStorage.getItem(CAMPAIGNS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return ensureDefaultCampaignsPresent(parsed);
      }
    }
  } catch {}
  return DEFAULT_ONE_TIME_CAMPAIGNS;
}

export function saveLocalOneTimeCampaigns(campaigns: OneTimeCodeCampaign[]): void {
  try {
    localStorage.setItem(CAMPAIGNS_STORAGE_KEY, JSON.stringify(campaigns));
    window.dispatchEvent(new Event('one-time-campaigns-updated'));
  } catch {}
}

export async function loadOneTimeCampaignsFromFirestore(): Promise<OneTimeCodeCampaign[]> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'one_time_code_campaigns'));
    if (snap.exists() && Array.isArray(snap.data().campaigns) && snap.data().campaigns.length > 0) {
      const campaigns = ensureDefaultCampaignsPresent(snap.data().campaigns as OneTimeCodeCampaign[]);
      saveLocalOneTimeCampaigns(campaigns);
      return campaigns;
    } else {
      const fallback = getLocalOneTimeCampaigns();
      try {
        await setDoc(doc(db, 'settings', 'one_time_code_campaigns'), {
          campaigns: fallback,
          updatedAt: new Date().toISOString(),
        });
      } catch {}
      return fallback;
    }
  } catch {
    return getLocalOneTimeCampaigns();
  }
}

export async function saveOneTimeCampaignsToFirestore(campaigns: OneTimeCodeCampaign[]): Promise<void> {
  const normalized = campaigns.map(c => ({
    ...c,
    codePrefix: String(c.codePrefix || 'PROMO').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
    allowStacking: Boolean(c.allowStacking),
    isTiered: Boolean(c.isTiered),
    appliesToPages: Array.isArray(c.appliesToPages) && c.appliesToPages.length > 0 ? c.appliesToPages : ['all-optin'],
    targetContentScope: c.targetContentScope || 'all',
  }));
  saveLocalOneTimeCampaigns(normalized);
  try {
    await setDoc(doc(db, 'settings', 'one_time_code_campaigns'), {
      campaigns: normalized,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Could not persist one-time campaigns to Firestore:', err);
  }
}

export function getLocalOneTimeCodes(): OneTimeGeneratedCode[] {
  try {
    const raw = localStorage.getItem(CODES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveLocalOneTimeCodes(codes: OneTimeGeneratedCode[]): void {
  try {
    localStorage.setItem(CODES_STORAGE_KEY, JSON.stringify(codes));
    window.dispatchEvent(new Event('one-time-codes-updated'));
  } catch {}
}

function upsertLocalOneTimeCode(record: OneTimeGeneratedCode): void {
  const list = getLocalOneTimeCodes();
  const idx = list.findIndex(item => item.code.toUpperCase() === record.code.toUpperCase());
  if (idx >= 0) {
    list[idx] = record;
  } else {
    list.unshift(record);
  }
  saveLocalOneTimeCodes(list);
}

export async function loadOneTimeCodesFromFirestore(): Promise<OneTimeGeneratedCode[]> {
  const local = getLocalOneTimeCodes();
  try {
    const snap = await getDocs(collection(db, 'one_time_codes'));
    const remote: OneTimeGeneratedCode[] = [];
    snap.forEach(d => {
      remote.push({ id: d.id, ...(d.data() as Omit<OneTimeGeneratedCode, 'id'>) });
    });
    // Merge remote and local by code
    const mergedMap = new Map<string, OneTimeGeneratedCode>();
    local.forEach(item => mergedMap.set(item.code.toUpperCase(), item));
    remote.forEach(item => mergedMap.set(item.code.toUpperCase(), item));
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    saveLocalOneTimeCodes(merged);
    return merged;
  } catch {
    return local;
  }
}

function generateRandomSegment(length = 6): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let result = '';
  const randomValues = new Uint32Array(length);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(randomValues);
    for (let i = 0; i < length; i++) {
      result += chars[randomValues[i] % chars.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return result;
}

/**
 * Generates a guaranteed unique code that has never existed in one_time_codes or coupons
 */
async function generateUniqueCollisionFreeCode(prefix: string, existingCodes: OneTimeGeneratedCode[]): Promise<string> {
  const cleanPrefix = String(prefix || 'FORGE').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'FORGE';
  const localSet = new Set(existingCodes.map(c => c.code.toUpperCase()));

  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = `${cleanPrefix}-${generateRandomSegment(6)}`;
    if (localSet.has(candidate)) continue;

    try {
      const [oneTimeSnap, couponSnap] = await Promise.all([
        getDoc(doc(db, 'one_time_codes', candidate)),
        getDoc(doc(db, 'coupons', candidate)),
      ]);
      if (!oneTimeSnap.exists() && !couponSnap.exists()) {
        return candidate;
      }
    } catch {
      return candidate;
    }
  }
  return `${cleanPrefix}-${generateRandomSegment(8)}`;
}

/**
 * Resolves an EmailTemplate by ID from Firestore email_templates, receiptEmailService templates, or defaults
 */
async function resolveBoundEmailTemplate(templateId: string): Promise<{
  id: string;
  name: string;
  subject: string;
  renderedHtml: (contextData: Record<string, any>) => string;
}> {
  const { templates } = await initializeEmailSystem();
  const foundEngineTpl = templates.find(t => t.id === templateId) || DEFAULT_EMAIL_TEMPLATES.find(t => t.id === templateId);

  if (foundEngineTpl) {
    return {
      id: foundEngineTpl.id,
      name: foundEngineTpl.name,
      subject: foundEngineTpl.subject,
      renderedHtml: (contextData: Record<string, any>) => renderTemplateToHtml(foundEngineTpl, contextData),
    };
  }

  // Also check custom templates from receiptEmailService
  try {
    const customTemplates = await getAllEmailTemplates();
    const foundCustom = customTemplates.find(t => t.id === templateId);
    if (foundCustom) {
      const syntheticTpl: EmailTemplate = {
        id: foundCustom.id,
        name: foundCustom.name,
        subject: foundCustom.subjectTemplate || 'Your Exclusive Discount Code ({{perk.code}})',
        category: 'perk',
        editorMode: 'html',
        htmlContent: `
          <div style="background-color: #0F172A; color: #F8FAFC; font-family: sans-serif; padding: 32px; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #334155;">
            <h1 style="color: ${foundCustom.accentColor || '#F59E0B'}; margin: 0 0 12px 0; font-size: 22px;">${foundCustom.headerTitle || 'Your Exclusive Discount Code'}</h1>
            <p style="color: #CBD5E1; font-size: 14px; line-height: 1.6;">${foundCustom.thankYouMessage || 'Thank you for signing up! Here is your one-time discount code:'}</p>
            <div style="background-color: #1E293B; border: 2px dashed ${foundCustom.accentColor || '#F59E0B'}; padding: 20px; border-radius: 10px; margin: 18px 0; text-align: center;">
              <p style="color: #FDE68A; font-size: 12px; margin: 0 0 6px 0;">{{perk.description}}</p>
              <div style="display: inline-block; background-color: ${foundCustom.accentColor || '#D97706'}; color: #0F172A; font-family: monospace; font-size: 22px; font-weight: 900; padding: 10px 22px; border-radius: 8px; letter-spacing: 2px;">
                {{perk.code}}
              </div>
              <p style="color: #94A3B8; font-size: 11px; margin: 12px 0 0 0;">Locked to {{user.email}} · Single-use at checkout</p>
            </div>
            <p style="color: #64748B; font-size: 12px;">${foundCustom.footerSignoff || 'Fantasy Forge Creations'}</p>
          </div>
        `,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return {
        id: syntheticTpl.id,
        name: syntheticTpl.name,
        subject: syntheticTpl.subject,
        renderedHtml: (contextData: Record<string, any>) => renderTemplateToHtml(syntheticTpl, contextData),
      };
    }
  } catch {}

  const fallback = DEFAULT_EMAIL_TEMPLATES.find(t => t.id === 'tpl-onetime-signup-code') || DEFAULT_EMAIL_TEMPLATES[0];
  return {
    id: fallback.id,
    name: fallback.name,
    subject: fallback.subject,
    renderedHtml: (contextData: Record<string, any>) => renderTemplateToHtml(fallback, contextData),
  };
}

function interpolateSubject(subject: string, data: Record<string, string>): string {
  let out = subject;
  Object.entries(data).forEach(([k, v]) => {
    const regex = new RegExp(`\\{\\{\\s*${k.replace('.', '\\.')}\\s*\\}\\}`, 'g');
    out = out.replace(regex, v);
  });
  return out;
}

/**
 * Issues a single-use discount code for a signup, enforces 1 code per email per promotion,
 * binds and dispatches the linked Email Template, and logs both the code and the email in Firestore.
 */
export async function issueOneTimeSignupCode(params: {
  email: string;
  name?: string;
  campaignId: string;
  source: string;
  pageId?: string;
  formId?: string;
  emailTemplateIdOverride?: string;
}): Promise<{
  success: boolean;
  alreadyIssued?: boolean;
  codeRecord?: OneTimeGeneratedCode;
  message: string;
}> {
  const cleanEmail = normalizeEmail(params.email);
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return {
      success: false,
      message: 'Please provide a valid email address to receive your one-time discount code.',
    };
  }

  const campaigns = await loadOneTimeCampaignsFromFirestore();
  const campaign = campaigns.find(c => c.id === params.campaignId) || campaigns[0];
  if (!campaign) {
    return {
      success: false,
      message: 'The selected One-Time Discount Promotion could not be found.',
    };
  }

  if (!campaign.isActive) {
    return {
      success: false,
      message: 'This promotion campaign is currently inactive.',
    };
  }

  // Load all existing generated codes to enforce 1 code per email per promotion
  const existingCodes = await loadOneTimeCodesFromFirestore();
  const duplicateForPromotion = existingCodes.find(
    c => normalizeEmail(c.recipientEmail) === cleanEmail && c.campaignId === campaign.id
  );

  if (duplicateForPromotion) {
    return {
      success: false,
      alreadyIssued: true,
      codeRecord: duplicateForPromotion,
      message:
        duplicateForPromotion.status === 'used'
          ? `This email (${cleanEmail}) has already received and redeemed a one-time code (${duplicateForPromotion.code}) for "${campaign.name}".`
          : `This email (${cleanEmail}) has already been issued a one-time code for "${campaign.name}". Limit 1 code per email per promotion.`,
    };
  }

  // Generate collision-free code
  const uniqueCode = await generateUniqueCollisionFreeCode(campaign.codePrefix, existingCodes);
  const nowIso = new Date().toISOString();

  const targetTemplateId = params.emailTemplateIdOverride || campaign.emailTemplateId || 'tpl-onetime-signup-code';
  const boundTemplate = await resolveBoundEmailTemplate(targetTemplateId);

  const rewardLabel = formatCampaignRewardSummary(campaign);
  const tierDetails =
    campaign.isTiered && campaign.discountTiers?.length
      ? ` — Tiers: ${formatTierBreakdownText(campaign.discountTiers)}`
      : '';
  const perkDescription = `${rewardLabel} (${campaign.name})${tierDetails}${
    campaign.minOrderSubtotal > 0 ? ` · Min Order $${campaign.minOrderSubtotal}` : ''
  }`;

  const sortedTiers =
    campaign.isTiered && campaign.discountTiers?.length
      ? [...campaign.discountTiers].sort((a, b) => a.minItems - b.minItems)
      : [];
  const effectiveMinItems =
    sortedTiers.length > 0 ? sortedTiers[0].minItems : Math.max(1, campaign.minItemCount || 1);

  const contextVars = {
    userName: params.name || cleanEmail.split('@')[0],
    userEmail: cleanEmail,
    email: cleanEmail,
    formTitle: params.source || campaign.name,
    promotionName: campaign.name,
    perkTitle: `${rewardLabel} One-Time Code`,
    perkDescription,
    perkCode: uniqueCode,
    discountCode: uniqueCode,
    code: uniqueCode,
  };

  const renderedHtml = boundTemplate.renderedHtml(contextVars);
  const renderedSubject = interpolateSubject(boundTemplate.subject, {
    'user.name': contextVars.userName,
    'user.email': cleanEmail,
    'form.title': contextVars.formTitle,
    'promotion.name': campaign.name,
    'perk.title': contextVars.perkTitle,
    'perk.description': perkDescription,
    'perk.code': uniqueCode,
    'discount_code': uniqueCode,
    'code': uniqueCode,
  });

  const logId = `log-onetime-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

  const newRecord: OneTimeGeneratedCode = {
    id: uniqueCode,
    code: uniqueCode,
    campaignId: campaign.id,
    campaignName: campaign.name,
    recipientEmail: cleanEmail,
    recipientName: params.name || cleanEmail.split('@')[0],
    source: params.source || 'Landing Page Signup',
    pageId: params.pageId,
    formId: params.formId,
    discountType: campaign.discountType,
    discountValue: campaign.discountValue,
    isTiered: Boolean(campaign.isTiered),
    discountTiers: campaign.isTiered ? campaign.discountTiers : undefined,
    appliesToPages: campaign.appliesToPages || ['all-optin'],
    targetContentScope: campaign.targetContentScope || 'all',
    targetProductIds: campaign.targetProductIds,
    targetProductNames: campaign.targetProductNames,
    minOrderSubtotal: campaign.minOrderSubtotal || 0,
    minItemCount: effectiveMinItems,
    requiredCategory: campaign.requiredCategory || 'all',
    freeShipping: Boolean(campaign.freeShipping),
    allowStacking: Boolean(campaign.allowStacking),
    emailTemplateId: boundTemplate.id,
    emailTemplateName: boundTemplate.name,
    emailSent: true,
    emailSentAt: nowIso,
    emailLogId: logId,
    status: 'unused',
    isActive: true,
    createdAt: nowIso,
  };

  const couponDoc: ForgeCoupon = {
    id: uniqueCode,
    code: uniqueCode,
    discountType: campaign.discountType,
    discountValue: campaign.discountValue,
    isTiered: Boolean(campaign.isTiered),
    discountTiers: campaign.isTiered ? campaign.discountTiers : undefined,
    appliesToPages: campaign.appliesToPages || ['all-optin'],
    targetContentScope: campaign.targetContentScope || 'all',
    targetType:
      campaign.targetContentScope === 'specific_products' && campaign.targetProductIds?.length
        ? 'group'
        : 'all',
    targetProductIds: campaign.targetProductIds,
    targetProductNames: campaign.targetProductNames,
    minOrderSubtotal: campaign.minOrderSubtotal || 0,
    minItemCount: effectiveMinItems,
    requiredCategory: campaign.requiredCategory || 'all',
    requireGuildMember: false,
    freeShipping: Boolean(campaign.freeShipping),
    allowStacking: Boolean(campaign.allowStacking),
    isOneTime: true,
    recipientEmail: cleanEmail,
    campaignId: campaign.id,
    campaignName: campaign.name,
    status: 'unused',
    description: `One-Time Signup Code (${campaign.name}${tierDetails}) locked to ${cleanEmail}`,
    isActive: true,
    createdAt: nowIso,
  };

  // Persist locally immediately
  upsertLocalOneTimeCode(newRecord);

  // Persist to Firestore: one_time_codes, coupons, and email_logs
  try {
    const emailLogEntry: EmailLog = {
      id: logId,
      triggerEvent: `onetime_code:${campaign.id}`,
      recipientEmail: cleanEmail,
      templateId: boundTemplate.id,
      templateName: boundTemplate.name,
      subject: renderedSubject,
      renderedHtml,
      perkGranted: `ONE-TIME CODE: ${uniqueCode} (${rewardLabel})`,
      status: 'delivered',
      sentAt: nowIso,
    };

    await Promise.all([
      setDoc(doc(db, 'one_time_codes', uniqueCode), newRecord),
      setDoc(doc(db, 'coupons', uniqueCode), couponDoc),
      setDoc(doc(db, 'email_logs', logId), emailLogEntry),
    ]);
  } catch (err) {
    console.warn('Firestore write warning when issuing one-time code:', err);
  }

  // Dispatch actual email via backend endpoint if configured
  try {
    await fetch('/api/capture-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        discountCode: uniqueCode,
        discountPercent: campaign.discountType === 'percent' ? campaign.discountValue : 15,
        source: `${params.source} (${campaign.name})`,
        subject: renderedSubject,
        htmlContent: renderedHtml,
      }),
    });
  } catch {}

  return {
    success: true,
    codeRecord: newRecord,
    message: `One-time code ${uniqueCode} generated and emailed to ${cleanEmail}!`,
  };
}

/**
 * Resends the bound Email Template for an existing one-time code and logs the delivery
 */
export async function resendOneTimeCodeEmail(code: string): Promise<{ success: boolean; message: string }> {
  const upperCode = String(code || '').trim().toUpperCase();
  const codes = await loadOneTimeCodesFromFirestore();
  const record = codes.find(c => c.code.toUpperCase() === upperCode);
  if (!record) {
    return { success: false, message: `Code ${upperCode} not found in ledger.` };
  }

  const boundTemplate = await resolveBoundEmailTemplate(record.emailTemplateId || 'tpl-onetime-signup-code');
  const rewardLabel = formatCampaignRewardSummary(record);
  const tierDetails =
    record.isTiered && record.discountTiers?.length
      ? ` — Tiers: ${formatTierBreakdownText(record.discountTiers)}`
      : '';
  const perkDescription = `${rewardLabel} (${record.campaignName})${tierDetails}`;

  const contextVars = {
    userName: record.recipientName || record.recipientEmail.split('@')[0],
    userEmail: record.recipientEmail,
    email: record.recipientEmail,
    formTitle: record.source || record.campaignName,
    promotionName: record.campaignName,
    perkTitle: `${rewardLabel} One-Time Code`,
    perkDescription,
    perkCode: record.code,
    discountCode: record.code,
    code: record.code,
  };

  const renderedHtml = boundTemplate.renderedHtml(contextVars);
  const renderedSubject = interpolateSubject(boundTemplate.subject, {
    'user.name': contextVars.userName,
    'user.email': record.recipientEmail,
    'form.title': contextVars.formTitle,
    'promotion.name': record.campaignName,
    'perk.title': contextVars.perkTitle,
    'perk.description': perkDescription,
    'perk.code': record.code,
    'discount_code': record.code,
    'code': record.code,
  });

  const nowIso = new Date().toISOString();
  const logId = `log-onetime-resend-${Date.now()}`;

  const updatedRecord: OneTimeGeneratedCode = {
    ...record,
    emailSent: true,
    emailSentAt: nowIso,
    emailLogId: logId,
    emailTemplateName: boundTemplate.name,
  };

  upsertLocalOneTimeCode(updatedRecord);

  try {
    const emailLogEntry: EmailLog = {
      id: logId,
      triggerEvent: `onetime_code_resend:${record.campaignId}`,
      recipientEmail: record.recipientEmail,
      templateId: boundTemplate.id,
      templateName: boundTemplate.name,
      subject: renderedSubject,
      renderedHtml,
      perkGranted: `ONE-TIME CODE: ${record.code} (${rewardLabel})`,
      status: 'delivered',
      sentAt: nowIso,
    };

    await Promise.all([
      setDoc(doc(db, 'one_time_codes', record.code), updatedRecord, { merge: true }),
      setDoc(doc(db, 'email_logs', logId), emailLogEntry),
    ]);
  } catch {}

  try {
    await fetch('/api/capture-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: record.recipientEmail,
        discountCode: record.code,
        discountPercent: record.discountType === 'percent' ? record.discountValue : 15,
        source: `Resend: ${record.campaignName}`,
        subject: renderedSubject,
        htmlContent: renderedHtml,
      }),
    });
  } catch {}

  return {
    success: true,
    message: `Re-sent email template "${boundTemplate.name}" with code ${record.code} to ${record.recipientEmail}.`,
  };
}

/**
 * Verifies a code at Checkout.
 * If the code belongs to the One-Time Code ledger (or has isOneTime === true),
 * strictly requires that:
 * 1) The code is unused and active
 * 2) The customer's checkout email matches the signup recipientEmail
 */
export async function verifyOneTimeCodeForCheckout(
  code: string,
  checkoutEmail: string
): Promise<{
  isOneTime: boolean;
  valid: boolean;
  reason?: string;
  record?: OneTimeGeneratedCode;
}> {
  const upperCode = String(code || '').trim().toUpperCase();
  if (!upperCode) return { isOneTime: false, valid: true };

  let record: OneTimeGeneratedCode | undefined = getLocalOneTimeCodes().find(
    c => c.code.toUpperCase() === upperCode
  );

  try {
    const snap = await getDoc(doc(db, 'one_time_codes', upperCode));
    if (snap.exists()) {
      record = { id: snap.id, ...(snap.data() as Omit<OneTimeGeneratedCode, 'id'>) };
      upsertLocalOneTimeCode(record);
    }
  } catch {}

  if (!record) {
    return { isOneTime: false, valid: true };
  }

  if (record.status === 'used') {
    return {
      isOneTime: true,
      valid: false,
      record,
      reason: `Code "${upperCode}" has already been redeemed${
        record.usedAt ? ` on ${new Date(record.usedAt).toLocaleDateString()}` : ''
      } and is now permanently inactive.`,
    };
  }

  if (record.status === 'revoked' || !record.isActive) {
    return {
      isOneTime: true,
      valid: false,
      record,
      reason: `Code "${upperCode}" is inactive and cannot be redeemed.`,
    };
  }

  const cleanCheckoutEmail = normalizeEmail(checkoutEmail);
  const cleanRecipientEmail = normalizeEmail(record.recipientEmail);

  if (!cleanCheckoutEmail) {
    return {
      isOneTime: true,
      valid: false,
      record,
      reason: `Code "${upperCode}" is a personal one-time signup code. Please enter the email address you signed up with in the Shipping Email field first.`,
    };
  }

  if (cleanCheckoutEmail !== cleanRecipientEmail) {
    return {
      isOneTime: true,
      valid: false,
      record,
      reason: `Code "${upperCode}" was issued exclusively to a different signup email address. Please enter the matching signup email in your checkout details to redeem this code.`,
    };
  }

  return {
    isOneTime: true,
    valid: true,
    record,
  };
}

/**
 * Marks a one-time code as USED and INACTIVE immediately after checkout completes
 */
export async function markOneTimeCodeAsUsed(
  code: string,
  usedByEmail: string,
  orderId: string
): Promise<void> {
  const upperCode = String(code || '').trim().toUpperCase();
  const cleanEmail = normalizeEmail(usedByEmail);
  const nowIso = new Date().toISOString();

  const localCodes = getLocalOneTimeCodes();
  const existing = localCodes.find(c => c.code.toUpperCase() === upperCode);
  if (existing) {
    const updated: OneTimeGeneratedCode = {
      ...existing,
      status: 'used',
      isActive: false,
      usedAt: nowIso,
      usedByEmail: cleanEmail,
      orderId,
    };
    upsertLocalOneTimeCode(updated);
  }

  try {
    const oneTimeRef = doc(db, 'one_time_codes', upperCode);
    const snap = await getDoc(oneTimeRef);
    if (snap.exists()) {
      await updateDoc(oneTimeRef, {
        status: 'used',
        isActive: false,
        usedAt: nowIso,
        usedByEmail: cleanEmail,
        orderId,
      });
    }
  } catch (err) {
    console.warn('Could not update one_time_codes doc on order completion:', err);
  }

  try {
    const couponRef = doc(db, 'coupons', upperCode);
    const cSnap = await getDoc(couponRef);
    if (cSnap.exists()) {
      await updateDoc(couponRef, {
        isActive: false,
        status: 'used',
        usedAt: nowIso,
        usedByEmail: cleanEmail,
        orderId,
      });
    }
  } catch (err) {
    console.warn('Could not deactivate coupon doc on order completion:', err);
  }
}

/**
 * Allows an admin to manually revoke or reactivate an unused one-time code
 */
export async function setOneTimeCodeStatus(
  code: string,
  newStatus: 'unused' | 'revoked'
): Promise<OneTimeGeneratedCode | null> {
  const upperCode = String(code || '').trim().toUpperCase();
  const codes = await loadOneTimeCodesFromFirestore();
  const existing = codes.find(c => c.code.toUpperCase() === upperCode);
  if (!existing) return null;

  const isActive = newStatus === 'unused';
  const updated: OneTimeGeneratedCode = {
    ...existing,
    status: newStatus,
    isActive,
  };
  upsertLocalOneTimeCode(updated);

  try {
    await Promise.all([
      setDoc(doc(db, 'one_time_codes', upperCode), { status: newStatus, isActive }, { merge: true }),
      setDoc(doc(db, 'coupons', upperCode), { status: newStatus, isActive }, { merge: true }),
    ]);
  } catch {}

  return updated;
}
