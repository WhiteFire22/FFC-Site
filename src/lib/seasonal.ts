import { SeasonalTheme, ThemedProductItem, ThemedVaultConfig, Product, ProductVariant } from '../types';
import { db, handleFirestoreError, OperationType, sanitizeFirestorePayload, isQuotaExceededError } from './firebase';
import { collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc, query, where, orderBy } from 'firebase/firestore';
import { HALLOWEEN_REAL_PRODUCTS } from './seasonalRealProducts';
import { getColorHex } from '../utils/variantUtils';
import { getCustomProductImages } from './productCustomImages';
export {
  slugifyVaultSegment,
  getThemedItemShortKey,
  getThemedItemSlug,
  getThemedItemPath,
  getThemedItemAbsoluteUrl,
  parseThemedVaultPath,
  findThemedItemByPath
} from '../utils/themedVaultUrls';

/**
 * Synchronizes variant prices when a product price is adjusted.
 * If some variants had a surcharge (like 2XL being +$2 or +$3), preserves that delta.
 */
export function applyItemPriceToVariants(variants: ProductVariant[], itemPrice: number | string): ProductVariant[] {
  if (!variants || variants.length === 0) return [];
  const targetPriceNum = Number(itemPrice);
  if (isNaN(targetPriceNum) || targetPriceNum <= 0) return variants;

  const numericPrices = variants
    .map(v => Number(v.price))
    .filter(p => !isNaN(p) && p > 0);
  const minBase = numericPrices.length > 0 ? Math.min(...numericPrices) : targetPriceNum;

  return variants.map(v => {
    const rawPrice = Number(v.price);
    const surcharge = (!isNaN(rawPrice) && rawPrice > minBase) ? (rawPrice - minBase) : 0;
    const finalPrice = (targetPriceNum + surcharge).toFixed(2);
    return {
      ...v,
      price: finalPrice
    };
  });
}

export function cleanCustomerFacingText(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/(?:Gelato|Printful|Printify|Workshop\s+Studio)\s+Premium\s+Sync\s*•?\s*/gi, '')
    .replace(/powered\s+directly\s+by\s+(?:Gelato|Printful|Printify|Workshop\s+Studio|POD)\.?/gi, 'crafted with premium quality materials.')
    .replace(/\b(?:Gelato|Printful|Printify|Workshop\s+Studio)\b/gi, 'Vault Edition')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Enriches a themed product item with authentic Printful variants, real colors,
 * color hex codes, preview images, and store retail pricing.
 */
export function enrichThemedProductItem(p: ThemedProductItem, catalogProducts: Product[] = []): ThemedProductItem {
  if (!p) return p;

  const syncId = p.printfulSyncProductId || (typeof p.id === 'string' ? p.id.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/)?.[1] : null);
  const cleanSubtitle = cleanCustomerFacingText(p.subtitle);
  const cleanDescription = cleanCustomerFacingText(p.description);

  // Respect explicit user-set price (including 27.99!); only fall back if missing/invalid
  const hasValidItemPrice = p.price !== undefined && p.price !== null && String(p.price).trim() !== '' && !isNaN(Number(p.price));

  // Check if thumbnail_url is an expired or problematic AWS S3 signed URL
  const isExpiredAwsUrl = typeof p.thumbnail_url === 'string' && 
    (p.thumbnail_url.includes('amazonaws.com') && p.thumbnail_url.includes('X-Amz-Expires'));

  // 1. Try matching from catalogProducts (store catalog - authentic user-selected items)
  if (catalogProducts && catalogProducts.length > 0) {
    const pNameNorm = (p.name || '').toLowerCase().trim();
    const catMatch = catalogProducts.find(cp => 
      (syncId && (String(cp.id) === String(syncId) || String((cp as any).printfulSyncProductId) === String(syncId))) ||
      String(cp.id) === String(p.id) ||
      (cp.name && pNameNorm && cp.name.toLowerCase().trim() === pNameNorm)
    );
    if (catMatch && catMatch.variants && catMatch.variants.length > 0) {
      const storeRetailPrice = catMatch.retail_price || catMatch.price || catMatch.startingPrice;
      const activePrice = hasValidItemPrice ? String(p.price) : String(storeRetailPrice || '27.99');
      const validThumb = (!isExpiredAwsUrl && p.thumbnail_url) ? p.thumbnail_url : (catMatch.thumbnail_url || p.thumbnail_url);
      return {
        ...p,
        subtitle: cleanSubtitle,
        description: cleanDescription,
        price: activePrice,
        originalPrice: p.originalPrice || undefined,
        thumbnail_url: validThumb,
        variants: applyItemPriceToVariants(catMatch.variants, activePrice)
      };
    }
  }

  // 2. Try matching from HALLOWEEN_REAL_PRODUCTS (authentic products with rich variants & colors)
  const pNameNorm = (p.name || '').toLowerCase().trim();
  const realProd = HALLOWEEN_REAL_PRODUCTS.find(rp => 
    (syncId && String(rp.printfulSyncProductId) === String(syncId)) ||
    (syncId && String(rp.id).includes(`-${String(syncId)}-`)) ||
    String(rp.id) === String(p.id) ||
    (rp.name && pNameNorm && rp.name.toLowerCase().trim() === pNameNorm)
  );

  if (realProd && realProd.variants && realProd.variants.length > 0) {
    const activePrice = hasValidItemPrice ? String(p.price) : String(realProd.price || '27.99');
    const validThumb = (!isExpiredAwsUrl && p.thumbnail_url) ? p.thumbnail_url : (realProd.thumbnail_url || p.thumbnail_url);
    const pColorCount = new Set((p.variants || []).map(v => v.color).filter(c => c && c.toLowerCase() !== 'default')).size;
    const realColorCount = new Set((realProd.variants || []).map(v => v.color).filter(c => c && c.toLowerCase() !== 'default')).size;
    const variantsToUse = (realColorCount > pColorCount || !p.variants || p.variants.length === 0) ? realProd.variants : p.variants;

    return {
      ...p,
      subtitle: cleanSubtitle,
      description: cleanDescription,
      price: activePrice,
      originalPrice: p.originalPrice || undefined,
      thumbnail_url: validThumb,
      variants: applyItemPriceToVariants(variantsToUse, activePrice)
    };
  }

  // 3. If item already has rich colors, ensure active price is applied
  const hasRichColors = p.variants && p.variants.length > 0 && p.variants.some(v => v.color && v.color.toLowerCase() !== 'default');
  if (hasRichColors && hasValidItemPrice) {
    const validThumb = (!isExpiredAwsUrl && p.thumbnail_url) 
      ? p.thumbnail_url 
      : (p.variants?.find(v => v.image_url && !v.image_url.includes('amazonaws.com'))?.image_url || p.thumbnail_url);
    return {
      ...p,
      subtitle: cleanSubtitle,
      description: cleanDescription,
      thumbnail_url: validThumb,
      variants: applyItemPriceToVariants(p.variants || [], p.price)
    };
  }

  // Fallback: apply price to existing variants
  const validThumb = (!isExpiredAwsUrl && p.thumbnail_url) 
    ? p.thumbnail_url 
    : (p.variants?.find(v => v.image_url && !v.image_url.includes('amazonaws.com'))?.image_url || p.thumbnail_url);
  return {
    ...p,
    subtitle: cleanSubtitle,
    description: cleanDescription,
    thumbnail_url: validThumb,
    variants: hasValidItemPrice ? applyItemPriceToVariants(p.variants || [], p.price) : (p.variants || [])
  };
}

export const DEFAULT_THEMED_VAULT_CONFIG: ThemedVaultConfig = {
  isEnabled: true,
  displayMode: 'upcoming_only', // Default to showing only the next upcoming holiday drop
  activeHolidayId: 'halloween', // Default upcoming holiday
  showInNavbar: true,
  showInCatalogBanner: true,
  customVaultTitle: 'Themed Vault',
  autoSelectNextUpcoming: false,
  hideSeasonalFromMainShop: true, // Default: Event items are limited-time only and secluded from regular Shop
  showEventPromo: true,
};

export const DEFAULT_SEASONAL_THEMES: SeasonalTheme[] = [
  {
    id: 'halloween',
    name: 'Spooky Hallows & Haunts',
    category: 'halloween',
    tagline: 'Limited-run cursed artifacts, glowing jack-o\'-lantern tees & tavern potion mugs',
    description: 'When the twin moons align and shadows creep across the forge, our seasonal artisans unveil forbidden artifacts, dark wizard hoodies, and trick-or-treat gear for your spooky guild quests.',
    bannerImageUrl: 'https://images.unsplash.com/photo-1508361001413-7a9dca21d08a?w=1920&auto=format&fit=crop&q=85',
    accentColor: '#EA580C', // vibrant pumpkin orange
    secondaryColor: '#7C3AED', // mystical witch violet
    badgeText: '🎃 Spooky Drop',
    iconName: 'Ghost',
    discountCode: 'SPOOKY20',
    discountPercent: 20,
    isActive: true,
    isFeatured: true,
    exclusiveOnly: true,
    startDate: '2026-09-15',
    endDate: '2026-11-05',
    order: 1,
    standaloneProducts: HALLOWEEN_REAL_PRODUCTS
  },
  {
    id: 'thanksgiving',
    name: 'Autumn Harvest & Tavern Feast',
    category: 'thanksgiving',
    tagline: 'Warm earth tones, festive tavern flagon apparel, and thankful gathering gear',
    description: 'Celebrate the bounty of the harvest and gather with your guildmates around the tavern hearth. Our warm autumnal line honors fellowship, warm hearthfires, and cozy feasts.',
    bannerImageUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=1920&auto=format&fit=crop&q=85',
    accentColor: '#D97706', // amber gold
    secondaryColor: '#78350F', // rich warm roasted oak
    badgeText: '🦃 Harvest Feast',
    iconName: 'Wheat',
    discountCode: 'FEAST15',
    discountPercent: 15,
    isActive: true,
    isFeatured: false,
    exclusiveOnly: true,
    startDate: '2026-10-25',
    endDate: '2026-11-30',
    order: 2,
    standaloneProducts: [
      {
        id: 'thx-001',
        themeId: 'thanksgiving',
        name: 'Tavern Harvest Feast Heavyweight Sweatshirt',
        subtitle: 'Warm roasted amber fleece with vintage guild crest',
        description: 'Nothing beats gathering with your party in a warm, plush crewneck. Brushed fleece lining keeps you toasty throughout Thanksgiving dinner and family game night.',
        price: '42.99',
        originalPrice: '49.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=1200&auto=format&fit=crop&q=85',
        category: 'Hoodies & Sweats',
        badge: '🍂 Autumn Warmth',
        isExclusive: true,
        emberBonus: 85,
        inStock: true,
        variants: [
          // Burnt Amber
          { id: 'thx-001-ba-s', name: 'Burnt Amber / S', size: 'S', color: 'Burnt Amber', color_code: '#D97706', price: '42.99' },
          { id: 'thx-001-ba-m', name: 'Burnt Amber / M', size: 'M', color: 'Burnt Amber', color_code: '#D97706', price: '42.99' },
          { id: 'thx-001-ba-l', name: 'Burnt Amber / L', size: 'L', color: 'Burnt Amber', color_code: '#D97706', price: '42.99' },
          { id: 'thx-001-ba-xl', name: 'Burnt Amber / XL', size: 'XL', color: 'Burnt Amber', color_code: '#D97706', price: '42.99' },
          { id: 'thx-001-ba-2xl', name: 'Burnt Amber / 2XL', size: '2XL', color: 'Burnt Amber', color_code: '#D97706', price: '45.99' },
          // Roasted Oak
          { id: 'thx-001-ro-s', name: 'Roasted Oak / S', size: 'S', color: 'Roasted Oak', color_code: '#78350F', price: '42.99' },
          { id: 'thx-001-ro-m', name: 'Roasted Oak / M', size: 'M', color: 'Roasted Oak', color_code: '#78350F', price: '42.99' },
          { id: 'thx-001-ro-l', name: 'Roasted Oak / L', size: 'L', color: 'Roasted Oak', color_code: '#78350F', price: '42.99' },
          { id: 'thx-001-ro-xl', name: 'Roasted Oak / XL', size: 'XL', color: 'Roasted Oak', color_code: '#78350F', price: '42.99' },
          // Harvest Forest
          { id: 'thx-001-hf-m', name: 'Harvest Forest / M', size: 'M', color: 'Harvest Forest', color_code: '#166534', price: '42.99' },
          { id: 'thx-001-hf-l', name: 'Harvest Forest / L', size: 'L', color: 'Harvest Forest', color_code: '#166534', price: '42.99' },
          { id: 'thx-001-hf-xl', name: 'Harvest Forest / XL', size: 'XL', color: 'Harvest Forest', color_code: '#166534', price: '42.99' }
        ]
      },
      {
        id: 'thx-002',
        themeId: 'thanksgiving',
        name: 'Grateful Halfling Spiced Cider Mug',
        subtitle: 'Heavy stoneware ceramic flagon with harvest apple wreath',
        description: 'Generous 15oz stoneware vessel crafted for mulled cider, spiced cocoa, and hearty coffee. A cherished addition to your holiday table.',
        price: '17.99',
        originalPrice: '21.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=1200&auto=format&fit=crop&q=85',
        category: 'Loot & Mugs',
        badge: '☕ Feast Table Essential',
        isExclusive: true,
        emberBonus: 35,
        inStock: true,
        variants: [
          { id: 'thx-002-ss', name: '15oz Stoneware Sand', size: '15oz', color: 'Stoneware Sand', color_code: '#D6D3D1', price: '17.99' },
          { id: 'thx-002-sg', name: '15oz Stoneware Grey', size: '15oz', color: 'Stoneware Grey', color_code: '#78716C', price: '17.99' }
        ]
      },
      {
        id: 'thx-003',
        themeId: 'thanksgiving',
        name: 'Harvest Moon Alchemist Raglan Long Sleeve',
        subtitle: 'Vintage heather two-tone long sleeve with gold foil runes',
        description: 'Super soft tri-blend fabric with contrast sleeves. High durability and effortless breathability for cool autumn afternoons.',
        price: '29.99',
        originalPrice: '35.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1200&auto=format&fit=crop&q=85',
        category: 'Tees & Tops',
        badge: '🌾 Harvest Special',
        isExclusive: true,
        emberBonus: 50,
        inStock: true,
        variants: [
          // Heather Autumn
          { id: 'thx-003-ha-s', name: 'Heather Autumn / S', size: 'S', color: 'Heather Autumn', color_code: '#B45309', price: '29.99' },
          { id: 'thx-003-ha-m', name: 'Heather Autumn / M', size: 'M', color: 'Heather Autumn', color_code: '#B45309', price: '29.99' },
          { id: 'thx-003-ha-l', name: 'Heather Autumn / L', size: 'L', color: 'Heather Autumn', color_code: '#B45309', price: '29.99' },
          { id: 'thx-003-ha-xl', name: 'Heather Autumn / XL', size: 'XL', color: 'Heather Autumn', color_code: '#B45309', price: '29.99' },
          { id: 'thx-003-ha-2xl', name: 'Heather Autumn / 2XL', size: '2XL', color: 'Heather Autumn', color_code: '#B45309', price: '31.99' },
          // Vintage Sand
          { id: 'thx-003-vs-s', name: 'Vintage Sand / S', size: 'S', color: 'Vintage Sand', color_code: '#D4B996', price: '29.99' },
          { id: 'thx-003-vs-m', name: 'Vintage Sand / M', size: 'M', color: 'Vintage Sand', color_code: '#D4B996', price: '29.99' },
          { id: 'thx-003-vs-l', name: 'Vintage Sand / L', size: 'L', color: 'Vintage Sand', color_code: '#D4B996', price: '29.99' },
          { id: 'thx-003-vs-xl', name: 'Vintage Sand / XL', size: 'XL', color: 'Vintage Sand', color_code: '#D4B996', price: '29.99' },
          // Tavern Navy
          { id: 'thx-003-tn-s', name: 'Tavern Navy / S', size: 'S', color: 'Tavern Navy', color_code: '#1E3A8A', price: '29.99' },
          { id: 'thx-003-tn-m', name: 'Tavern Navy / M', size: 'M', color: 'Tavern Navy', color_code: '#1E3A8A', price: '29.99' },
          { id: 'thx-003-tn-l', name: 'Tavern Navy / L', size: 'L', color: 'Tavern Navy', color_code: '#1E3A8A', price: '29.99' }
        ]
      }
    ]
  },
  {
    id: 'christmas',
    name: 'Winter Solstice & Festive Yule',
    category: 'christmas',
    tagline: 'Legendary tavern holiday sweater prints, cozy blizzard hoodies & stocking stuffers',
    description: 'As snow blankets the realm and tavern lanterns glow in the cold, unwrap our festive holiday collection featuring cozy wool-touch tees, holiday wizard caps, and gift-ready treasures.',
    bannerImageUrl: 'https://images.unsplash.com/photo-1543258103-a62bd9669e7b?w=1920&auto=format&fit=crop&q=85',
    accentColor: '#DC2626', // festive crimson
    secondaryColor: '#16A34A', // pine evergreen
    badgeText: '🎄 Holiday Drop',
    iconName: 'Gift',
    discountCode: 'YULETIDE25',
    discountPercent: 25,
    isActive: true,
    isFeatured: false,
    exclusiveOnly: true,
    startDate: '2026-11-15',
    endDate: '2026-12-31',
    order: 3,
    standaloneProducts: [
      {
        id: 'xmas-001',
        themeId: 'christmas',
        name: 'Legendary Ugly Tavern Sweater Knit Tee',
        subtitle: 'Pixel-knit 8-bit dragon & d20 dice holiday pattern',
        description: 'Win every holiday party and tavern celebration! Features an intricate faux-knit pattern of baby dragons, candy canes, broadswords, and 20-sided dice printed in ultra-crisp vibrant detail.',
        price: '27.99',
        originalPrice: '34.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=1200&auto=format&fit=crop&q=85',
        category: 'Tees & Tops',
        badge: '🎄 Holiday Party Must-Have',
        isExclusive: true,
        emberBonus: 75,
        inStock: true,
        variants: [
          // Festive Red
          { id: 'xmas-001-fr-s', name: 'Festive Red / S', size: 'S', color: 'Festive Red', color_code: '#DC2626', price: '27.99' },
          { id: 'xmas-001-fr-m', name: 'Festive Red / M', size: 'M', color: 'Festive Red', color_code: '#DC2626', price: '27.99' },
          { id: 'xmas-001-fr-l', name: 'Festive Red / L', size: 'L', color: 'Festive Red', color_code: '#DC2626', price: '27.99' },
          { id: 'xmas-001-fr-xl', name: 'Festive Red / XL', size: 'XL', color: 'Festive Red', color_code: '#DC2626', price: '27.99' },
          { id: 'xmas-001-fr-2xl', name: 'Festive Red / 2XL', size: '2XL', color: 'Festive Red', color_code: '#DC2626', price: '29.99' },
          // Evergreen Pine
          { id: 'xmas-001-ep-s', name: 'Evergreen Pine / S', size: 'S', color: 'Evergreen Pine', color_code: '#166534', price: '27.99' },
          { id: 'xmas-001-ep-m', name: 'Evergreen Pine / M', size: 'M', color: 'Evergreen Pine', color_code: '#166534', price: '27.99' },
          { id: 'xmas-001-ep-l', name: 'Evergreen Pine / L', size: 'L', color: 'Evergreen Pine', color_code: '#166534', price: '27.99' },
          { id: 'xmas-001-ep-xl', name: 'Evergreen Pine / XL', size: 'XL', color: 'Evergreen Pine', color_code: '#166534', price: '27.99' },
          { id: 'xmas-001-ep-2xl', name: 'Evergreen Pine / 2XL', size: '2XL', color: 'Evergreen Pine', color_code: '#166534', price: '29.99' },
          // Snow White
          { id: 'xmas-001-sw-s', name: 'Snow White / S', size: 'S', color: 'Snow White', color_code: '#FFFFFF', price: '27.99' },
          { id: 'xmas-001-sw-m', name: 'Snow White / M', size: 'M', color: 'Snow White', color_code: '#FFFFFF', price: '27.99' },
          { id: 'xmas-001-sw-l', name: 'Snow White / L', size: 'L', color: 'Snow White', color_code: '#FFFFFF', price: '27.99' },
          { id: 'xmas-001-sw-xl', name: 'Snow White / XL', size: 'XL', color: 'Snow White', color_code: '#FFFFFF', price: '27.99' },
          // Midnight Charcoal
          { id: 'xmas-001-mc-s', name: 'Midnight Charcoal / S', size: 'S', color: 'Midnight Charcoal', color_code: '#27272A', price: '27.99' },
          { id: 'xmas-001-mc-m', name: 'Midnight Charcoal / M', size: 'M', color: 'Midnight Charcoal', color_code: '#27272A', price: '27.99' },
          { id: 'xmas-001-mc-l', name: 'Midnight Charcoal / L', size: 'L', color: 'Midnight Charcoal', color_code: '#27272A', price: '27.99' },
          { id: 'xmas-001-mc-xl', name: 'Midnight Charcoal / XL', size: 'XL', color: 'Midnight Charcoal', color_code: '#27272A', price: '27.99' }
        ]
      },
      {
        id: 'xmas-002',
        themeId: 'christmas',
        name: 'Santa Wizard Blizzard Mountain Hoodie',
        subtitle: 'Heavy 380 GSM sherpa-lined winter defense hoodie',
        description: 'Equip your party with frost resistance +10. Lined with ultra-soft plush cloud sherpa, ribbed cuffs, and dual fleece hand-warmer pockets.',
        price: '49.99',
        originalPrice: '59.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=1200&auto=format&fit=crop&q=85',
        category: 'Hoodies & Sweats',
        badge: '❄️ Frost Defense +10',
        isExclusive: true,
        emberBonus: 120,
        inStock: true,
        variants: [
          // Evergreen Forest
          { id: 'xmas-002-ef-s', name: 'Evergreen Forest / S', size: 'S', color: 'Evergreen Forest', color_code: '#15803D', price: '49.99' },
          { id: 'xmas-002-ef-m', name: 'Evergreen Forest / M', size: 'M', color: 'Evergreen Forest', color_code: '#15803D', price: '49.99' },
          { id: 'xmas-002-ef-l', name: 'Evergreen Forest / L', size: 'L', color: 'Evergreen Forest', color_code: '#15803D', price: '49.99' },
          { id: 'xmas-002-ef-xl', name: 'Evergreen Forest / XL', size: 'XL', color: 'Evergreen Forest', color_code: '#15803D', price: '49.99' },
          { id: 'xmas-002-ef-2xl', name: 'Evergreen Forest / 2XL', size: '2XL', color: 'Evergreen Forest', color_code: '#15803D', price: '52.99' },
          // Crimson Frost
          { id: 'xmas-002-cf-s', name: 'Crimson Frost / S', size: 'S', color: 'Crimson Frost', color_code: '#B91C1C', price: '49.99' },
          { id: 'xmas-002-cf-m', name: 'Crimson Frost / M', size: 'M', color: 'Crimson Frost', color_code: '#B91C1C', price: '49.99' },
          { id: 'xmas-002-cf-l', name: 'Crimson Frost / L', size: 'L', color: 'Crimson Frost', color_code: '#B91C1C', price: '49.99' },
          { id: 'xmas-002-cf-xl', name: 'Crimson Frost / XL', size: 'XL', color: 'Crimson Frost', color_code: '#B91C1C', price: '49.99' },
          // Blizzard Heather
          { id: 'xmas-002-bh-s', name: 'Blizzard Heather / S', size: 'S', color: 'Blizzard Heather', color_code: '#CBD5E1', price: '49.99' },
          { id: 'xmas-002-bh-m', name: 'Blizzard Heather / M', size: 'M', color: 'Blizzard Heather', color_code: '#CBD5E1', price: '49.99' },
          { id: 'xmas-002-bh-l', name: 'Blizzard Heather / L', size: 'L', color: 'Blizzard Heather', color_code: '#CBD5E1', price: '49.99' },
          { id: 'xmas-002-bh-xl', name: 'Blizzard Heather / XL', size: 'XL', color: 'Blizzard Heather', color_code: '#CBD5E1', price: '49.99' }
        ]
      },
      {
        id: 'xmas-003',
        themeId: 'christmas',
        name: 'Enchanted Snowman Baby Halfling Onesie',
        subtitle: '100% organic combed cotton with easy-snap diaper access',
        description: 'Keep your littlest guild initiate warm and smiling. Adorable baby snowman with a wizard wand and tiny knit scarf.',
        price: '21.99',
        originalPrice: '26.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=1200&auto=format&fit=crop&q=85',
        category: 'Baby & Halfling',
        badge: '👶 Pure Organic Softness',
        isExclusive: true,
        emberBonus: 40,
        inStock: true,
        variants: [
          // Snow White
          { id: 'xmas-003-sw-03', name: 'Snow White / 0-3M', size: '0-3M', color: 'Snow White', color_code: '#FFFFFF', price: '21.99' },
          { id: 'xmas-003-sw-36', name: 'Snow White / 3-6M', size: '3-6M', color: 'Snow White', color_code: '#FFFFFF', price: '21.99' },
          { id: 'xmas-003-sw-612', name: 'Snow White / 6-12M', size: '6-12M', color: 'Snow White', color_code: '#FFFFFF', price: '21.99' },
          // Festive Red
          { id: 'xmas-003-fr-03', name: 'Festive Red / 0-3M', size: '0-3M', color: 'Festive Red', color_code: '#DC2626', price: '21.99' },
          { id: 'xmas-003-fr-36', name: 'Festive Red / 3-6M', size: '3-6M', color: 'Festive Red', color_code: '#DC2626', price: '21.99' },
          { id: 'xmas-003-fr-612', name: 'Festive Red / 6-12M', size: '6-12M', color: 'Festive Red', color_code: '#DC2626', price: '21.99' },
          // Pine Green
          { id: 'xmas-003-pg-03', name: 'Pine Green / 0-3M', size: '0-3M', color: 'Pine Green', color_code: '#14532D', price: '21.99' },
          { id: 'xmas-003-pg-36', name: 'Pine Green / 3-6M', size: '3-6M', color: 'Pine Green', color_code: '#14532D', price: '21.99' },
          { id: 'xmas-003-pg-612', name: 'Pine Green / 6-12M', size: '6-12M', color: 'Pine Green', color_code: '#14532D', price: '21.99' }
        ]
      },
      {
        id: 'xmas-004',
        themeId: 'christmas',
        name: 'Frosted Hearth Hot Cocoa Flagon',
        subtitle: 'Two-tone ceramic mug with peppermint sugar candy rim graphic',
        description: 'Features a comfortable C-handle, thick insulating ceramic walls, and a whimsical tavern snow scene.',
        price: '16.99',
        originalPrice: '20.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=1200&auto=format&fit=crop&q=85',
        category: 'Loot & Mugs',
        badge: '🎁 Perfect Stocking Stuffer',
        isExclusive: true,
        emberBonus: 35,
        inStock: true,
        variants: [
          { id: 'xmas-004-rr', name: '15oz Holiday Red Rim', size: '15oz', color: 'Holiday Red Rim', color_code: '#DC2626', price: '16.99' },
          { id: 'xmas-004-sw', name: '15oz Snow White', size: '15oz', color: 'Snow White', color_code: '#FFFFFF', price: '16.99' }
        ]
      }
    ]
  },
  {
    id: 'valentines',
    name: 'Hearth & Heart / Valentine',
    category: 'holiday',
    tagline: 'Cozy matching couple gear, heart potion charms & tavern romance loot',
    description: 'For questing duos, adventurer pairs, and lifelong guild companions. Celebrate warmth and friendship with matching enchanted wear.',
    bannerImageUrl: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=1920&auto=format&fit=crop&q=85',
    accentColor: '#E11D48',
    secondaryColor: '#FB7185',
    badgeText: '💖 Heart & Hearth',
    iconName: 'Heart',
    discountCode: 'LOOTPAIR',
    discountPercent: 15,
    isActive: false,
    isFeatured: false,
    exclusiveOnly: true,
    startDate: '2026-02-01',
    endDate: '2026-02-20',
    order: 4,
    standaloneProducts: [
      {
        id: 'val-001',
        themeId: 'valentines',
        name: 'Player 1 & Player 2 Matching Duo Tees',
        subtitle: 'Dual set or individual soft jersey with retro health bar',
        description: 'Level up your cooperative adventures with this soft vintage health bar tee.',
        price: '25.99',
        thumbnail_url: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1200&auto=format&fit=crop&q=85',
        category: 'Tees & Tops',
        badge: '💑 Duo Match',
        isExclusive: true,
        emberBonus: 50,
        inStock: true,
        variants: [
          // Rose Pink
          { id: 'val-001-rp-s', name: 'Rose Pink / S', size: 'S', color: 'Rose Pink', color_code: '#FB7185', price: '25.99' },
          { id: 'val-001-rp-m', name: 'Rose Pink / M', size: 'M', color: 'Rose Pink', color_code: '#FB7185', price: '25.99' },
          { id: 'val-001-rp-l', name: 'Rose Pink / L', size: 'L', color: 'Rose Pink', color_code: '#FB7185', price: '25.99' },
          { id: 'val-001-rp-xl', name: 'Rose Pink / XL', size: 'XL', color: 'Rose Pink', color_code: '#FB7185', price: '25.99' },
          // Ruby Heart
          { id: 'val-001-rh-s', name: 'Ruby Heart / S', size: 'S', color: 'Ruby Heart', color_code: '#E11D48', price: '25.99' },
          { id: 'val-001-rh-m', name: 'Ruby Heart / M', size: 'M', color: 'Ruby Heart', color_code: '#E11D48', price: '25.99' },
          { id: 'val-001-rh-l', name: 'Ruby Heart / L', size: 'L', color: 'Ruby Heart', color_code: '#E11D48', price: '25.99' },
          { id: 'val-001-rh-xl', name: 'Ruby Heart / XL', size: 'XL', color: 'Ruby Heart', color_code: '#E11D48', price: '25.99' }
        ]
      }
    ]
  }
];

/**
 * Ensures any Unsplash or external image URL is transformed to high-resolution (HD / 4K) parameters
 */
export function getOptimizedHighResImage(url: string | undefined, type: 'banner' | 'thumbnail' = 'banner'): string {
  if (!url) {
    return type === 'banner'
      ? 'https://images.unsplash.com/photo-1508361001413-7a9dca21d08a?w=1920&auto=format&fit=crop&q=85'
      : 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1200&auto=format&fit=crop&q=85';
  }

  if (url.includes('images.unsplash.com')) {
    try {
      const parsed = new URL(url);
      if (type === 'banner') {
        parsed.searchParams.set('w', '1920');
        parsed.searchParams.set('q', '85');
      } else {
        parsed.searchParams.set('w', '1200');
        parsed.searchParams.set('q', '85');
      }
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'crop');
      return parsed.toString();
    } catch {
      return url;
    }
  }

  return url;
}

const SEASONAL_THEMES_CACHE_KEY = 'fantasyforge_seasonal_themes_cache_v1';
const SEASONAL_SEEDED_KEY = 'fantasyforge_seasonal_seeded_v1';

type CachedSeasonalTheme = SeasonalTheme & { _localPendingSync?: boolean };

// Per-theme sequential write queue so rapid edits/deletes never race out-of-order in Firestore
const themeWriteQueues = new Map<string, Promise<any>>();
// In-memory guard preventing earlier in-flight getDocs() responses from overwriting just-saved/deleted themes
const recentSavedThemes = new Map<string, { theme: SeasonalTheme; updatedMs: number; savedAtMs: number }>();
const recentDeletedThemes = new Map<string, number>();

function readThemesCache(): Record<string, CachedSeasonalTheme> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SEASONAL_THEMES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.warn('Could not read seasonal themes local cache:', err);
  }
  return {};
}

function writeThemesCache(cache: Record<string, CachedSeasonalTheme>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SEASONAL_THEMES_CACHE_KEY, JSON.stringify(cache));
  } catch (err) {
    console.warn('Could not write seasonal themes local cache:', err);
  }
}

export function getCachedSeasonalThemesSync(): SeasonalTheme[] {
  const cache = readThemesCache();
  const list = Object.values(cache)
    .filter(Boolean)
    .map(({ _localPendingSync, ...rest }) => ({
      ...rest,
      standaloneProducts: (rest.standaloneProducts || []).map(p => enrichThemedProductItem(p))
    }));
  list.sort((a, b) => (a.order || 99) - (b.order || 99));
  return list;
}

function upsertThemeInCache(theme: SeasonalTheme, localPendingSync = false): void {
  const cache = readThemesCache();
  cache[theme.id] = {
    ...compactThemeForFirestore(theme),
    _localPendingSync: localPendingSync
  };
  writeThemesCache(cache);
}

function removeThemeFromCache(themeId: string): void {
  const cache = readThemesCache();
  if (cache[themeId]) {
    delete cache[themeId];
    writeThemesCache(cache);
  }
}

/**
 * Fetch all seasonal themes from Firestore (STRICTLY READ-ONLY — never auto-overwrites Firestore with defaults).
 */
export async function getSeasonalThemes(): Promise<SeasonalTheme[]> {
  const localCache = readThemesCache();
  const nowMs = Date.now();
  try {
    const qSnap = await getDocs(collection(db, 'seasonal_themes'));
    if (qSnap.empty) {
      let alreadySeeded = typeof window !== 'undefined' && localStorage.getItem(SEASONAL_SEEDED_KEY) === 'true';
      if (!alreadySeeded) {
        try {
          const vaultSnap = await getDoc(doc(db, 'site_settings', 'seasonal_vault'));
          if (vaultSnap.exists() && (vaultSnap.data()?.hasSeededDefaults === true || vaultSnap.data()?.activeHolidayId)) {
            alreadySeeded = true;
          }
        } catch (_) {}
      }

      const pendingLocal = Object.values(localCache)
        .filter(t => t && t._localPendingSync)
        .map(({ _localPendingSync, ...rest }) => ({
          ...rest,
          standaloneProducts: (rest.standaloneProducts || []).map(p => enrichThemedProductItem(p))
        }));

      if (pendingLocal.length > 0) {
        return pendingLocal.sort((a, b) => (a.order || 99) - (b.order || 99));
      }

      if (!alreadySeeded) {
        // Return in-memory defaults without destructively writing to Firestore from a read path
        return DEFAULT_SEASONAL_THEMES;
      }

      return [];
    }

    if (typeof window !== 'undefined') {
      try { localStorage.setItem(SEASONAL_SEEDED_KEY, 'true'); } catch (_) {}
    }

    const seenIds = new Set<string>();
    const updatedCache: Record<string, CachedSeasonalTheme> = {};

    const themes: SeasonalTheme[] = [];

    for (const docSnap of qSnap.docs) {
      const deletedAt = recentDeletedThemes.get(docSnap.id);
      if (deletedAt && nowMs - deletedAt < 30000) {
        continue;
      }

      seenIds.add(docSnap.id);
      const data = docSnap.data() as Partial<SeasonalTheme>;
      const defaultTheme = DEFAULT_SEASONAL_THEMES.find(t => t.id === docSnap.id);
      const cached = localCache[docSnap.id];
      const recentSaved = recentSavedThemes.get(docSnap.id);

      const remoteUpdatedMs = data.updatedAt ? Date.parse(String(data.updatedAt)) : 0;
      const localUpdatedMs = cached?.updatedAt ? Date.parse(String(cached.updatedAt)) : 0;

      // Protect against stale in-flight reads reverting a just-saved theme
      const useRecentInMemory = Boolean(
        recentSaved &&
        nowMs - recentSaved.savedAtMs < 60000 &&
        recentSaved.updatedMs > remoteUpdatedMs
      );
      const usePendingLocal = Boolean(
        !useRecentInMemory &&
        cached?._localPendingSync &&
        localUpdatedMs > remoteUpdatedMs
      );

      const sourceData: Partial<SeasonalTheme> = useRecentInMemory
        ? recentSaved!.theme
        : (usePendingLocal ? cached : data);

      // Only fallback to defaultTheme.standaloneProducts if standaloneProducts field is absent/not an array,
      // NEVER when the admin explicitly emptied it to []!
      const rawProducts = Array.isArray(sourceData.standaloneProducts)
        ? sourceData.standaloneProducts
        : (defaultTheme?.standaloneProducts || []);

      const enrichedProducts: ThemedProductItem[] = rawProducts.map(p => enrichThemedProductItem(p));

      // Do not overwrite admin-cleared fields with defaultTheme values when a real Firestore doc exists
      const mergedTheme: SeasonalTheme = {
        id: docSnap.id,
        name: sourceData.name ?? defaultTheme?.name ?? 'Seasonal Collection',
        category: sourceData.category ?? defaultTheme?.category ?? 'custom',
        tagline: sourceData.tagline ?? '',
        description: sourceData.description ?? '',
        bannerImageUrl: sourceData.bannerImageUrl ?? defaultTheme?.bannerImageUrl ?? '',
        accentColor: sourceData.accentColor ?? defaultTheme?.accentColor ?? '#EA580C',
        secondaryColor: sourceData.secondaryColor,
        badgeText: sourceData.badgeText ?? '',
        iconName: sourceData.iconName,
        discountCode: sourceData.discountCode ?? '',
        discountPercent: sourceData.discountPercent ?? 0,
        showEventPromo: sourceData.showEventPromo !== false,
        isActive: sourceData.isActive ?? true,
        isFeatured: sourceData.isFeatured ?? false,
        exclusiveOnly: sourceData.exclusiveOnly ?? true,
        startDate: sourceData.startDate ?? '',
        endDate: sourceData.endDate ?? '',
        productIds: sourceData.productIds,
        order: sourceData.order ?? defaultTheme?.order ?? 99,
        createdAt: sourceData.createdAt,
        updatedAt: sourceData.updatedAt,
        standaloneProducts: enrichedProducts
      };

      updatedCache[docSnap.id] = {
        ...compactThemeForFirestore(mergedTheme),
        _localPendingSync: usePendingLocal
      };

      themes.push(mergedTheme);
    }

    // Include any locally-created themes pending sync or just saved that aren't in this snapshot yet
    for (const [id, recent] of recentSavedThemes.entries()) {
      if (!seenIds.has(id) && nowMs - recent.savedAtMs < 60000) {
        const deletedAt = recentDeletedThemes.get(id);
        if (deletedAt && nowMs - deletedAt < 30000) continue;
        seenIds.add(id);
        const enriched: SeasonalTheme = {
          ...recent.theme,
          standaloneProducts: (recent.theme.standaloneProducts || []).map(p => enrichThemedProductItem(p))
        };
        themes.push(enriched);
        updatedCache[id] = { ...compactThemeForFirestore(enriched), _localPendingSync: false };
      }
    }

    for (const [id, cached] of Object.entries(localCache)) {
      if (!seenIds.has(id) && cached?._localPendingSync) {
        const deletedAt = recentDeletedThemes.get(id);
        if (deletedAt && nowMs - deletedAt < 30000) continue;
        const { _localPendingSync, ...rest } = cached;
        const enriched: SeasonalTheme = {
          ...rest,
          standaloneProducts: (rest.standaloneProducts || []).map(p => enrichThemedProductItem(p))
        };
        themes.push(enriched);
        updatedCache[id] = cached;
      }
    }

    writeThemesCache(updatedCache);
    themes.sort((a, b) => (a.order || 99) - (b.order || 99));
    return themes;
  } catch (err) {
    console.warn("Could not fetch seasonal themes from Firestore, using local cache/defaults:", err);
    const cachedList = Object.values(localCache).map(({ _localPendingSync, ...rest }) => ({
      ...rest,
      standaloneProducts: (rest.standaloneProducts || []).map(p => enrichThemedProductItem(p))
    }));
    if (cachedList.length > 0) {
      cachedList.sort((a, b) => (a.order || 99) - (b.order || 99));
      return cachedList;
    }
    return DEFAULT_SEASONAL_THEMES;
  }
}

export const loadSeasonalThemes = getSeasonalThemes;

/**
 * Seed default seasonal themes into Firestore.
 * By default (overwriteExisting = false), ONLY adds missing preset themes and NEVER overwrites
 * existing customized themes in Firestore!
 */
export async function seedDefaultSeasonalThemes(options?: { overwriteExisting?: boolean }): Promise<{ added: number; skipped: number }> {
  const overwriteExisting = Boolean(options?.overwriteExisting);
  let added = 0;
  let skipped = 0;

  try {
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(SEASONAL_SEEDED_KEY, 'true'); } catch (_) {}
    }
    try {
      await setDoc(doc(db, 'site_settings', 'seasonal_vault'), { hasSeededDefaults: true }, { merge: true });
    } catch (_) {}

    for (const theme of DEFAULT_SEASONAL_THEMES) {
      const docRef = doc(db, 'seasonal_themes', theme.id);
      if (!overwriteExisting) {
        try {
          const existing = await getDoc(docRef);
          if (existing.exists()) {
            skipped++;
            continue;
          }
        } catch (_) {
          // If we cannot verify whether the doc already exists, do NOT blindly overwrite it
          skipped++;
          continue;
        }
      }
      const now = new Date().toISOString();
      const compacted = compactThemeForFirestore({
        ...theme,
        createdAt: theme.createdAt || now,
        updatedAt: now
      });
      const payload = sanitizeFirestorePayload(compacted);
      await setDoc(docRef, payload);
      upsertThemeInCache(compacted, false);
      recentSavedThemes.set(theme.id, {
        theme: compacted,
        updatedMs: Date.parse(now),
        savedAtMs: Date.now()
      });
      added++;
    }
  } catch (err) {
    console.error("Error seeding default seasonal themes:", err);
  }
  return { added, skipped };
}

/**
 * Compacts a theme document for Firestore storage to guarantee it never exceeds
 * Firestore's 1,048,576 byte document limit. Strips heavy base64 strings, bloated nested objects,
 * and excess variant arrays when approaching the Firestore payload ceiling.
 */
export function compactThemeForFirestore(theme: SeasonalTheme): any {
  if (!theme) return theme;

  const isHeavyDataUrl = (val: unknown): boolean =>
    typeof val === 'string' && val.startsWith('data:') && val.length > 8000;

  const cleanProducts = (theme.standaloneProducts || []).map(p => {
    const safeThumb = isHeavyDataUrl(p.thumbnail_url) ? undefined : p.thumbnail_url;
    const safeCustomImg = isHeavyDataUrl(p.customImageUrl) ? undefined : p.customImageUrl;
    const safeImages = Array.isArray(p.images)
      ? p.images.filter(img => typeof img === 'string' && !isHeavyDataUrl(img)).slice(0, 6)
      : undefined;

    // Compact variants to essential fields (omit repetitive full product name & raw file blobs)
    const compactVariants = (p.variants || []).map(v => ({
      id: v.id,
      size: v.size,
      color: v.color,
      color_code: v.color_code,
      price: v.price,
      image_url: (typeof v.image_url === 'string' && v.image_url.startsWith('data:')) ? undefined : v.image_url
    }));

    return {
      id: p.id,
      themeId: p.themeId,
      name: p.name,
      subtitle: p.subtitle,
      description: p.description,
      price: p.price,
      originalPrice: p.originalPrice,
      thumbnail_url: safeThumb,
      customImageUrl: safeCustomImg,
      images: safeImages && safeImages.length > 0 ? safeImages : undefined,
      category: p.category,
      badge: p.badge,
      emberBonus: p.emberBonus,
      isExclusive: p.isExclusive,
      inStock: p.inStock,
      holidayIcon: p.holidayIcon,
      provider: p.provider,
      printfulSyncProductId: p.printfulSyncProductId,
      isCombination: p.isCombination,
      productIds: p.productIds,
      variants: compactVariants
    };
  });

  const safeBanner = isHeavyDataUrl(theme.bannerImageUrl)
    ? 'https://images.unsplash.com/photo-1508361001413-7a9dca21d08a?w=1920&auto=format&fit=crop&q=85'
    : theme.bannerImageUrl;

  const result: any = {
    id: theme.id,
    name: theme.name,
    category: theme.category,
    tagline: theme.tagline || '',
    description: theme.description || '',
    bannerImageUrl: safeBanner,
    accentColor: theme.accentColor || '#EA580C',
    secondaryColor: theme.secondaryColor,
    badgeText: theme.badgeText || '',
    iconName: theme.iconName,
    discountCode: theme.discountCode || '',
    discountPercent: theme.discountPercent ?? 0,
    showEventPromo: theme.showEventPromo !== false,
    isActive: Boolean(theme.isActive),
    isFeatured: Boolean(theme.isFeatured),
    exclusiveOnly: Boolean(theme.exclusiveOnly),
    startDate: theme.startDate || '',
    endDate: theme.endDate || '',
    productIds: theme.productIds,
    order: theme.order,
    createdAt: theme.createdAt || new Date().toISOString(),
    updatedAt: theme.updatedAt || new Date().toISOString(),
    standaloneProducts: cleanProducts
  };

  // Enforce strict Firestore document byte budget (< 420KB JSON ≈ well under 1MB Firestore BSON limit)
  try {
    if (JSON.stringify(result).length > 420000) {
      // Pass 1: Strip bulky variant arrays from POD-synced items (they hydrate dynamically via printfulSyncProductId / HALLOWEEN_REAL_PRODUCTS)
      result.standaloneProducts = result.standaloneProducts.map((p: any) => {
        const hasSyncSource = Boolean(
          p.printfulSyncProductId ||
          HALLOWEEN_REAL_PRODUCTS.some(rp => String(rp.id) === String(p.id) || (rp.name && p.name && rp.name.toLowerCase().trim() === p.name.toLowerCase().trim()))
        );
        if (hasSyncSource) {
          return { ...p, variants: [] };
        }
        return p;
      });
    }

    if (JSON.stringify(result).length > 420000) {
      // Pass 2: Deduplicate variants to 1 per distinct color/size signature and strip duplicate image_urls
      result.standaloneProducts = result.standaloneProducts.map((p: any) => {
        if (Array.isArray(p.variants) && p.variants.length > 10) {
          const seenColors = new Set<string>();
          const trimmed = p.variants.filter((v: any) => {
            const c = String(v.color || 'default').toLowerCase();
            if (seenColors.has(c)) return false;
            seenColors.add(c);
            return true;
          });
          return { ...p, variants: trimmed };
        }
        return p;
      });
    }
  } catch (_) {}

  return result;
}

/**
 * Save or update a seasonal theme in Firestore with sequential per-theme queuing,
 * document size protection, stale-read guarding, and local backup.
 */
export async function saveSeasonalTheme(theme: SeasonalTheme): Promise<{ success: boolean; error?: string }> {
  const now = new Date().toISOString();
  const updatedMs = Date.parse(now);
  const themeWithTimestamps: SeasonalTheme = {
    ...theme,
    createdAt: theme.createdAt || now,
    updatedAt: now
  };

  // Clear any delete guard and record latest write immediately so concurrent reads cannot revert it
  recentDeletedThemes.delete(theme.id);
  recentSavedThemes.set(theme.id, {
    theme: themeWithTimestamps,
    updatedMs,
    savedAtMs: Date.now()
  });

  // Always preserve in local cache first
  upsertThemeInCache(themeWithTimestamps, true);

  const prevQueue = themeWriteQueues.get(theme.id) || Promise.resolve();
  const writePromise = prevQueue.catch(() => {}).then(async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const docRef = doc(db, 'seasonal_themes', theme.id);
      const compacted = compactThemeForFirestore(themeWithTimestamps);
      const payload = sanitizeFirestorePayload(compacted);

      // Full document replacement (no merge: true) so cleared fields and deleted items stay deleted
      await setDoc(docRef, payload);

      // Only mark synced if no newer write has already replaced this entry in recentSavedThemes
      const latest = recentSavedThemes.get(theme.id);
      if (!latest || latest.updatedMs <= updatedMs) {
        upsertThemeInCache(themeWithTimestamps, false);
        recentSavedThemes.set(theme.id, {
          theme: themeWithTimestamps,
          updatedMs,
          savedAtMs: Date.now()
        });
      }

      if (typeof window !== 'undefined') {
        try { localStorage.setItem(SEASONAL_SEEDED_KEY, 'true'); } catch (_) {}
      }
      // Ensure hasSeededDefaults is recorded in Firestore so no visitor ever triggers re-seeding
      setDoc(doc(db, 'site_settings', 'seasonal_vault'), { hasSeededDefaults: true }, { merge: true }).catch(() => {});

      return { success: true };
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (isQuotaExceededError(err) || msg.includes('offline') || msg.includes('unavailable')) {
        console.warn("Firestore temporarily unavailable/quota reached. Theme changes preserved in local cache for sync.", msg);
        return { success: true };
      }
      console.error("Error saving seasonal theme:", err);
      try {
        handleFirestoreError(err, OperationType.WRITE, `seasonal_themes/${theme.id}`);
      } catch (_) {}
      return { success: false, error: err?.message || 'Failed to save theme to database.' };
    }
  });

  themeWriteQueues.set(theme.id, writePromise);
  return writePromise;
}

/**
 * Delete a seasonal theme from Firestore and local cache
 */
export async function deleteSeasonalTheme(themeId: string): Promise<{ success: boolean; error?: string }> {
  recentSavedThemes.delete(themeId);
  recentDeletedThemes.set(themeId, Date.now());
  removeThemeFromCache(themeId);

  const prevQueue = themeWriteQueues.get(themeId) || Promise.resolve();
  const deletePromise = prevQueue.catch(() => {}).then(async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const docRef = doc(db, 'seasonal_themes', themeId);
      await deleteDoc(docRef);
      return { success: true };
    } catch (err: any) {
      console.error("Error deleting seasonal theme:", err);
      try {
        handleFirestoreError(err, OperationType.DELETE, `seasonal_themes/${themeId}`);
      } catch (_) {}
      return { success: false, error: err?.message || 'Failed to delete theme.' };
    }
  });

  themeWriteQueues.set(themeId, deletePromise);
  return deletePromise;
}

/**
 * Fetch Themed Vault configuration settings from Firestore
 */
export async function getThemedVaultConfig(): Promise<ThemedVaultConfig> {
  try {
    const docRef = doc(db, 'site_settings', 'seasonal_vault');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { ...DEFAULT_THEMED_VAULT_CONFIG, ...docSnap.data() } as ThemedVaultConfig;
    }
    // Try localStorage fallback
    const local = localStorage.getItem('fantasyforge_themed_vault_config');
    if (local) {
      return { ...DEFAULT_THEMED_VAULT_CONFIG, ...JSON.parse(local) };
    }
    return DEFAULT_THEMED_VAULT_CONFIG;
  } catch (err) {
    console.warn("Could not fetch seasonal vault config, using defaults:", err);
    try {
      const local = localStorage.getItem('fantasyforge_themed_vault_config');
      if (local) return { ...DEFAULT_THEMED_VAULT_CONFIG, ...JSON.parse(local) };
    } catch {}
    return DEFAULT_THEMED_VAULT_CONFIG;
  }
}

/**
 * Save Themed Vault configuration settings to Firestore and local storage
 */
export async function saveThemedVaultConfig(config: ThemedVaultConfig): Promise<{ success: boolean; error?: string }> {
  try {
    localStorage.setItem('fantasyforge_themed_vault_config', JSON.stringify(config));
    const docRef = doc(db, 'site_settings', 'seasonal_vault');
    const payload = sanitizeFirestorePayload({
      ...config,
      hasSeededDefaults: true,
      updatedAt: new Date().toISOString()
    });
    await setDoc(docRef, payload, { merge: true });
    return { success: true };
  } catch (err: any) {
    console.error("Error saving seasonal vault config:", err);
    return { success: false, error: err.message || 'Failed to save configuration.' };
  }
}

/**
 * Check if a theme is currently within its designated event window dates.
 * Becomes active ONLY once start date has been reached, and becomes inactive once past end date.
 */
export function isThemeWithinEventWindow(theme: SeasonalTheme, targetDate = new Date()): boolean {
  if (!theme) return false;
  const currentDateStr = targetDate.toISOString().slice(0, 10);

  // If a start date is set, theme only becomes active once the start date is reached
  if (theme.startDate && theme.startDate > currentDateStr) {
    return false;
  }

  // If an end date is set, theme becomes inactive once it passes the end date
  if (theme.endDate && theme.endDate < currentDateStr) {
    return false;
  }

  return true;
}

/**
 * Returns the temporal status of a theme relative to today's date
 */
export function getThemeEventStatus(theme: SeasonalTheme, targetDate = new Date()): 'active' | 'upcoming' | 'ended' | 'inactive' {
  if (!theme || theme.isActive === false) return 'inactive';
  const currentDateStr = targetDate.toISOString().slice(0, 10);
  if (theme.startDate && theme.startDate > currentDateStr) {
    return 'upcoming';
  }
  if (theme.endDate && theme.endDate < currentDateStr) {
    return 'ended';
  }
  return 'active';
}

/**
 * Determine the single active upcoming holiday theme according to admin configuration and event windows.
 * Strictly respects event windows: themes only become active once start date has been reached,
 * and become inactive once past end date.
 */
export function getUpcomingHolidayTheme(themes: SeasonalTheme[], config?: ThemedVaultConfig): SeasonalTheme | undefined {
  if (!themes || themes.length === 0) return undefined;

  const cfg = config || DEFAULT_THEMED_VAULT_CONFIG;

  // Filter strictly to themes that are marked active by admin AND within their event window dates
  const eligibleThemes = themes.filter(t => t.isActive && isThemeWithinEventWindow(t));

  // 1. If explicit active holiday ID is selected and matches an eligible theme
  if (cfg.activeHolidayId) {
    const directMatch = eligibleThemes.find(t => t.id === cfg.activeHolidayId);
    if (directMatch) return directMatch;
  }

  // 2. Look for featured active theme within window
  const featured = eligibleThemes.find(t => t.isFeatured);
  if (featured) return featured;

  // 3. Return the first currently eligible theme
  if (eligibleThemes.length > 0) {
    return eligibleThemes[0];
  }

  // If no themes are within their event window, do not activate ended or premature themes
  return undefined;
}

/**
 * Helper to convert a ThemedProductItem into a standard Product object compatible with Cart and Checkout
 */
export function convertThemedItemToProduct(item: ThemedProductItem, theme?: SeasonalTheme, catalogProducts: Product[] = []): Product {
  const syncId = item.printfulSyncProductId || (typeof item.id === 'string' ? item.id.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/)?.[1] : null);
  const customImg = (syncId ? getCustomProductImages(syncId) : null) || getCustomProductImages(item.id);
  const userPhoto = customImg?.primaryImageUrl || customImg?.customImages?.[0];

  const rawThumb = userPhoto || item.customImageUrl || item.thumbnail_url;
  const isExpiredAws = typeof rawThumb === 'string' && rawThumb.includes('amazonaws.com') && rawThumb.includes('X-Amz-Expires');
  const safeThumb = (!isExpiredAws && rawThumb) ? rawThumb : 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop';
  const highResThumb = getOptimizedHighResImage(safeThumb, 'thumbnail');
  
  // Resolve rich variants with authentic colors and correct prices
  const enrichedItem = enrichThemedProductItem(item, catalogProducts);
  let effectiveVariants = enrichedItem.variants || [];

  const finalVariants = effectiveVariants.length > 0 ? effectiveVariants : [
    {
      id: `${item.id}-std`,
      name: 'Standard',
      price: String(item.price),
      image_url: highResThumb
    }
  ];

  return {
    id: item.id,
    name: item.name,
    thumbnail_url: highResThumb,
    price: String(item.price),
    retail_price: String(item.price),
    startingPrice: Number(item.price) || parseFloat(String(item.price)) || 27.99,
    originalPrice: item.originalPrice ? Number(item.originalPrice) : undefined,
    provider: item.provider,
    description: cleanCustomerFacingText(item.description),
    variants: finalVariants.map(v => ({
      ...v,
      image_url: v.image_url ? getOptimizedHighResImage(v.image_url, 'thumbnail') : highResThumb
    })),
    seasonalThemeId: item.themeId,
    isSeasonalOnly: item.isExclusive ?? true,
    seasonalBadge: item.badge || theme?.badgeText || 'Seasonal Special',
    seasonalTagline: cleanCustomerFacingText(item.subtitle),
    baseCost: typeof item.price === 'number' ? item.price * 0.45 : parseFloat(item.price || '0') * 0.45
  };
}

/**
 * Check if a product is curated/selected for a Seasonal & Themed Event
 */
export function isProductSeasonalEventItem(
  product: Product,
  themes?: SeasonalTheme[],
  config?: ThemedVaultConfig
): boolean {
  if (!product) return false;

  // Direct product-level seasonal flags
  if (product.isSeasonalOnly || product.seasonalThemeId) {
    return true;
  }

  // If config explicitly turns off hiding, do not hide unless product was explicitly tagged
  if (config && config.hideSeasonalFromMainShop === false) {
    return false;
  }

  const themesToCheck = (themes && themes.length > 0) ? themes : DEFAULT_SEASONAL_THEMES;
  const prodIdStr = String(product.id || '').trim();
  const prodNameLower = (product.name || '').trim().toLowerCase();

  for (const theme of themesToCheck) {
    // If a theme is inactive or outside its start/end event window, skip it
    if (theme.isActive === false || !isThemeWithinEventWindow(theme)) continue;

    // If a theme explicitly has exclusiveOnly disabled, skip its items
    if (theme.exclusiveOnly === false) continue;

    // 1. Check associated product IDs
    if (theme.productIds && theme.productIds.length > 0) {
      if (theme.productIds.some(id => String(id).trim() === prodIdStr)) {
        return true;
      }
    }

    // 2. Check standalone items in the theme
    if (theme.standaloneProducts && theme.standaloneProducts.length > 0) {
      for (const item of theme.standaloneProducts) {
        if (item.printfulSyncProductId && String(item.printfulSyncProductId).trim() === prodIdStr) {
          return true;
        }
        if (item.id && String(item.id).trim() === prodIdStr) {
          return true;
        }
        if (item.name && item.name.trim().toLowerCase() === prodNameLower) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Filter out seasonal and themed event products from a list so only regular evergreen items remain
 */
export function filterOutSeasonalProducts(
  products: Product[],
  themes?: SeasonalTheme[],
  config?: ThemedVaultConfig
): Product[] {
  if (!Array.isArray(products)) return [];
  const cfg = config || DEFAULT_THEMED_VAULT_CONFIG;
  if (cfg.hideSeasonalFromMainShop === false) {
    return products.filter(p => !p.isSeasonalOnly);
  }
  return products.filter(p => !isProductSeasonalEventItem(p, themes, cfg));
}

