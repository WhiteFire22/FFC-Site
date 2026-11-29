import { db } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { CartItem } from '../types';

export const LOCAL_CART_STORAGE_KEY = 'fantasy_forge_active_bag_cache';
export const CART_LAST_SYNC_KEY = 'fantasy_forge_cart_last_synced';
export const LOCAL_CART_OWNER_KEY = 'fantasy_forge_cart_owner_uid';

/**
 * Generate a unique compound identifier for cart items to match across devices
 */
export function getCartItemKey(item: CartItem): string {
  const baseId = item.id ? String(item.id) : 'custom';
  const variantId = item.selectedVariant?.id ? String(item.selectedVariant.id) : '';
  const size = item.selectedVariant?.size ? String(item.selectedVariant.size).trim().toLowerCase() : '';
  const color = item.selectedVariant?.color ? String(item.selectedVariant?.color).trim().toLowerCase() : '';
  const custom = item.customDesignChoice ? String(item.customDesignChoice).trim().toLowerCase() : '';
  return `${baseId}_v${variantId}_s${size}_c${color}_${custom}`;
}

/**
 * Deduplicate a single cart array by item key without summing duplicate entries
 */
export function deduplicateCart(items: CartItem[]): CartItem[] {
  if (!Array.isArray(items)) return [];
  const map = new Map<string, CartItem>();
  for (const item of items) {
    if (!item || typeof item !== 'object' || !item.name) continue;
    const key = getCartItemKey(item);
    const qty = Math.min(99, Math.max(1, Number(item.quantity) || 1));
    map.set(key, { ...item, quantity: qty });
  }
  return Array.from(map.values());
}

/**
 * Load cart from local device storage (0ms instant cache-first load)
 */
export function getLocalCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return deduplicateCart(parsed);
    }
  } catch (err) {
    console.warn('[CartSync] Failed to read local cart cache:', err);
  }
  return [];
}

/**
 * Get the user UID that currently owns the local cart cache
 */
export function getLocalCartOwner(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(LOCAL_CART_OWNER_KEY);
  } catch {
    return null;
  }
}

/**
 * Set the user UID that owns the local cart cache
 */
export function setLocalCartOwner(userId: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      localStorage.setItem(LOCAL_CART_OWNER_KEY, userId);
    } else {
      localStorage.removeItem(LOCAL_CART_OWNER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Save cart to local device storage immediately
 */
export function saveLocalCart(cart: CartItem[], userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanCart = deduplicateCart(cart);
    localStorage.setItem(LOCAL_CART_STORAGE_KEY, JSON.stringify(cleanCart));
    localStorage.setItem(CART_LAST_SYNC_KEY, new Date().toISOString());
    if (userId) {
      localStorage.setItem(LOCAL_CART_OWNER_KEY, userId);
    }
  } catch (err) {
    console.warn('[CartSync] Failed to write local cart cache:', err);
  }
}

/**
 * Reconcile local device cart items with cloud account cart items.
 * Never sums quantities of matching items (which previously caused quantities to double on page refresh).
 * - If the local cart already belongs to this signed-in user, local state takes precedence.
 * - If merging a guest cart on initial sign-in, unique items from both are preserved and matching items keep the local quantity.
 */
export function mergeCarts(
  localCart: CartItem[],
  cloudCart: CartItem[],
  isSameUserOwner: boolean = false
): CartItem[] {
  const cleanLocal = deduplicateCart(localCart);
  const cleanCloud = deduplicateCart(cloudCart);

  // If this browser's local cart is already owned by the current user, local state is authoritative
  if (isSameUserOwner) {
    return cleanLocal.length > 0 ? cleanLocal : cleanCloud;
  }

  if (cleanLocal.length === 0) return cleanCloud;
  if (cleanCloud.length === 0) return cleanLocal;

  const mergedMap = new Map<string, CartItem>();

  // 1. Seed with cloud items first
  for (const item of cleanCloud) {
    const key = getCartItemKey(item);
    mergedMap.set(key, item);
  }

  // 2. Overlay local items (keep local quantity instead of adding existing + local)
  for (const item of cleanLocal) {
    const key = getCartItemKey(item);
    mergedMap.set(key, item);
  }

  return Array.from(mergedMap.values());
}

/**
 * Fetch cart from Firestore user profile
 */
export async function fetchCloudCart(userId: string): Promise<CartItem[] | null> {
  if (!userId) return null;
  try {
    const userDocRef = doc(db, 'users', userId);
    const snap = await getDoc(userDocRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data.cart)) {
        return deduplicateCart(data.cart);
      }
    }
  } catch (err) {
    console.warn('[CartSync] Failed fetching cloud cart from Firestore:', err);
  }
  return null;
}

/**
 * Save cart to Firestore user profile
 */
export async function saveCloudCart(userId: string, cart: CartItem[]): Promise<boolean> {
  if (!userId) return false;
  try {
    const cleanCart = deduplicateCart(cart);
    const userDocRef = doc(db, 'users', userId);
    await setDoc(userDocRef, {
      cart: cleanCart,
      cartUpdatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (err) {
    console.warn('[CartSync] Failed saving cloud cart to Firestore:', err);
    return false;
  }
}

// Internal debounce timer for cloud synchronization
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Debounced background synchronization to save active cart to Firestore
 */
export function debounceSyncCartWithCloud(userId: string | undefined | null, cart: CartItem[], delayMs: number = 800) {
  // Always update local device cache immediately
  saveLocalCart(cart, userId);

  if (!userId) return;

  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }

  debounceTimer = setTimeout(async () => {
    await saveCloudCart(userId, cart);
  }, delayMs);
}
