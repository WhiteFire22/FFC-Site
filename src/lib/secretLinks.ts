import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  updateDoc, 
  increment 
} from 'firebase/firestore';
import { db } from './firebase';
import { SecretLink, Product } from '../types';
import { PageLayout } from '../data/defaultPages';

const LOCAL_STORAGE_KEY = 'fantasy_forge_secret_links';
const UNLOCKED_SESSION_KEY = 'fantasy_forge_unlocked_secret_tokens';

// Seed initial secret links so the user can immediately experience the feature
export const INITIAL_SECRET_LINKS: SecretLink[] = [
  {
    id: 'link-guild-vip',
    token: 'guild-vip-preview',
    title: 'Emerald Dragon Guild VIP Vault',
    description: 'Exclusive custom armor, mythic cloaks, and prototype reliquary options shared with the inner circle.',
    recipientType: 'group',
    recipientName: 'Emerald Dragon Council & Guild Officers',
    recipientEmail: 'officers@emeralddragon.realm',
    targetType: 'exclusive_collection',
    unlockedProductIds: [1, 2, 6],
    exclusiveOptionsNotes: 'Includes early access to bespoke Dragon-Scale silk linings, custom brass filigree clasps, and private party bulk sizing.',
    exclusivePerks: {
      discountPercent: 15,
      freeShipping: true,
      priorityForging: true,
      customGift: 'Forged Guild Signet Ring'
    },
    welcomeHeadline: 'Welcome to the Guild Inner Sanctum',
    welcomeMessage: 'Honor to you, Guild Officers. Explore the restricted vault armory and prototype ceremonial equipment forged exclusively for your high council.',
    bannerTheme: 'emerald_mystic',
    passcode: 'EMERALD2026',
    isActive: true,
    expiresAt: null,
    maxUses: 100,
    useCount: 14,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'link-branden-commission',
    token: 'lord-branden-bespoke',
    title: 'Lord Branden Private Armory Commission',
    description: 'Personalized secret item options and tailoring specifications created exclusively for Lord Branden.',
    recipientType: 'person',
    recipientName: 'Lord Branden Vance',
    recipientEmail: 'branden.vance@citadel.org',
    targetType: 'exclusive_item',
    targetProductId: 2,
    unlockedProductIds: [2],
    exclusiveOptionsNotes: 'Option A: Heavy 450gsm fire-spun fleece with custom House Vance heraldic crest embroidered in gold bullion thread.',
    exclusivePerks: {
      discountPercent: 20,
      freeShipping: true,
      priorityForging: true
    },
    welcomeHeadline: 'Greetings, Lord Branden Vance',
    welcomeMessage: 'Your custom forged options are prepared. Review the bespoke Dragon Ember specs and exclusive design ideas compiled for your approval.',
    bannerTheme: 'obsidian_gold',
    passcode: 'VANCE77',
    isActive: true,
    expiresAt: null,
    maxUses: 10,
    useCount: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export function getLocalSecretLinks(): SecretLink[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return INITIAL_SECRET_LINKS;
}

export function saveLocalSecretLinks(links: SecretLink[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(links));
  } catch (_) {}
}

/**
 * Subscribe to real-time secret links in Firestore with local fallback
 */
export function subscribeSecretLinks(callback: (links: SecretLink[]) => void): () => void {
  let isMounted = true;
  const initial = getLocalSecretLinks();
  callback(initial);

  try {
    const colRef = collection(db, 'secret_links');
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      if (!isMounted) return;
      if (!snapshot.empty) {
        const remoteLinks: SecretLink[] = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as SecretLink));
        saveLocalSecretLinks(remoteLinks);
        callback(remoteLinks);
      } else {
        // If collection is empty, check settings doc
        getDoc(doc(db, 'settings', 'secret_links')).then(sDoc => {
          if (sDoc.exists() && Array.isArray(sDoc.data()?.links)) {
            const list = sDoc.data()?.links as SecretLink[];
            saveLocalSecretLinks(list);
            callback(list);
          } else {
            callback(INITIAL_SECRET_LINKS);
          }
        }).catch(() => {
          callback(getLocalSecretLinks());
        });
      }
    }, (error) => {
      console.warn("Firestore secret_links listener error, falling back to local storage:", error);
      callback(getLocalSecretLinks());
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  } catch (err) {
    console.warn("Could not attach firestore listener for secret_links:", err);
    callback(getLocalSecretLinks());
    return () => {};
  }
}

/**
 * Recursively sanitize objects for Firestore to ensure zero `undefined` values are passed
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined || data === null) {
    return null as any;
  }
  if (Array.isArray(data)) {
    return data.map(item => sanitizeForFirestore(item)) as any;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [key, val] of Object.entries(data)) {
      if (val !== undefined) {
        clean[key] = sanitizeForFirestore(val);
      }
    }
    return clean as any;
  }
  return data;
}

/**
 * Save or update a secret link in Firestore and local storage
 */
export async function saveSecretLink(link: SecretLink): Promise<boolean> {
  const current = getLocalSecretLinks();
  const index = current.findIndex(l => l.id === link.id);
  let updated: SecretLink[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = { ...link, updatedAt: new Date().toISOString() };
  } else {
    updated = [{ ...link, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...current];
  }
  saveLocalSecretLinks(updated);

  try {
    const cleanDoc = sanitizeForFirestore(link);
    await setDoc(doc(db, 'secret_links', link.id), cleanDoc, { merge: true });
    // Also backup to settings/secret_links
    const cleanList = sanitizeForFirestore(updated);
    await setDoc(doc(db, 'settings', 'secret_links'), { links: cleanList, updatedAt: new Date().toISOString() }, { merge: true });
    return true;
  } catch (err) {
    console.error("Error saving secret link to Firestore:", err);
    return true; // Still succeeds locally
  }
}

/**
 * Delete a secret link
 */
export async function deleteSecretLink(linkId: string): Promise<boolean> {
  const current = getLocalSecretLinks();
  const filtered = current.filter(l => l.id !== linkId);
  saveLocalSecretLinks(filtered);

  try {
    await deleteDoc(doc(db, 'secret_links', linkId));
    const cleanList = sanitizeForFirestore(filtered);
    await setDoc(doc(db, 'settings', 'secret_links'), { links: cleanList, updatedAt: new Date().toISOString() }, { merge: true });
    return true;
  } catch (err) {
    console.error("Error deleting secret link from Firestore:", err);
    return true;
  }
}

/**
 * Record a visit / unlock usage on a secret link
 */
export async function recordSecretLinkUsage(linkId: string): Promise<void> {
  const current = getLocalSecretLinks();
  const idx = current.findIndex(l => l.id === linkId);
  if (idx >= 0) {
    current[idx].useCount = (current[idx].useCount || 0) + 1;
    saveLocalSecretLinks(current);
  }

  try {
    const ref = doc(db, 'secret_links', linkId);
    await updateDoc(ref, { useCount: increment(1) });
  } catch (_) {}
}

/**
 * Session storage helpers for unlocked tokens
 */
export function getUnlockedSessionTokens(): string[] {
  try {
    const raw = sessionStorage.getItem(UNLOCKED_SESSION_KEY) || localStorage.getItem(UNLOCKED_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveUnlockedSessionToken(token: string): void {
  try {
    const current = getUnlockedSessionTokens();
    const clean = token.trim().toLowerCase();
    if (!current.includes(clean)) {
      const updated = [...current, clean];
      sessionStorage.setItem(UNLOCKED_SESSION_KEY, JSON.stringify(updated));
      localStorage.setItem(UNLOCKED_SESSION_KEY, JSON.stringify(updated));
    }
  } catch (_) {}
}

export function removeUnlockedSessionToken(token: string): void {
  try {
    const current = getUnlockedSessionTokens();
    const clean = token.trim().toLowerCase();
    const updated = current.filter(t => t !== clean);
    sessionStorage.setItem(UNLOCKED_SESSION_KEY, JSON.stringify(updated));
    localStorage.setItem(UNLOCKED_SESSION_KEY, JSON.stringify(updated));
  } catch (_) {}
}

/**
 * Clean and extract secret tokens or passcodes from raw user input,
 * including pasted full URLs, query strings, or leading slashes.
 */
export function cleanSecretCandidate(candidate: string): string {
  if (!candidate) return '';
  let str = candidate.trim();
  // Strip outer quotes
  if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1).trim();
  }
  // Try extracting from full URL or query params
  try {
    if (str.includes('?') || str.startsWith('http://') || str.startsWith('https://')) {
      const parsedUrl = str.startsWith('http') ? new URL(str) : new URL(`https://dummy.fantasyforge.pro/${str.startsWith('?') ? '' : str}`);
      const val = parsedUrl.searchParams.get('secret') || 
                  parsedUrl.searchParams.get('token') || 
                  parsedUrl.searchParams.get('invite') || 
                  parsedUrl.searchParams.get('exclusive') || 
                  parsedUrl.searchParams.get('passcode') ||
                  parsedUrl.searchParams.get('key');
      if (val) return val.trim().toLowerCase();
    }
  } catch (_) {}

  // Regex extraction for ?secret=abc or secret=abc
  const paramMatch = str.match(/(?:secret|token|invite|exclusive|passcode|key)=([a-zA-Z0-9_-]+)/i);
  if (paramMatch && paramMatch[1]) {
    return paramMatch[1].trim().toLowerCase();
  }

  // Strip leading question marks or slashes
  str = str.replace(/^[/?#]+/, '').trim();
  return str.toLowerCase();
}

/**
 * Remove all unlocked session tokens associated with a given secret link
 */
export function removeUnlockedSessionTokensForLink(link: SecretLink): void {
  if (!link) return;
  if (link.token) removeUnlockedSessionToken(link.token);
  if (link.passcode) removeUnlockedSessionToken(link.passcode);
  if (link.id) removeUnlockedSessionToken(link.id);
}

/**
 * Validate a candidate token or passcode against known secret links
 */
export function validateSecretToken(candidate: string, allLinks: SecretLink[]): {
  valid: boolean;
  link?: SecretLink;
  error?: string;
} {
  if (!candidate || !candidate.trim()) {
    return { valid: false, error: 'Empty token or passcode' };
  }
  const clean = cleanSecretCandidate(candidate);
  const rawClean = candidate.trim().toLowerCase();

  const pool = Array.isArray(allLinks) && allLinks.length > 0 ? allLinks : getLocalSecretLinks();

  const match = pool.find(l => {
    if (!l) return false;
    const tok = (l.token || '').trim().toLowerCase();
    const pass = (l.passcode || '').trim().toLowerCase();
    const id = (l.id || '').trim().toLowerCase();
    return (
      (tok && (tok === clean || tok === rawClean)) ||
      (pass && (pass === clean || pass === rawClean)) ||
      (id && (id === clean || id === rawClean))
    );
  });

  if (!match) {
    return { valid: false, error: 'Secret Rune or Link not found in the Citadel archives' };
  }

  if (match.isActive === false) {
    return { valid: false, link: match, error: 'This exclusive secret link has been deactivated by the Guild' };
  }

  if (match.expiresAt && new Date(match.expiresAt).getTime() <= Date.now()) {
    return { valid: false, link: match, error: 'This exclusive secret link has expired' };
  }

  if (match.maxUses && typeof match.useCount === 'number' && match.useCount >= match.maxUses) {
    return { valid: false, link: match, error: 'This secret link has reached its maximum allowed entries' };
  }

  return { valid: true, link: match };
}

/**
 * Check if a product is selected for any active Secret Link or marked secret-only,
 * meaning it should be secluded/hidden from the regular main store page (similar to Seasonal items).
 */
export function isProductSecretItem(product: Product, allSecretLinks?: SecretLink[]): boolean {
  if (!product) return false;
  if (product.isSecretOnly) return true;

  const links = allSecretLinks && allSecretLinks.length > 0 ? allSecretLinks : getLocalSecretLinks();
  const prodIdStr = String(product.id || '').trim();

  for (const link of links) {
    if (link.isActive === false) continue;
    if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) continue;

    if (link.targetProductId && String(link.targetProductId).trim() === prodIdStr) {
      return true;
    }
    if (link.unlockedProductIds && link.unlockedProductIds.some(id => String(id).trim() === prodIdStr)) {
      return true;
    }
  }

  return false;
}

/**
 * Filter out secret link products from a list so only regular evergreen public items remain
 */
export function filterOutSecretProducts(products: Product[], allSecretLinks?: SecretLink[]): Product[] {
  if (!Array.isArray(products)) return [];
  return products.filter(p => !isProductSecretItem(p, allSecretLinks));
}

/**
 * Returns only the products chosen to show on a specific Secret Link's page
 */
export function getSecretLinkProducts(link: SecretLink, allProducts: Product[]): Product[] {
  if (!link || !Array.isArray(allProducts)) return [];

  const targetIds = new Set<string>();
  if (link.targetProductId) targetIds.add(String(link.targetProductId).trim());
  if (link.unlockedProductIds) {
    link.unlockedProductIds.forEach(id => targetIds.add(String(id).trim()));
  }

  return allProducts.filter(p => targetIds.has(String(p.id).trim()));
}

/**
 * Check if a product is exclusive/secret-only, and whether current user has unlocked it
 */
export function isProductExclusiveLocked(product: Product, unlockedLinks: SecretLink[]): boolean {
  if (!product.isSecretOnly) return false;
  
  // Check if any active unlocked link grants access to this product ID
  const unlockedProductIds = new Set<string>();
  unlockedLinks.forEach(link => {
    (link.unlockedProductIds || []).forEach(pid => unlockedProductIds.add(String(pid)));
    if (link.targetProductId) unlockedProductIds.add(String(link.targetProductId));
  });

  if (unlockedProductIds.has(String(product.id))) {
    return false; // Access granted!
  }

  return true; // Still locked!
}

/**
 * Check if a page is secret/locked
 */
export function isPageExclusiveLocked(page: PageLayout, unlockedLinks: SecretLink[]): boolean {
  if (!page.isSecret) return false;

  const unlockedPageIds = new Set<string>();
  unlockedLinks.forEach(link => {
    if (link.targetPageId) unlockedPageIds.add(link.targetPageId);
    if (link.targetPageSlug) unlockedPageIds.add(link.targetPageSlug);
    if (link.token) unlockedPageIds.add(link.token);
  });

  if (unlockedPageIds.has(page.id) || (page.slug && unlockedPageIds.has(page.slug))) {
    return false;
  }

  return true;
}

/**
 * Summary of all cumulative VIP perks granted by active unlocked secret links
 */
export interface ActiveSecretPerksSummary {
  discountPercent: number;
  freeShipping: boolean;
  priorityForging: boolean;
  customGifts: string[];
  activeLink: SecretLink | null;
  allActiveLinks: SecretLink[];
}

export function getActiveSecretLinkPerks(unlockedLinks: SecretLink[]): ActiveSecretPerksSummary {
  let discountPercent = 0;
  let freeShipping = false;
  let priorityForging = false;
  const customGifts: string[] = [];

  const validLinks = (unlockedLinks || []).filter(l => 
    l && l.isActive !== false &&
    (!l.expiresAt || new Date(l.expiresAt).getTime() > Date.now()) &&
    (!l.maxUses || (typeof l.useCount === 'number' && l.useCount < l.maxUses))
  );

  validLinks.forEach(link => {
    if (link.exclusivePerks?.discountPercent && link.exclusivePerks.discountPercent > discountPercent) {
      discountPercent = link.exclusivePerks.discountPercent;
    }
    if (link.exclusivePerks?.freeShipping) {
      freeShipping = true;
    }
    if (link.exclusivePerks?.priorityForging) {
      priorityForging = true;
    }
    if (link.exclusivePerks?.customGift && !customGifts.includes(link.exclusivePerks.customGift)) {
      customGifts.push(link.exclusivePerks.customGift);
    }
  });

  return {
    discountPercent,
    freeShipping,
    priorityForging,
    customGifts,
    activeLink: validLinks[0] || null,
    allActiveLinks: validLinks
  };
}

/**
 * Calculate the highest VIP discount unlocked by active secret links
 */
export function getActiveSecretDiscountPercent(unlockedLinks: SecretLink[]): number {
  return getActiveSecretLinkPerks(unlockedLinks).discountPercent;
}

/**
 * Randomize memorable fantasy secret rune tokens
 */
export function generateRandomSecretToken(): string {
  const prefixes = ['vault', 'sanctum', 'dragon', 'ember', 'guild', 'mythic', 'arcane', 'shadow', 'obsidian', 'iron'];
  const suffixes = ['crest', 'blade', 'sigil', 'rune', 'cipher', 'cache', 'order', 'circle', 'scroll', 'key'];
  const randPrefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const randSuffix = suffixes[Math.floor(Math.random() * suffixes.length)];
  const randNum = Math.floor(100 + Math.random() * 900);
  return `${randPrefix}-${randSuffix}-${randNum}`;
}
