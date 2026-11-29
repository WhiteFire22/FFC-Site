/**
 * Product Views Tracking and Analytics Service
 * Provides realistic deterministic view metrics for all items, 
 * plus live session/local incrementing when items are viewed.
 */

const VIEWS_STORAGE_KEY = 'fantasy_forge_product_views_v1';

function getStoredViews(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(VIEWS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStoredViews(data: Record<string, number>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(VIEWS_STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('Failed to save product views:', err);
  }
}

/**
 * Deterministic baseline view count generator based on product ID & name
 * Generates engaging, authentic-looking counts (e.g. 150 - 950 views)
 */
function getBaselineViews(productId: string | number, productName?: string): number {
  const seedStr = `${String(productId).trim()}_${(productName || '').trim().toLowerCase()}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash << 5) - hash + seedStr.charCodeAt(i);
    hash |= 0;
  }
  const positive = Math.abs(hash);
  // Base between 180 and 960 views
  const base = 180 + (positive % 780);

  // Bonus for popular keywords (hoodies, cloaks, d20, dragons, jackets, backpacks)
  const nameLower = (productName || '').toLowerCase();
  let keywordBonus = 0;
  if (nameLower.includes('dragon') || nameLower.includes('d20') || nameLower.includes('legendary')) keywordBonus += 240;
  if (nameLower.includes('hoodie') || nameLower.includes('sweatshirt')) keywordBonus += 180;
  if (nameLower.includes('cloak') || nameLower.includes('armor') || nameLower.includes('ring')) keywordBonus += 150;
  if (nameLower.includes('tote') || nameLower.includes('mug')) keywordBonus += 90;

  return base + keywordBonus;
}

/**
 * Get total view count for a product (baseline + tracked increments)
 */
export function getProductViewCount(productId: string | number, productName?: string): number {
  const idStr = String(productId).trim();
  const baseline = getBaselineViews(productId, productName);
  const stored = getStoredViews();
  const increments = stored[idStr] || 0;
  return baseline + increments;
}

/**
 * Increment view count for a product
 */
export function incrementProductView(productId: string | number): void {
  const idStr = String(productId).trim();
  const stored = getStoredViews();
  stored[idStr] = (stored[idStr] || 0) + 1;
  saveStoredViews(stored);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('product-views-updated', { detail: { productId: idStr } }));
  }
}

/**
 * Subscribe to product view count updates
 */
export function subscribeProductViews(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleUpdate = () => callback();
  window.addEventListener('product-views-updated', handleUpdate);
  window.addEventListener('storage', handleUpdate);

  return () => {
    window.removeEventListener('product-views-updated', handleUpdate);
    window.removeEventListener('storage', handleUpdate);
  };
}
