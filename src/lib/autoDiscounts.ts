import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export interface StoreWideAutoDiscount {
  id: string;
  name: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  isActive: boolean; // CRITICAL: starts false by default unless toggled on by admin
  allowStacking?: boolean; // Defaults to false: promotions do not stack unless explicitly enabled
  minOrderSubtotal?: number;
  minItemCount?: number;
  requiredCategory?: string; // 'all' or specific e.g. 'apparel', 'gear', 'drinkware'
  requireGuildMember?: boolean;
  freeShipping?: boolean;
  firstTimeOnly?: boolean;
  badgeText?: string;
  createdAt?: string;
  updatedAt?: string;
  targetType?: 'all' | 'single' | 'group';
  targetProductIds?: (string | number)[];
  targetProductNames?: string[];
}

export const DEFAULT_STOREWIDE_AUTO_DISCOUNTS: StoreWideAutoDiscount[] = [
  {
    id: 'auto-party-bundle-15',
    name: 'Party Pack Bundle (15% Off 3+ Items)',
    description: 'Automatic 15% discount applied across all merchandise when purchasing 3 or more adventure gear items',
    discountType: 'percent',
    discountValue: 15,
    minItemCount: 3,
    minOrderSubtotal: 0,
    requiredCategory: 'all',
    requireGuildMember: false,
    freeShipping: false,
    isActive: false, // Inactive by default
    allowStacking: false,
    badgeText: 'Party Pack 15% Off',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'auto-storewide-flash-10',
    name: 'Realm-Wide Flash Sale (10% Off)',
    description: 'Automatic 10% discount across all merchandise in the entire Forge store without entering any code',
    discountType: 'percent',
    discountValue: 10,
    minItemCount: 1,
    minOrderSubtotal: 0,
    requiredCategory: 'all',
    requireGuildMember: false,
    freeShipping: false,
    isActive: false, // Inactive by default
    allowStacking: false,
    badgeText: 'Storewide 10% Off',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'auto-dragon-hoard-15',
    name: "Dragon's Hoard ($15 Off Orders $100+)",
    description: 'Automatic $15 flat deduction applied to all carts reaching $100 or more in merchandise subtotal',
    discountType: 'flat',
    discountValue: 15,
    minItemCount: 1,
    minOrderSubtotal: 100,
    requiredCategory: 'all',
    requireGuildMember: false,
    freeShipping: false,
    isActive: false, // Inactive by default
    allowStacking: false,
    badgeText: '$15 Off $100+',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'auto-guild-armory-20',
    name: 'Guild Armory Apparel Spree (20% Off 2+ Apparel)',
    description: 'Automatic 20% discount when equipping 2 or more apparel pieces (tees, hoodies, cloaks)',
    discountType: 'percent',
    discountValue: 20,
    minItemCount: 2,
    minOrderSubtotal: 0,
    requiredCategory: 'apparel',
    requireGuildMember: false,
    freeShipping: false,
    isActive: false, // Inactive by default
    allowStacking: false,
    badgeText: 'Apparel 20% Off',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'auto-griffin-courier-freeship',
    name: 'Griffin Courier Free Shipping ($75+ Orders)',
    description: 'Automatic free standard shipping waiver on all orders over $75',
    discountType: 'percent',
    discountValue: 0,
    minItemCount: 1,
    minOrderSubtotal: 75,
    requiredCategory: 'all',
    requireGuildMember: false,
    freeShipping: true,
    isActive: false, // Inactive by default
    allowStacking: false,
    badgeText: 'Free Shipping $75+',
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

const LOCAL_STORAGE_KEY = 'fantasyforge_auto_discounts';
const BROADCAST_EVENT = 'fantasyforge_auto_discounts_updated';

function getLocalAutoDiscounts(): StoreWideAutoDiscount[] | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Could not read local auto discounts:", err);
  }
  return null;
}

function setLocalAutoDiscounts(discounts: StoreWideAutoDiscount[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(discounts));
  } catch (err) {
    console.warn("Could not cache auto discounts locally:", err);
  }
}

/**
 * Loads configured storewide auto discounts from Firestore (or local storage fallback),
 * merging with default presets while preserving the user's active/inactive states.
 */
export async function loadStoreWideAutoDiscounts(): Promise<StoreWideAutoDiscount[]> {
  const localCache = getLocalAutoDiscounts();

  try {
    const snap = await getDoc(doc(db, 'settings', 'auto_discounts'));
    if (snap.exists() && Array.isArray(snap.data().discounts)) {
      const remoteDiscounts: StoreWideAutoDiscount[] = snap.data().discounts;
      // Merge remote discounts with built-in presets
      const merged = mergeDiscountsWithDefaults(remoteDiscounts);
      setLocalAutoDiscounts(merged);
      return merged;
    }
  } catch (err) {
    console.warn("Failed to load auto discounts from Firestore, checking local cache:", err);
  }

  if (localCache && localCache.length > 0) {
    return mergeDiscountsWithDefaults(localCache);
  }

  return DEFAULT_STOREWIDE_AUTO_DISCOUNTS;
}

function mergeDiscountsWithDefaults(existingList: StoreWideAutoDiscount[]): StoreWideAutoDiscount[] {
  const map = new Map<string, StoreWideAutoDiscount>();

  // Add defaults first
  for (const def of DEFAULT_STOREWIDE_AUTO_DISCOUNTS) {
    map.set(def.id, { ...def });
  }

  // Override / add with existing customizations
  for (const item of existingList) {
    if (item && item.id) {
      map.set(item.id, {
        ...(map.get(item.id) || {}),
        ...item,
        allowStacking: Boolean(item.allowStacking)
      });
    }
  }

  return Array.from(map.values());
}

/**
 * Persists storewide auto discounts to Firestore and local storage, broadcasting an update event.
 */
export async function saveStoreWideAutoDiscounts(discounts: StoreWideAutoDiscount[]): Promise<void> {
  const sanitized = discounts.map(d => {
    const copy: Record<string, any> = {};
    Object.entries(d).forEach(([k, v]) => {
      if (v !== undefined) copy[k] = v;
    });
    return copy as StoreWideAutoDiscount;
  });
  setLocalAutoDiscounts(sanitized);

  try {
    await setDoc(doc(db, 'settings', 'auto_discounts'), {
      discounts: sanitized,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn("Failed to save auto discounts to Firestore:", err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BROADCAST_EVENT, { detail: sanitized }));
  }
}

/**
 * Toggles a single storewide auto discount on or off.
 */
export async function toggleStoreWideAutoDiscount(id: string, isActive: boolean): Promise<StoreWideAutoDiscount[]> {
  const current = await loadStoreWideAutoDiscounts();
  const updated = current.map(item => {
    if (item.id === id) {
      return { ...item, isActive, updatedAt: new Date().toISOString() };
    }
    return item;
  });
  await saveStoreWideAutoDiscounts(updated);
  return updated;
}

/**
 * Toggles whether a single storewide auto discount can stack with other promotions.
 */
export async function toggleStoreWideAutoDiscountStacking(id: string, allowStacking: boolean): Promise<StoreWideAutoDiscount[]> {
  const current = await loadStoreWideAutoDiscounts();
  const updated = current.map(item => {
    if (item.id === id) {
      return { ...item, allowStacking, updatedAt: new Date().toISOString() };
    }
    return item;
  });
  await saveStoreWideAutoDiscounts(updated);
  return updated;
}

/**
 * Sets all auto discounts to active or inactive (e.g. Pause All Auto Discounts).
 */
export async function setAllStoreWideAutoDiscountsActive(isActive: boolean): Promise<StoreWideAutoDiscount[]> {
  const current = await loadStoreWideAutoDiscounts();
  const updated = current.map(item => ({
    ...item,
    isActive,
    updatedAt: new Date().toISOString()
  }));
  await saveStoreWideAutoDiscounts(updated);
  return updated;
}

/**
 * Result structure when evaluating auto discounts for an active cart.
 */
export interface AutoDiscountEvaluationResult {
  appliedDiscount: StoreWideAutoDiscount | null;
  appliedDiscounts: StoreWideAutoDiscount[];
  discountAmount: number;
  freeShipping: boolean;
  activeAutoDiscounts: StoreWideAutoDiscount[];
  allQualifiedDiscounts: Array<{
    discount: StoreWideAutoDiscount;
    calculatedSavings: number;
    freeShippingGranted: boolean;
  }>;
  nonStackableAppliedDiscount: StoreWideAutoDiscount | null;
  nonStackableDiscountAmount: number;
  stackableAppliedDiscounts: StoreWideAutoDiscount[];
  stackableDiscountAmount: number;
}

/**
 * Evaluates active storewide auto discounts against the current cart.
 * By default, promotions do NOT stack on top of each other (only the single highest-value non-stackable
 * promotion applies). Any promotion explicitly configured with `allowStacking: true` CAN stack.
 */
export function evaluateAutoDiscounts(
  cart: Array<{
    id?: string | number;
    productId?: string | number;
    quantity?: number;
    selectedVariant?: { price?: number | string };
    category?: string;
    product?: { id?: string | number; category?: string; tags?: string[] };
    [key: string]: any;
  }>,
  subtotal: number,
  options?: {
    isGuildMember?: boolean;
    isFirstTimeCustomer?: boolean;
    discounts?: StoreWideAutoDiscount[];
  }
): AutoDiscountEvaluationResult {
  const allDiscounts = options?.discounts ?? getLocalAutoDiscounts() ?? DEFAULT_STOREWIDE_AUTO_DISCOUNTS;
  const activeDiscounts = allDiscounts.filter(d => d.isActive === true);

  if (activeDiscounts.length === 0 || cart.length === 0) {
    return {
      appliedDiscount: null,
      appliedDiscounts: [],
      discountAmount: 0,
      freeShipping: false,
      activeAutoDiscounts: [],
      allQualifiedDiscounts: [],
      nonStackableAppliedDiscount: null,
      nonStackableDiscountAmount: 0,
      stackableAppliedDiscounts: [],
      stackableDiscountAmount: 0
    };
  }

  const totalUnits = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

  const qualified: Array<{
    discount: StoreWideAutoDiscount;
    calculatedSavings: number;
    freeShippingGranted: boolean;
  }> = [];

  for (const discount of activeDiscounts) {
    // 1. Min spend threshold
    if (discount.minOrderSubtotal && discount.minOrderSubtotal > 0 && subtotal < discount.minOrderSubtotal) {
      continue;
    }

    // 2. Min item count
    if (discount.minItemCount && discount.minItemCount > 1 && totalUnits < discount.minItemCount) {
      continue;
    }

    // 3. Category qualification
    if (discount.requiredCategory && discount.requiredCategory !== 'all') {
      const targetCat = discount.requiredCategory.toLowerCase();
      let qualifyingUnits = 0;

      for (const item of cart) {
        const itemCat = String(item.category || item.product?.category || '').toLowerCase();
        const tags = (item.product?.tags || []).map(t => String(t).toLowerCase());
        const isMatch = itemCat.includes(targetCat) || tags.some(t => t.includes(targetCat));
        if (isMatch) {
          const qty = item.quantity || 1;
          qualifyingUnits += qty;
        }
      }

      if (discount.minItemCount && qualifyingUnits < discount.minItemCount) {
        continue;
      }
      if (qualifyingUnits === 0) {
        continue;
      }
    }

    // 4. Guild member requirement
    if (discount.requireGuildMember && !options?.isGuildMember) {
      continue;
    }

    // 5. First time customer requirement
    if (discount.firstTimeOnly && options?.isFirstTimeCustomer === false) {
      continue;
    }

    // 6. Single Item or Group Items Targeting Qualification
    let eligibleSubtotal = subtotal;
    if ((discount.targetType === 'single' || discount.targetType === 'group') && discount.targetProductIds && discount.targetProductIds.length > 0) {
      const allowedIdSet = new Set(discount.targetProductIds.map(id => String(id).toLowerCase()));
      let matchCount = 0;
      let matchSubtotal = 0;

      for (const item of cart) {
        const itemId = String((item as any).id ?? (item as any).productId ?? item.product?.id ?? '').toLowerCase();
        if (allowedIdSet.has(itemId)) {
          const qty = item.quantity || 1;
          const price = Number(item.selectedVariant?.price) || 24.99;
          matchCount += qty;
          matchSubtotal += qty * price;
        }
      }

      if (matchCount === 0) {
        continue; // Cart does not contain the required item(s) for this targeted promo
      }
      eligibleSubtotal = matchSubtotal;
    }

    // Calculate dollar savings
    let savings = 0;
    const baseAmount = (discount.targetType === 'single' || discount.targetType === 'group')
      ? eligibleSubtotal
      : subtotal;

    if (discount.discountType === 'percent') {
      savings = baseAmount * (Number(discount.discountValue) / 100);
    } else if (discount.discountType === 'flat') {
      savings = Math.min(baseAmount, Number(discount.discountValue));
    }

    qualified.push({
      discount,
      calculatedSavings: Math.max(0, Number(savings.toFixed(2))),
      freeShippingGranted: Boolean(discount.freeShipping)
    });
  }

  if (qualified.length === 0) {
    return {
      appliedDiscount: null,
      appliedDiscounts: [],
      discountAmount: 0,
      freeShipping: false,
      activeAutoDiscounts: activeDiscounts,
      allQualifiedDiscounts: [],
      nonStackableAppliedDiscount: null,
      nonStackableDiscountAmount: 0,
      stackableAppliedDiscounts: [],
      stackableDiscountAmount: 0
    };
  }

  // Sort by highest dollar savings; if tied, prefer one with free shipping
  qualified.sort((a, b) => {
    if (b.calculatedSavings !== a.calculatedSavings) {
      return b.calculatedSavings - a.calculatedSavings;
    }
    if (b.freeShippingGranted && !a.freeShippingGranted) return 1;
    if (!b.freeShippingGranted && a.freeShippingGranted) return -1;
    return 0;
  });

  // Partition into non-stackable (default) and explicitly stackable (`allowStacking: true`) promotions
  const nonStackableList = qualified.filter(q => !q.discount.allowStacking);
  const stackableList = qualified.filter(q => q.discount.allowStacking === true);

  // At most ONE non-stackable auto-discount can apply (the highest-saving one), plus any explicitly stackable ones
  const bestNonStackable = nonStackableList[0] || null;
  const chosenEntries = [
    ...(bestNonStackable ? [bestNonStackable] : []),
    ...stackableList
  ];

  const nonStackableDiscountAmount = bestNonStackable ? bestNonStackable.calculatedSavings : 0;
  const stackableDiscountAmount = Number(
    stackableList.reduce((sum, q) => sum + q.calculatedSavings, 0).toFixed(2)
  );
  const totalAutoDiscountAmount = Math.min(
    subtotal,
    Number((nonStackableDiscountAmount + stackableDiscountAmount).toFixed(2))
  );
  const anyFreeShipping = chosenEntries.some(q => q.freeShippingGranted);
  const appliedDiscounts = chosenEntries.map(q => q.discount);

  // Synthesize display discount when multiple stackable auto-discounts apply
  const primaryDiscount: StoreWideAutoDiscount | null = chosenEntries.length === 0
    ? null
    : chosenEntries.length === 1
      ? chosenEntries[0].discount
      : {
          ...chosenEntries[0].discount,
          name: chosenEntries.map(q => q.discount.name).join(' + '),
          badgeText: `${chosenEntries.length} Stacked Promos`
        };

  return {
    appliedDiscount: primaryDiscount,
    appliedDiscounts,
    discountAmount: totalAutoDiscountAmount,
    freeShipping: anyFreeShipping,
    activeAutoDiscounts: activeDiscounts,
    allQualifiedDiscounts: qualified,
    nonStackableAppliedDiscount: bestNonStackable ? bestNonStackable.discount : null,
    nonStackableDiscountAmount,
    stackableAppliedDiscounts: stackableList.map(q => q.discount),
    stackableDiscountAmount
  };
}
