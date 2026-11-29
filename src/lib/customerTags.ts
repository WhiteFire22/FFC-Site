import React from 'react';
import { db } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export interface CustomerTagRule {
  id?: string;
  tag: string;
  discountPercent: number; // e.g. 10 for 10%
  discountName?: string;
  description?: string;
  isBuiltIn?: boolean;
  colorTheme?: 'amber-gold' | 'emerald-green' | 'purple-royal' | 'indigo-electric' | 'rose-crimson' | string;
  color?: string;
  autoApplyAtCheckout?: boolean;
  active?: boolean;
  badgeLabel?: string;
}

// Built-in automated tag rules
export const BUILT_IN_TAG_RULES: CustomerTagRule[] = [
  {
    id: 'friends-and-family',
    tag: 'Friends & Family Discount',
    discountPercent: 10,
    discountName: 'Friends & Family 10% Off',
    description: 'Automatic 10% universal discount applied to all orders & cart when logged in',
    isBuiltIn: true,
    colorTheme: 'amber-gold',
    color: 'amber',
    autoApplyAtCheckout: true,
    active: true,
  },
  {
    id: 'vip-blacksmith',
    tag: 'VIP Blacksmith',
    discountPercent: 15,
    discountName: 'VIP Blacksmith 15% Off',
    description: '15% VIP artisan discount applied to equipment and catalog orders',
    isBuiltIn: true,
    colorTheme: 'purple-royal',
    color: 'purple',
    autoApplyAtCheckout: true,
    active: true,
  },
  {
    id: 'guild-staff',
    tag: 'Guild Staff',
    discountPercent: 20,
    discountName: 'Guild Staff 20% Off',
    description: '20% internal guild staff discount applied across the store',
    isBuiltIn: true,
    colorTheme: 'emerald-green',
    color: 'emerald',
    autoApplyAtCheckout: true,
    active: true,
  }
];

export const PRESET_TAG_SUGGESTIONS = [
  'Friends & Family Discount',
  'VIP Blacksmith',
  'Guild Staff',
  'Wholesale',
  'Frequent Buyer',
  'High Value',
  'Loot Collector',
  'Priority Support',
  'Local Pickup',
  'Ambassador'
];

/**
 * Normalizes a tag string for comparison (lowercased, removes extra spaces, replaces 'and' with '&')
 */
export function normalizeTag(tag: string): string {
  if (!tag) return '';
  return tag
    .toLowerCase()
    .trim()
    .replace(/\band\b/g, '&')
    .replace(/\s+/g, ' ');
}

/**
 * Checks if a customer tag matches a rule tag
 */
export function doesTagMatchRule(customerTag: string, ruleTag: string): boolean {
  const normCustomer = normalizeTag(customerTag);
  const normRule = normalizeTag(ruleTag);

  if (normCustomer === normRule) return true;

  // Special match for Friends & Family variations
  if (
    (normRule.includes('friends & family') || normRule.includes('friends and family')) &&
    (normCustomer.includes('friends & family') || normCustomer.includes('friends and family') || normCustomer === 'f&f')
  ) {
    return true;
  }

  return false;
}

/**
 * Finds the highest active discount rule for a customer's tags
 */
export function getCustomerTagDiscount(
  userTags: string[] | undefined | null,
  rules: CustomerTagRule[] = BUILT_IN_TAG_RULES
): { rule: CustomerTagRule; discountPercent: number; discountName: string; matchingTag: string } | null {
  if (!userTags || !Array.isArray(userTags) || userTags.length === 0) {
    return null;
  }

  let bestDiscount: { rule: CustomerTagRule; discountPercent: number; discountName: string; matchingTag: string } | null = null;

  for (const tag of userTags) {
    for (const rule of rules) {
      if (rule.autoApplyAtCheckout !== false && rule.active !== false && rule.discountPercent > 0 && doesTagMatchRule(tag, rule.tag)) {
        if (!bestDiscount || rule.discountPercent > bestDiscount.discountPercent) {
          bestDiscount = {
            rule,
            discountPercent: rule.discountPercent,
            discountName: rule.discountName || rule.tag,
            matchingTag: tag
          };
        }
      }
    }
  }

  return bestDiscount;
}

/**
 * Resolves visual styling and rule data for a given tag
 */
export function getTagVisualConfig(
  tag: string,
  rules: CustomerTagRule[] = BUILT_IN_TAG_RULES
): {
  isAutomated: boolean;
  rule?: CustomerTagRule;
  bgClass: string;
  textClass: string;
  borderClass: string;
  badgeClass: string;
  indicatorText: string;
  glowClass: string;
} {
  const matchingRule = rules.find(r => doesTagMatchRule(tag, r.tag) && r.active !== false && r.discountPercent > 0);

  if (matchingRule) {
    const theme = (matchingRule.colorTheme || matchingRule.color || 'amber').toLowerCase();

    if (theme.includes('emerald') || theme.includes('green')) {
      return {
        isAutomated: true,
        rule: matchingRule,
        bgClass: 'bg-gradient-to-r from-emerald-50 via-emerald-100/70 to-teal-50',
        textClass: 'text-emerald-900',
        borderClass: 'border-emerald-400/60 shadow-xs shadow-emerald-200/50',
        badgeClass: 'bg-emerald-500 text-slate-950 font-black',
        indicatorText: `${matchingRule.discountPercent}% Auto-Discount`,
        glowClass: 'ring-1 ring-emerald-400/40'
      };
    } else if (theme.includes('purple') || theme.includes('royal')) {
      return {
        isAutomated: true,
        rule: matchingRule,
        bgClass: 'bg-gradient-to-r from-purple-50 via-purple-100/70 to-fuchsia-50',
        textClass: 'text-purple-900',
        borderClass: 'border-purple-400/60 shadow-xs shadow-purple-200/50',
        badgeClass: 'bg-purple-600 text-white font-black',
        indicatorText: `${matchingRule.discountPercent}% Auto-Discount`,
        glowClass: 'ring-1 ring-purple-400/40'
      };
    } else if (theme.includes('rose') || theme.includes('crimson') || theme.includes('red')) {
      return {
        isAutomated: true,
        rule: matchingRule,
        bgClass: 'bg-gradient-to-r from-rose-50 via-rose-100/70 to-pink-50',
        textClass: 'text-rose-900',
        borderClass: 'border-rose-400/60 shadow-xs shadow-rose-200/50',
        badgeClass: 'bg-rose-500 text-white font-black',
        indicatorText: `${matchingRule.discountPercent}% Auto-Discount`,
        glowClass: 'ring-1 ring-rose-400/40'
      };
    } else if (theme.includes('sky') || theme.includes('blue') || theme.includes('indigo')) {
      return {
        isAutomated: true,
        rule: matchingRule,
        bgClass: 'bg-gradient-to-r from-sky-50 via-sky-100/70 to-blue-50',
        textClass: 'text-sky-900',
        borderClass: 'border-sky-400/60 shadow-xs shadow-sky-200/50',
        badgeClass: 'bg-sky-600 text-white font-black',
        indicatorText: `${matchingRule.discountPercent}% Auto-Discount`,
        glowClass: 'ring-1 ring-sky-400/40'
      };
    } else {
      // Default amber-gold for VIP & Friends/Family
      return {
        isAutomated: true,
        rule: matchingRule,
        bgClass: 'bg-gradient-to-r from-amber-50 via-amber-100/70 to-yellow-50',
        textClass: 'text-amber-900',
        borderClass: 'border-amber-400/60 shadow-xs shadow-amber-200/50',
        badgeClass: 'bg-amber-500 text-slate-950 font-black',
        indicatorText: `${matchingRule.discountPercent}% Auto-Discount`,
        glowClass: 'ring-1 ring-amber-400/40'
      };
    }
  }

  // Standard non-automated tag style (neutral, subtle slate/gray)
  return {
    isAutomated: false,
    bgClass: 'bg-slate-100 hover:bg-slate-200/80',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
    badgeClass: 'bg-slate-200 text-slate-700 font-medium',
    indicatorText: 'Standard Tag',
    glowClass: ''
  };
}

/**
 * Fetches configured custom rules from Firestore and merges with built-in rules
 */
export async function loadCustomerTagRules(): Promise<CustomerTagRule[]> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'customer_tag_rules'));
    if (snap.exists() && Array.isArray(snap.data().rules)) {
      const customRules: CustomerTagRule[] = snap.data().rules;
      
      // Ensure built-in rules are present
      const combined = [...BUILT_IN_TAG_RULES];
      customRules.forEach(cr => {
        const idx = combined.findIndex(b => b.id === cr.id || normalizeTag(b.tag) === normalizeTag(cr.tag));
        if (idx >= 0) {
          combined[idx] = { ...combined[idx], ...cr };
        } else {
          combined.push(cr);
        }
      });
      return combined;
    }
  } catch (err) {
    console.warn("Failed to load tag rules from Firestore:", err);
  }
  return BUILT_IN_TAG_RULES;
}

/**
 * Saves custom tag rules to Firestore
 */
export async function saveCustomerTagRules(rules: CustomerTagRule[]): Promise<void> {
  await setDoc(doc(db, 'settings', 'customer_tag_rules'), {
    rules,
    updatedAt: new Date().toISOString()
  }, { merge: true });
}
