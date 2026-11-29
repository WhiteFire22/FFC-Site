// Shared client & server transformer for Google Merchant Center (Merchant API v1/v1beta + legacy Content API v2.1)
// Handles full size/color variant expansion with item_group_id and pre-flight disapproval prevention.

export interface MerchantApiPrice {
  amountMicros: string;
  currencyCode: string;
}

export interface GmcShippingRule {
  country: string;
  service?: string;
  price: number;
  currency?: string;
  minHandlingTime?: number;
  maxHandlingTime?: number;
  minTransitTime?: number;
  maxTransitTime?: number;
}

// Covers the US + primary international Printful/Gelato markets enabled in Checkout.tsx
export const DEFAULT_GMC_SHIPPING_RULES: GmcShippingRule[] = [
  { country: 'US', service: 'Standard', price: 5.99, currency: 'USD', minHandlingTime: 1, maxHandlingTime: 3, minTransitTime: 3, maxTransitTime: 7 },
  { country: 'FR', service: 'Standard International', price: 8.95, currency: 'USD', minHandlingTime: 1, maxHandlingTime: 3, minTransitTime: 5, maxTransitTime: 10 },
  { country: 'CA', service: 'Standard International', price: 8.95, currency: 'USD', minHandlingTime: 1, maxHandlingTime: 3, minTransitTime: 4, maxTransitTime: 9 },
  { country: 'GB', service: 'Standard International', price: 8.95, currency: 'USD', minHandlingTime: 1, maxHandlingTime: 3, minTransitTime: 4, maxTransitTime: 9 },
  { country: 'DE', service: 'Standard International', price: 8.95, currency: 'USD', minHandlingTime: 1, maxHandlingTime: 3, minTransitTime: 4, maxTransitTime: 9 },
  { country: 'AU', service: 'Standard International', price: 8.95, currency: 'USD', minHandlingTime: 1, maxHandlingTime: 3, minTransitTime: 5, maxTransitTime: 12 },
];

export const ALL_CHECKOUT_GMC_SHIPPING_RULES: GmcShippingRule[] = [
  ...DEFAULT_GMC_SHIPPING_RULES,
  ...['NL', 'IE', 'NZ', 'IT', 'ES', 'SE', 'NO', 'DK', 'CH', 'JP', 'SG', 'BR', 'MX'].map((country) => ({
    country,
    service: 'Standard International',
    price: 8.95,
    currency: 'USD',
    minHandlingTime: 1,
    maxHandlingTime: 3,
    minTransitTime: 5,
    maxTransitTime: 12,
  })),
];

export interface MerchantApiShippingEntry {
  country: string;
  service?: string;
  price: MerchantApiPrice;
  minHandlingTime?: string;
  maxHandlingTime?: string;
  minTransitTime?: string;
  maxTransitTime?: string;
}

export interface MerchantApiProductInput {
  offerId: string;
  contentLanguage: string;
  feedLabel: string;
  productAttributes: {
    title: string;
    description: string;
    link: string;
    imageLink: string;
    additionalImageLinks?: string[];
    availability: 'IN_STOCK' | 'OUT_OF_STOCK' | 'PREORDER' | 'BACKORDER';
    condition: 'NEW' | 'REFURBISHED' | 'USED';
    price: MerchantApiPrice;
    salePrice?: MerchantApiPrice;
    expirationDate?: string;
    shipping?: MerchantApiShippingEntry[];
    brand: string;
    gtins?: string[];
    mpn?: string;
    identifierExists: boolean;
    itemGroupId?: string;
    googleProductCategory?: string;
    productTypes?: string[];
    ageGroup?: 'ADULT' | 'KIDS' | 'TODDLER' | 'INFANT' | 'NEWBORN';
    gender?: 'UNISEX' | 'MALE' | 'FEMALE';
    color?: string;
    sizes?: string[];
    sizeSystem?: string;
    sizeTypes?: string[];
    material?: string;
    shippingWeight?: {
      value: number;
      unit: string;
    };
    customLabel0?: string;
    customLabel1?: string;
    customLabel2?: string;
  };
}

export interface GoogleMerchantProductPayload {
  offerId: string;
  title: string;
  description: string;
  link: string;
  imageLink: string;
  contentLanguage: string;
  targetCountry: string;
  channel: 'online';
  availability: 'in stock' | 'out of stock' | 'preorder';
  condition: 'new' | 'used' | 'refurbished';
  googleProductCategory?: string;
  productTypes?: string[];
  brand: string;
  mpn?: string;
  gtin?: string;
  identifierExists?: boolean;
  itemGroupId?: string;
  color?: string;
  sizes?: string[];
  ageGroup?: string;
  gender?: string;
  material?: string;
  price: {
    value: string;
    currency: string;
  };
  salePrice?: {
    value: string;
    currency: string;
  };
  shipping?: Array<{
    country: string;
    service: string;
    price: {
      value: string;
      currency: string;
    };
  }>;
  customAttributes?: Array<{
    name: string;
    value: string;
  }>;
}

export interface NormalizedGmcCatalogItem {
  parentId: string;
  offerId: string;
  variantId?: string;
  itemGroupId: string;
  title: string;
  description: string;
  link: string;
  imageLink: string;
  price: number;
  salePrice?: number;
  expirationDate?: string;
  shippingRules?: GmcShippingRule[];
  seasonalThemeId?: string;
  availability: 'in_stock' | 'out_of_stock';
  condition: 'new';
  brand: string;
  googleProductCategory: string;
  productType: string;
  gtin?: string;
  mpn: string;
  identifierExists: boolean;
  color: string;
  size: string;
  ageGroup: string;
  gender: string;
  material: string;
  shippingWeight: string;
  provider: string;
  merchantApiInput: MerchantApiProductInput;
  legacyPayload: GoogleMerchantProductPayload;
  validation: {
    status: 'ready' | 'warning' | 'error';
    issues: string[];
  };
}

function stripHtmlTags(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeHttpUrl(rawUrl: string | undefined, storeUrl: string, fallbackPath: string): string {
  const cleanStoreUrl = storeUrl.replace(/\/+$/, '');
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return `${cleanStoreUrl}${fallbackPath}`;
  }
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('http://')) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  if (trimmed.startsWith('/')) {
    return `${cleanStoreUrl}${trimmed}`;
  }
  return `${cleanStoreUrl}/${trimmed}`;
}

export function isValidNumericGtin(rawGtin: any): string | undefined {
  const cleaned = String(rawGtin || '').replace(/[\s-]/g, '');
  if (/^\d{8}$|^\d{12,14}$/.test(cleaned)) {
    return cleaned;
  }
  return undefined;
}

function normalizeAvailability(raw: any): 'in_stock' | 'out_of_stock' {
  const val = String(raw || 'in_stock').toLowerCase().trim();
  if (val.includes('out')) return 'out_of_stock';
  return 'in_stock';
}

function resolveAgeGroup(category: string, rawAgeGroup?: string): 'ADULT' | 'KIDS' | 'TODDLER' | 'INFANT' | 'NEWBORN' {
  const combined = `${rawAgeGroup || ''} ${category || ''}`.toLowerCase();
  if (combined.includes('infant') || combined.includes('baby') || combined.includes('onesie')) return 'INFANT';
  if (combined.includes('toddler')) return 'TODDLER';
  if (combined.includes('kids') || combined.includes('youth')) return 'KIDS';
  return 'ADULT';
}

function resolveGender(rawGender?: string): 'UNISEX' | 'MALE' | 'FEMALE' {
  const g = String(rawGender || '').toLowerCase();
  if (g === 'male' || g === 'men') return 'MALE';
  if (g === 'female' || g === 'women') return 'FEMALE';
  return 'UNISEX';
}

function resolveGoogleCategory(category: string, explicitCategory?: string): string {
  if (explicitCategory && explicitCategory.trim().length > 3) {
    return explicitCategory.trim();
  }
  const c = category.toLowerCase();
  if (c.includes('hoodie') || c.includes('sweatshirt')) return 'Apparel & Accessories > Clothing > Outerwear';
  if (c.includes('shirt') || c.includes('tee') || c.includes('tops') || c.includes('onesie')) {
    return 'Apparel & Accessories > Clothing > Shirts & Tops';
  }
  if (c.includes('mug') || c.includes('cup') || c.includes('drinkware')) {
    return 'Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs';
  }
  if (c.includes('tote') || c.includes('bag')) {
    return 'Apparel & Accessories > Handbags, Wallets & Cases > Handbags';
  }
  if (c.includes('hat') || c.includes('cap')) {
    return 'Apparel & Accessories > Clothing Accessories > Hats';
  }
  if (c.includes('poster') || c.includes('canvas') || c.includes('wall art') || c.includes('print')) {
    return 'Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork';
  }
  return 'Apparel & Accessories > Clothing';
}

export function validateGmcItem(item: Omit<NormalizedGmcCatalogItem, 'validation'>): NormalizedGmcCatalogItem['validation'] {
  const issues: string[] = [];
  let hasError = false;

  if (!item.title || item.title.length < 3) {
    issues.push('Title is too short (<3 chars)');
    hasError = true;
  }
  if (!item.description || item.description.length < 15) {
    issues.push('Description under 15 chars risks low relevance warning');
  }
  if (!item.imageLink || !item.imageLink.startsWith('https://')) {
    issues.push('Image link must be an absolute HTTPS URL');
    hasError = true;
  } else if (item.imageLink.includes('via.placeholder.com') || item.imageLink.startsWith('data:')) {
    issues.push('Data URI or placeholder image URL will be disapproved by Google');
    hasError = true;
  } else if (item.imageLink.endsWith('/Person_wearing_necromaners_dice_club.jpg')) {
    issues.push('Product is using default fallback photo (missing source image)');
  }
  if (!item.link || !item.link.startsWith('https://')) {
    issues.push('Product landing page link must be absolute HTTPS');
    hasError = true;
  }
  if (!item.price || isNaN(item.price) || item.price <= 0) {
    issues.push('Valid positive USD price is required');
    hasError = true;
  }
  if (!item.gtin && item.identifierExists) {
    issues.push('No valid numeric GTIN present while identifier_exists is true');
  }
  if (!item.shippingRules || item.shippingRules.length === 0) {
    issues.push('Missing shipping rules — product will trigger GMC country shipping error');
    hasError = true;
  } else if (!item.shippingRules.some((r) => String(r.country).toUpperCase() === 'US')) {
    issues.push('No US shipping rate configured');
  }

  return {
    status: hasError ? 'error' : issues.length > 0 ? 'warning' : 'ready',
    issues,
  };
}

/**
 * Formats an optional YYYY-MM-DD seasonal end date as an ISO-8601 expiration_date string
 * ONLY when it falls between today and +30 days (Google Merchant Center's maximum lookahead).
 */
export function resolveGmcExpirationDate(rawDate?: string): string | undefined {
  if (!rawDate) return undefined;
  const clean = String(rawDate).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return undefined;
  const endMs = Date.parse(`${clean}T23:59:59Z`);
  if (isNaN(endMs)) return undefined;
  const nowMs = Date.now();
  const maxAheadMs = nowMs + 29 * 24 * 3600 * 1000;
  if (endMs <= maxAheadMs && endMs >= nowMs - 24 * 3600 * 1000) {
    return `${clean}T23:59:59Z`;
  }
  return undefined;
}

/**
 * Expands any catalog product into individual size/color variant items sharing a single item_group_id
 * for Google Merchant API productInputs.insert and Google Shopping XML/TSV SFTP feeds.
 */
export function expandProductToGmcVariants(
  product: any,
  storeUrl: string = 'https://fantasyforge.pro',
  options?: { shippingRules?: GmcShippingRule[] }
): NormalizedGmcCatalogItem[] {
  const cleanStoreUrl = storeUrl.replace(/\/+$/, '');
  const activeShippingRules =
    options?.shippingRules && options.shippingRules.length > 0
      ? options.shippingRules
      : DEFAULT_GMC_SHIPPING_RULES;
  const expirationDate =
    product.expirationDate || resolveGmcExpirationDate(product.seasonalEndDate || product.expiration_date);
  const seasonalThemeId = product.seasonalThemeId ? String(product.seasonalThemeId) : undefined;
  const parentId = String(product.id || product.productId || 'item').trim();
  const baseName = stripHtmlTags(product.name || product.title || 'Custom Fantasy Apparel').slice(0, 140);
  const rawDescription = stripHtmlTags(
    product.description || product.details || `${baseName} crafted to order with durable direct-to-garment prints by Fantasy Forge Creations.`
  );
  const description = (rawDescription.length >= 15
    ? rawDescription
    : `${baseName} - Official tabletop fantasy merchandise from Fantasy Forge Creations.`
  ).slice(0, 4950);

  const slug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || parentId;
  const canonicalLink = normalizeHttpUrl(product.link, cleanStoreUrl, `/products/${slug}`);
  const fallbackImage = normalizeHttpUrl(
    product.image || product.thumbnail_url,
    cleanStoreUrl,
    '/uploads/Person_wearing_necromaners_dice_club.jpg'
  );

  const brand = stripHtmlTags(product.brand || 'Fantasy Forge Creations').slice(0, 70);
  const productType = stripHtmlTags(product.category || product.product_type || 'Apparel > Graphic Tees').slice(0, 750);
  const googleProductCategory = resolveGoogleCategory(productType, product.google_product_category);
  const itemGroupId = String(product.item_group_id || `FFC-GRP-${parentId}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
  const ageGroup = resolveAgeGroup(productType, product.age_group);
  const gender = resolveGender(product.gender);
  const material = stripHtmlTags(product.material || '100% Airlume Combed Ring-Spun Cotton').slice(0, 200);
  const shippingWeight = String(product.shipping_weight || '8 oz');
  const provider = String(product.provider || product.custom_label_0 || 'printful').toLowerCase();

  const rawVariants = Array.isArray(product.variants) && product.variants.length > 0
    ? product.variants
    : (Array.isArray(product.sync_variants) && product.sync_variants.length > 0
        ? product.sync_variants
        : null);

  const variantEntries = rawVariants
    ? rawVariants
    : [
        {
          id: `${parentId}_std`,
          size: String(product.size || 'One Size').split(',')[0].trim() || 'M',
          color: String(product.color || 'Black').split('/')[0].trim() || 'Black',
          price: product.price,
          sku: product.sku || product.mpn || `FFC-${parentId.toUpperCase()}`,
          availability: product.availability || 'in_stock',
        },
      ];

  const seenOfferIds = new Set<string>();
  const results: NormalizedGmcCatalogItem[] = [];

  variantEntries.forEach((v: any, idx: number) => {
    const rawVarId = String(v.id || v.variant_id || `${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    let offerId = rawVariants
      ? `ffc_${parentId}_${rawVarId}`
      : `ffc_${parentId}`;
    offerId = offerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
    if (seenOfferIds.has(offerId)) {
      offerId = `${offerId.slice(0, 44)}_${idx}`;
    }
    seenOfferIds.add(offerId);

    const parsedSize = stripHtmlTags(v.size || v.options?.size || product.size || 'M').slice(0, 50) || 'One Size';
    const parsedColor = stripHtmlTags(v.color || v.options?.color || product.color || 'Black').slice(0, 80) || 'Black';

    const variantPriceNum = Number(v.retail_price ?? v.price ?? product.retail_price ?? product.price ?? 24.99);
    const price = !isNaN(variantPriceNum) && variantPriceNum > 0 ? Number(variantPriceNum.toFixed(2)) : 24.99;

    const rawSaleNum = product.sale_price !== undefined && product.sale_price !== '' ? Number(product.sale_price) : 0;
    const salePrice = !isNaN(rawSaleNum) && rawSaleNum > 0 && rawSaleNum < price ? Number(rawSaleNum.toFixed(2)) : undefined;

    const variantAvailability = normalizeAvailability(
      v.inStock === false || v.availability_status === 'out_of_stock'
        ? 'out_of_stock'
        : (v.availability || product.availability || 'in_stock')
    );

    const variantImg = normalizeHttpUrl(
      v.image || v.thumbnail_url || product.image || product.thumbnail_url,
      cleanStoreUrl,
      '/uploads/Person_wearing_necromaners_dice_club.jpg'
    );

    const validGtin = isValidNumericGtin(v.gtin || product.gtin);
    const mpn = String(v.sku || v.external_id || product.mpn || product.sku || `FFC-${parentId}-${rawVarId}`)
      .replace(/\s+/g, '-')
      .slice(0, 70);

    // POD / custom apparel items without valid factory GTIN must set identifierExists=false to prevent disapproval
    const explicitIdentifierExists = product.identifier_exists;
    const identifierExists = validGtin
      ? true
      : (explicitIdentifierExists === 'yes' || explicitIdentifierExists === true ? false : false);

    const variantTitle = rawVariants
      ? `${baseName} - ${parsedColor} / ${parsedSize}`.slice(0, 150)
      : baseName.slice(0, 150);

    const variantLink = rawVariants
      ? `${canonicalLink}${canonicalLink.includes('?') ? '&' : '?'}variant=${encodeURIComponent(rawVarId)}`
      : canonicalLink;

    const amountMicros = String(Math.round(price * 1_000_000));
    const saleAmountMicros = salePrice ? String(Math.round(salePrice * 1_000_000)) : undefined;
    const numericWeightOz = parseFloat(shippingWeight) || 8;

    const merchantApiShipping: MerchantApiShippingEntry[] = activeShippingRules
      .filter((r) => r && r.country)
      .map((r) => ({
        country: String(r.country).trim().toUpperCase(),
        service: r.service || 'Standard',
        price: {
          amountMicros: String(Math.round((Number(r.price) || 0) * 1_000_000)),
          currencyCode: (r.currency || 'USD').toUpperCase(),
        },
        ...(r.minHandlingTime !== undefined ? { minHandlingTime: String(r.minHandlingTime) } : {}),
        ...(r.maxHandlingTime !== undefined ? { maxHandlingTime: String(r.maxHandlingTime) } : {}),
        ...(r.minTransitTime !== undefined ? { minTransitTime: String(r.minTransitTime) } : {}),
        ...(r.maxTransitTime !== undefined ? { maxTransitTime: String(r.maxTransitTime) } : {}),
      }));

    const merchantApiInput: MerchantApiProductInput = {
      offerId,
      contentLanguage: 'en',
      feedLabel: 'US',
      productAttributes: {
        title: variantTitle,
        description,
        link: variantLink,
        imageLink: variantImg,
        availability: variantAvailability === 'out_of_stock' ? 'OUT_OF_STOCK' : 'IN_STOCK',
        condition: 'NEW',
        price: {
          amountMicros,
          currencyCode: 'USD',
        },
        ...(saleAmountMicros
          ? {
              salePrice: {
                amountMicros: saleAmountMicros,
                currencyCode: 'USD',
              },
            }
          : {}),
        ...(expirationDate ? { expirationDate } : {}),
        ...(merchantApiShipping.length > 0 ? { shipping: merchantApiShipping } : {}),
        brand,
        ...(validGtin ? { gtins: [validGtin] } : {}),
        mpn,
        identifierExists,
        itemGroupId,
        googleProductCategory,
        productTypes: [productType],
        ageGroup,
        gender,
        color: parsedColor,
        sizes: [parsedSize],
        sizeSystem: 'US',
        sizeTypes: ['REGULAR'],
        material,
        shippingWeight: {
          value: numericWeightOz,
          unit: 'oz',
        },
        customLabel0: provider,
        customLabel1: product.category || 'apparel',
        ...(seasonalThemeId ? { customLabel2: `seasonal:${seasonalThemeId}` } : {}),
      },
    };

    const legacyPayload: GoogleMerchantProductPayload = {
      offerId,
      title: variantTitle,
      description,
      link: variantLink,
      imageLink: variantImg,
      contentLanguage: 'en',
      targetCountry: 'US',
      channel: 'online',
      availability: variantAvailability === 'out_of_stock' ? 'out of stock' : 'in stock',
      condition: 'new',
      googleProductCategory,
      productTypes: [productType],
      brand,
      mpn,
      ...(validGtin ? { gtin: validGtin } : {}),
      identifierExists,
      itemGroupId,
      color: parsedColor,
      sizes: [parsedSize],
      ageGroup: ageGroup.toLowerCase(),
      gender: gender.toLowerCase(),
      material,
      price: {
        value: price.toFixed(2),
        currency: 'USD',
      },
      ...(salePrice
        ? {
            salePrice: {
              value: salePrice.toFixed(2),
              currency: 'USD',
            },
          }
        : {}),
      ...(activeShippingRules.length > 0
        ? {
            shipping: activeShippingRules.map((r) => ({
              country: String(r.country).trim().toUpperCase(),
              service: r.service || 'Standard',
              price: {
                value: Number(r.price || 0).toFixed(2),
                currency: (r.currency || 'USD').toUpperCase(),
              },
            })),
          }
        : {}),
    };

    const partialItem: Omit<NormalizedGmcCatalogItem, 'validation'> = {
      parentId,
      offerId,
      variantId: rawVarId,
      itemGroupId,
      title: variantTitle,
      description,
      link: variantLink,
      imageLink: variantImg,
      price,
      salePrice,
      ...(expirationDate ? { expirationDate } : {}),
      shippingRules: activeShippingRules,
      ...(seasonalThemeId ? { seasonalThemeId } : {}),
      availability: variantAvailability,
      condition: 'new',
      brand,
      googleProductCategory,
      productType,
      gtin: validGtin,
      mpn,
      identifierExists,
      color: parsedColor,
      size: parsedSize,
      ageGroup: ageGroup.toLowerCase(),
      gender: gender.toLowerCase(),
      material,
      shippingWeight,
      provider,
      merchantApiInput,
      legacyPayload,
    };

    results.push({
      ...partialItem,
      validation: validateGmcItem(partialItem),
    });
  });

  return results;
}

/**
 * Legacy single-product transformer preserved for backward compatibility with existing callers
 */
export function transformProductToGoogleContentApi(
  product: any,
  storeUrl: string = 'https://fantasyforge.pro',
  options?: { shippingRules?: GmcShippingRule[] }
): GoogleMerchantProductPayload {
  const expanded = expandProductToGmcVariants(product, storeUrl, options);
  return expanded[0].legacyPayload;
}

/**
 * Converts a legacy GoogleMerchantProductPayload (or Product-like object) to Merchant API v1 ProductInput
 */
export function toMerchantApiProductInput(
  payload: GoogleMerchantProductPayload | MerchantApiProductInput
): MerchantApiProductInput {
  if ('productAttributes' in payload && payload.productAttributes) {
    return payload;
  }
  const p = payload as GoogleMerchantProductPayload;
  const priceNum = Number(p.price?.value || 24.99);
  const saleNum = p.salePrice?.value ? Number(p.salePrice.value) : 0;
  const validGtin = isValidNumericGtin(p.gtin);

  return {
    offerId: p.offerId,
    contentLanguage: p.contentLanguage || 'en',
    feedLabel: p.targetCountry || 'US',
    productAttributes: {
      title: stripHtmlTags(p.title).slice(0, 150),
      description: stripHtmlTags(p.description).slice(0, 4950),
      link: p.link,
      imageLink: p.imageLink,
      availability: p.availability === 'out of stock' ? 'OUT_OF_STOCK' : 'IN_STOCK',
      condition: 'NEW',
      price: {
        amountMicros: String(Math.round((isNaN(priceNum) ? 24.99 : priceNum) * 1_000_000)),
        currencyCode: p.price?.currency || 'USD',
      },
      ...(saleNum > 0 && saleNum < priceNum
        ? {
            salePrice: {
              amountMicros: String(Math.round(saleNum * 1_000_000)),
              currencyCode: p.salePrice?.currency || 'USD',
            },
          }
        : {}),
      ...(Array.isArray(p.shipping) && p.shipping.length > 0
        ? {
            shipping: p.shipping.map((s) => ({
              country: String(s.country || 'US').toUpperCase(),
              service: s.service || 'Standard',
              price: {
                amountMicros: String(Math.round((Number(s.price?.value || 0) || 0) * 1_000_000)),
                currencyCode: s.price?.currency || 'USD',
              },
            })),
          }
        : {}),
      brand: p.brand || 'Fantasy Forge Creations',
      ...(validGtin ? { gtins: [validGtin] } : {}),
      ...(p.mpn ? { mpn: p.mpn } : {}),
      identifierExists: validGtin ? true : Boolean(p.identifierExists),
      ...(p.itemGroupId ? { itemGroupId: p.itemGroupId } : {}),
      ...(p.googleProductCategory ? { googleProductCategory: p.googleProductCategory } : {}),
      ...(p.productTypes ? { productTypes: p.productTypes } : {}),
      ...(p.color ? { color: p.color } : {}),
      ...(p.sizes ? { sizes: p.sizes } : {}),
      ...(p.material ? { material: p.material } : {}),
    },
  };
}

/**
 * Push product node to Google Merchant API v1 (with v1beta fallback) if Service Account OAuth token is provided
 */
export async function insertProductToGoogleMerchant(
  merchantId: string,
  payload: GoogleMerchantProductPayload | MerchantApiProductInput,
  serviceAccountToken?: string,
  dataSourceId?: string
): Promise<{
  success: boolean;
  simulated: boolean;
  endpoint: string;
  gmcId: string;
  status: string;
  apiResponse?: any;
  error?: string;
}> {
  const merchantInput = toMerchantApiProductInput(payload);
  const dsParam = dataSourceId
    ? (dataSourceId.includes('/') ? dataSourceId : `accounts/${merchantId}/dataSources/${dataSourceId}`)
    : `accounts/${merchantId}/dataSources/default`;

  const v1Url = `https://merchantapi.googleapis.com/products/v1/accounts/${merchantId}/productInputs:insert?dataSource=${encodeURIComponent(dsParam)}`;
  const v1BetaUrl = `https://merchantapi.googleapis.com/products/v1beta/accounts/${merchantId}/productInputs:insert?dataSource=${encodeURIComponent(dsParam)}`;

  if (!serviceAccountToken || serviceAccountToken.trim().length < 20) {
    return {
      success: true,
      simulated: true,
      endpoint: v1Url,
      gmcId: `accounts/${merchantId}/productInputs/en~US~${merchantInput.offerId}`,
      status: 'simulated_ready',
      apiResponse: {
        kind: 'merchantapi#productInput',
        name: `accounts/${merchantId}/productInputs/en~US~${merchantInput.offerId}`,
        offerId: merchantInput.offerId,
        note: 'Google Service Account JSON not configured yet. Stored validated Merchant API payload in local simulation.',
      },
    };
  }

  try {
    let usedEndpoint = v1Url;
    let res = await fetch(v1Url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${serviceAccountToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(merchantInput),
    });

    if (res.status === 404) {
      usedEndpoint = v1BetaUrl;
      res = await fetch(v1BetaUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${serviceAccountToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(merchantInput),
      });
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        simulated: false,
        endpoint: usedEndpoint,
        gmcId: `accounts/${merchantId}/productInputs/en~US~${merchantInput.offerId}`,
        status: 'error',
        error: data?.error?.message || `HTTP ${res.status}`,
        apiResponse: data,
      };
    }

    return {
      success: true,
      simulated: false,
      endpoint: usedEndpoint,
      gmcId: data.name || `accounts/${merchantId}/productInputs/en~US~${merchantInput.offerId}`,
      status: 'synced_live',
      apiResponse: data,
    };
  } catch (err: any) {
    return {
      success: false,
      simulated: false,
      endpoint: v1Url,
      gmcId: `accounts/${merchantId}/productInputs/en~US~${merchantInput.offerId}`,
      status: 'error',
      error: err?.message || String(err),
    };
  }
}

/**
 * Delete a product SKU from Google Merchant Center via Merchant API v1 productInputs.delete
 * Used to immediately take down expired or inactive seasonal products.
 */
export async function deleteProductFromGoogleMerchant(
  merchantId: string,
  offerId: string,
  serviceAccountToken?: string,
  dataSourceId?: string
): Promise<{
  success: boolean;
  simulated: boolean;
  gmcId: string;
  error?: string;
}> {
  const dsParam = dataSourceId
    ? (dataSourceId.includes('/') ? dataSourceId : `accounts/${merchantId}/dataSources/${dataSourceId}`)
    : `accounts/${merchantId}/dataSources/default`;

  const gmcName = `accounts/${merchantId}/productInputs/en~US~${offerId}`;
  const v1Url = `https://merchantapi.googleapis.com/products/v1/${gmcName}?dataSource=${encodeURIComponent(dsParam)}`;
  const v1BetaUrl = `https://merchantapi.googleapis.com/products/v1beta/${gmcName}?dataSource=${encodeURIComponent(dsParam)}`;

  if (!serviceAccountToken || serviceAccountToken.trim().length < 20) {
    return {
      success: true,
      simulated: true,
      gmcId: gmcName,
    };
  }

  try {
    let res = await fetch(v1Url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${serviceAccountToken}` },
    });
    if (res.status === 404) {
      res = await fetch(v1BetaUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${serviceAccountToken}` },
      });
    }
    if (res.ok || res.status === 404) {
      return { success: true, simulated: false, gmcId: gmcName };
    }
    const data = await res.json().catch(() => ({}));
    return {
      success: false,
      simulated: false,
      gmcId: gmcName,
      error: data?.error?.message || `HTTP ${res.status}`,
    };
  } catch (err: any) {
    return {
      success: false,
      simulated: false,
      gmcId: gmcName,
      error: err?.message || String(err),
    };
  }
}

/**
 * Rapid Regional Inventory & Price Sync via Merchant API / Content API fast-path
 */
export async function updateGoogleMerchantInventory(
  merchantId: string,
  offerId: string,
  availability: 'in stock' | 'out of stock' | 'in_stock' | 'out_of_stock',
  priceValue?: number,
  serviceAccountToken?: string
): Promise<{
  success: boolean;
  simulated: boolean;
  offerId: string;
  availability: string;
  price?: number;
  endpoint: string;
  latencyMs: number;
  apiResponse?: any;
  error?: string;
}> {
  const startTime = Date.now();
  const normalizedAvail = String(availability || 'in stock').includes('out') ? 'out of stock' : 'in stock';
  const endpoint = `https://shoppingcontent.googleapis.com/content/v2.1/${merchantId}/products/online:en:US:${offerId}/inventories/local`;

  const bodyPayload: any = {
    availability: normalizedAvail,
  };

  if (priceValue !== undefined && !isNaN(priceValue)) {
    bodyPayload.price = {
      value: Number(priceValue).toFixed(2),
      currency: 'USD',
    };
  }

  if (!serviceAccountToken || serviceAccountToken.trim().length < 20) {
    return {
      success: true,
      simulated: true,
      offerId,
      availability: normalizedAvail,
      price: priceValue,
      endpoint,
      latencyMs: Math.max(12, Date.now() - startTime),
      apiResponse: {
        kind: 'content#inventorySetResponse',
        timestamp: new Date().toISOString(),
        availability: normalizedAvail,
        price: bodyPayload.price,
      },
    };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${serviceAccountToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = await res.json().catch(() => ({}));
    return {
      success: res.ok,
      simulated: false,
      offerId,
      availability: normalizedAvail,
      price: priceValue,
      endpoint,
      latencyMs: Date.now() - startTime,
      apiResponse: data,
      error: res.ok ? undefined : (data?.error?.message || `HTTP ${res.status}`),
    };
  } catch (err: any) {
    return {
      success: false,
      simulated: false,
      offerId,
      availability: normalizedAvail,
      price: priceValue,
      endpoint,
      latencyMs: Date.now() - startTime,
      error: err?.message || String(err),
    };
  }
}
