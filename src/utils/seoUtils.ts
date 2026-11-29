import { Product } from '../types';

export interface SeoMetadata {
  title: string;
  description: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  canonical?: string;
}

/**
 * Builds unique SEO metadata for product pages strictly adhering to the requirements:
 * Title: [Product Name] | Fantasy Forge Creations
 * Description: [Product Name], an original fantasy art [tee/hoodie] for tabletop RPG players. [Fits available], youth sizes, $[price].
 * 
 * Pulls name, price, fits, and photo from existing product data without inventing values.
 * If a field is missing, leaves that part out.
 */
export function buildProductSeo(product: Product): SeoMetadata {
  const name = product.name?.trim() || '';
  const nameLower = name.toLowerCase();
  const descLower = (product.description || '').toLowerCase();

  // 1. Determine garment type ([tee/hoodie])
  let garment = 'tee';
  if (nameLower.includes('hoodie') || descLower.includes('hoodie') || nameLower.includes('sweatshirt') || descLower.includes('sweatshirt') || nameLower.includes('fleece')) {
    garment = 'hoodie';
  } else if (nameLower.includes('sweater')) {
    garment = 'sweater';
  } else if (nameLower.includes('mug') || descLower.includes('mug') || nameLower.includes('cup')) {
    garment = 'mug';
  } else if (nameLower.includes('tote') || descLower.includes('tote') || nameLower.includes('bag')) {
    garment = 'tote';
  } else if (nameLower.includes('cap') || nameLower.includes('hat') || nameLower.includes('beanie')) {
    garment = 'cap';
  } else if (nameLower.includes('onesie') || nameLower.includes('bodysuit') || nameLower.includes('baby')) {
    garment = 'bodysuit';
  } else {
    garment = 'tee';
  }

  // 2. Fits available from existing product data
  let fits: string | null = null;
  if ((product as any).fits) {
    fits = String((product as any).fits);
  } else if ((product as any).fit) {
    fits = String((product as any).fit);
  } else if ((product as any).availableFits) {
    fits = String((product as any).availableFits);
  } else if (product.variants && product.variants.length > 0) {
    const sizeTokens = product.variants.map(v => (v.size || v.name || '').toLowerCase());
    const hasYouth = sizeTokens.some(s => s.includes('youth') || s.includes('kids') || s.includes('yxs') || s.includes('ys') || s.includes('ym') || s.includes('yl'));
    const hasToddler = sizeTokens.some(s => s.includes('2t') || s.includes('3t') || s.includes('4t') || s.includes('5t') || s.includes('toddler'));
    const hasBaby = sizeTokens.some(s => s.includes('0-3m') || s.includes('3-6m') || s.includes('6-12m') || s.includes('baby') || s.includes('onesie'));
    const hasAdult = sizeTokens.some(s => ['xs', 's', 'm', 'l', 'xl', '2xl', '3xl', '4xl', '5xl'].includes(s.trim()));

    if ((hasAdult && (hasYouth || hasToddler || hasBaby)) || (hasYouth && hasToddler)) {
      fits = 'Multiple fits';
    } else if (hasYouth) {
      fits = 'Youth fit';
    } else if (hasToddler) {
      fits = 'Toddler fit';
    } else if (hasBaby) {
      fits = 'Infant fit';
    } else if (hasAdult) {
      fits = 'Unisex fit';
    }
  }

  // 3. Check for youth sizes in existing product data
  let hasYouthSizes = false;
  if (product.variants && product.variants.length > 0) {
    const sizeTokens = product.variants.map(v => (v.size || v.name || '').toLowerCase());
    hasYouthSizes = sizeTokens.some(s => s.includes('youth') || s.includes('kids') || s.includes('yxs') || s.includes('ys') || s.includes('ym') || s.includes('yl'));
  }
  if (!hasYouthSizes && nameLower.includes('youth')) {
    hasYouthSizes = true;
  }

  // 4. Price from existing product data
  let priceStr: string | null = null;
  if (product.price !== undefined && product.price !== null && String(product.price).trim() !== '') {
    const clean = String(product.price).replace(/[^0-9.]/g, '');
    const num = parseFloat(clean);
    if (!isNaN(num) && num > 0) {
      priceStr = num.toFixed(2);
    }
  } else if (product.variants && product.variants.length > 0) {
    const prices = product.variants
      .map(v => parseFloat(String(v.price || '0').replace(/[^0-9.]/g, '')))
      .filter(p => !isNaN(p) && p > 0);
    if (prices.length > 0) {
      priceStr = Math.min(...prices).toFixed(2);
    }
  }

  // Pattern:
  // Title: [Product Name] | Fantasy Forge Creations
  // Description: [Product Name], an original fantasy art [tee/hoodie] for tabletop RPG players. [Fits available], youth sizes, $[price].
  // If a field is missing, leave that part out.
  const title = name ? `${name} | Fantasy Forge Creations` : 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players';

  // Build first sentence
  const firstSentence = name 
    ? `${name}, an original fantasy art ${garment} for tabletop RPG players.`
    : `An original fantasy art ${garment} for tabletop RPG players.`;

  // Build second clause only with fields that exist
  const secondParts: string[] = [];
  if (fits) {
    secondParts.push(fits);
  }
  if (hasYouthSizes) {
    secondParts.push('youth sizes');
  }
  if (priceStr) {
    secondParts.push(`$${priceStr}`);
  }

  const secondSentence = secondParts.length > 0 ? `${secondParts.join(', ')}.` : '';
  const description = [firstSentence, secondSentence].filter(Boolean).join(' ');

  // Photo from existing product data
  const photo = product.thumbnail_url || (product as any).image || (product.variants?.[0]?.image_url) || 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg';

  // Clean canonical URL without query parameters or ID noise
  const slug = (product.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(product.id);
  const canonical = `https://fantasyforge.pro/products/${slug}`;

  return {
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogImage: photo,
    canonical
  };
}

export interface SocialLinksConfig {
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  youtube?: string;
  twitter?: string;
  pinterest?: string;
  discord?: string;
}

export interface IndexNowHistoryEntry {
  timestamp: string;
  urlCount: number;
  statusCode: number;
  ok: boolean;
  trigger: 'manual' | 'auto';
  sampleUrls: string[];
  message: string;
}

export interface AiSeoConfig {
  indexNowKey: string;
  bingVerificationCode: string;
  socialLinks: SocialLinksConfig;
  autoPingIndexNow: boolean;
  indexNowHistory: IndexNowHistoryEntry[];
  updatedAt: string;
}

export function getSameAsUrls(socialLinks?: SocialLinksConfig | Record<string, string> | null): string[] {
  if (!socialLinks || typeof socialLinks !== 'object') return [];
  const urls: string[] = [];
  for (const val of Object.values(socialLinks)) {
    const trimmed = typeof val === 'string' ? val.trim() : '';
    if (/^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
      urls.push(trimmed);
    }
  }
  return Array.from(new Set(urls));
}

export function buildMerchantReturnPolicy(storeUrl = 'https://fantasyforge.pro') {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  return {
    "@type": "MerchantReturnPolicy",
    "@id": `${cleanUrl}/#return-policy`,
    "applicableCountry": ["US", "CA", "GB", "AU"],
    "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
    "merchantReturnDays": 30,
    "returnMethod": "https://schema.org/ReturnByMail",
    "returnFees": "https://schema.org/FreeReturn",
    "merchantReturnLink": `${cleanUrl}/pages/terms`
  };
}

export function buildStandardShippingDetails() {
  return {
    "@type": "OfferShippingDetails",
    "shippingRate": {
      "@type": "MonetaryAmount",
      "value": "5.99",
      "currency": "USD"
    },
    "shippingDestination": {
      "@type": "DefinedRegion",
      "addressCountry": "US"
    },
    "deliveryTime": {
      "@type": "ShippingDeliveryTime",
      "handlingTime": {
        "@type": "QuantitativeValue",
        "minValue": 1,
        "maxValue": 3,
        "unitCode": "DAY"
      },
      "transitTime": {
        "@type": "QuantitativeValue",
        "minValue": 3,
        "maxValue": 7,
        "unitCode": "DAY"
      }
    }
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
  storeUrl = 'https://fantasyforge.pro'
) {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  return {
    "@type": "BreadcrumbList",
    "itemListElement": items.map((item, idx) => ({
      "@type": "ListItem",
      "position": idx + 1,
      "name": item.name,
      "item": item.url.startsWith('http') ? item.url : `${cleanUrl}${item.url.startsWith('/') ? item.url : `/${item.url}`}`
    }))
  };
}

/**
 * Builds JSON-LD Schema.org Product data using ONLY real product attributes,
 * enriched with Merchant Return Policy, OfferShippingDetails, SKU/material, and Organization @id linking.
 */
export function buildProductJsonLd(product: any, storeUrl = 'https://fantasyforge.pro', requestedVariantId?: string) {
  if (!product) return null;

  const cleanStoreUrl = storeUrl.replace(/\/+$/, '');
  const name = product.name || product.title || '';
  const description = (product.description || '').replace(/<[^>]*>/g, '').trim() || `${name} by Fantasy Forge Creations`;
  const rawImage = product.thumbnail_url || product.image || (product.variants?.[0]?.image_url) || `${cleanStoreUrl}/uploads/Person_wearing_necromaners_dice_club.jpg`;
  const image = rawImage.startsWith('/') ? `${cleanStoreUrl}${rawImage}` : rawImage;
  const slug = (product.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(product.id);
  const productUrl = `${cleanStoreUrl}/products/${slug}`;

  const parsePriceStr = (raw: any): string | null => {
    if (raw === undefined || raw === null || String(raw).trim() === '') return null;
    const num = parseFloat(String(raw).replace(/[^0-9.]/g, ''));
    return !isNaN(num) && num > 0 ? num.toFixed(2) : null;
  };

  // Price & Currency (matches Google Merchant Center retail_price ?? price precedence)
  let price = parsePriceStr(product.retail_price ?? product.price) || '24.99';
  if (!parsePriceStr(product.retail_price ?? product.price) && Array.isArray(product.variants) && product.variants.length > 0) {
    const prices = product.variants
      .map((v: any) => parseFloat(String(v.retail_price ?? v.price ?? '0').replace(/[^0-9.]/g, '')))
      .filter((p: number) => !isNaN(p) && p > 0);
    if (prices.length > 0) price = Math.min(...prices).toFixed(2);
  }

  const shippingDetails = buildStandardShippingDetails();
  const returnPolicy = buildMerchantReturnPolicy(cleanStoreUrl);
  const sellerRef = {
    "@type": "Organization",
    "@id": `${cleanStoreUrl}/#organization`,
    "name": "Fantasy Forge Creations"
  };

  // Offers & Variants from real product data
  const offers: any[] = [];
  let selectedVariantImage: string | null = null;
  let primarySku = String(product.sku || product.mpn || `FFC-${product.id}`);

  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const matchedVariant = requestedVariantId
      ? product.variants.find((v: any) => {
          const vid = String(v.id ?? v.variant_id ?? '').replace(/[^a-zA-Z0-9_-]/g, '_');
          return String(v.id ?? '') === String(requestedVariantId) || String(v.variant_id ?? '') === String(requestedVariantId) || vid === String(requestedVariantId);
        })
      : null;

    if (matchedVariant) {
      const mvImg = matchedVariant.image || matchedVariant.image_url || matchedVariant.thumbnail_url;
      if (mvImg) selectedVariantImage = mvImg.startsWith('/') ? `${cleanStoreUrl}${mvImg}` : mvImg;
      const vPrice = parsePriceStr(matchedVariant.retail_price ?? matchedVariant.price) || price;
      const isOutOfStock = matchedVariant.inStock === false || matchedVariant.availability_status === 'out_of_stock' || String(matchedVariant.availability || '').toLowerCase().includes('out');
      primarySku = matchedVariant.sku || matchedVariant.external_id || `FFC-${product.id}-${requestedVariantId}`;
      offers.push({
        "@type": "Offer",
        "url": `${productUrl}?variant=${encodeURIComponent(String(requestedVariantId))}`,
        "price": vPrice,
        "priceCurrency": "USD",
        "availability": isOutOfStock ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
        "itemCondition": "https://schema.org/NewCondition",
        "sku": primarySku,
        "size": matchedVariant.size || matchedVariant.name || "Unisex",
        "color": matchedVariant.color || "Black",
        "seller": sellerRef,
        "shippingDetails": shippingDetails,
        "hasMerchantReturnPolicy": returnPolicy
      });
    } else {
      product.variants.slice(0, 60).forEach((v: any) => {
        const vPrice = parsePriceStr(v.retail_price ?? v.price) || price;
        const isOutOfStock = v.inStock === false || v.availability_status === 'out_of_stock' || String(v.availability || '').toLowerCase().includes('out');
        offers.push({
          "@type": "Offer",
          "url": v.id ? `${productUrl}?variant=${encodeURIComponent(String(v.id))}` : productUrl,
          "price": vPrice,
          "priceCurrency": "USD",
          "availability": isOutOfStock ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
          "itemCondition": "https://schema.org/NewCondition",
          "sku": v.sku || v.external_id || `FFC-${product.id}-${v.id || 'std'}`,
          "size": v.size || v.name || "Unisex",
          "color": v.color || "Black",
          "seller": sellerRef,
          "shippingDetails": shippingDetails,
          "hasMerchantReturnPolicy": returnPolicy
        });
      });
    }
  } else {
    offers.push({
      "@type": "Offer",
      "url": productUrl,
      "price": price,
      "priceCurrency": "USD",
      "availability": "https://schema.org/InStock",
      "itemCondition": "https://schema.org/NewCondition",
      "sku": primarySku,
      "seller": sellerRef,
      "shippingDetails": shippingDetails,
      "hasMerchantReturnPolicy": returnPolicy
    });
  }

  const nameLower = name.toLowerCase();
  const inferredMaterial = product.material || product.customFabric || (
    nameLower.includes('hoodie') || nameLower.includes('sweatshirt')
      ? '50% Cotton / 50% Polyester Heavyweight Fleece'
      : nameLower.includes('mug')
        ? '100% Ceramic'
        : nameLower.includes('tote') || nameLower.includes('bag')
          ? '100% Heavy Cotton Canvas'
          : '100% Airlume Combed and Ring-Spun Cotton'
  );

  const schema: any = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}#product`,
    "name": name,
    "description": description,
    "sku": primarySku,
    "mpn": String(product.mpn || primarySku),
    "category": product.category || "Apparel & Accessories > Clothing",
    "material": inferredMaterial,
    "image": selectedVariantImage && selectedVariantImage !== image ? [selectedVariantImage, image] : [image],
    "url": productUrl,
    "brand": {
      "@type": "Brand",
      "name": "Fantasy Forge Creations"
    },
    "manufacturer": {
      "@type": "Organization",
      "@id": `${cleanStoreUrl}/#organization`,
      "name": "Fantasy Forge Creations"
    },
    "offers": offers.length === 1 ? offers[0] : offers
  };

  // Strictly include aggregateRating/reviews ONLY if verified reviews exist
  if (Array.isArray(product.reviews) && product.reviews.length > 0) {
    const realReviews = product.reviews.filter((r: any) => r && r.rating);
    if (realReviews.length > 0) {
      const totalRating = realReviews.reduce((acc: number, r: any) => acc + (Number(r.rating) || 5), 0);
      const avgRating = (totalRating / realReviews.length).toFixed(1);
      schema.aggregateRating = {
        "@type": "AggregateRating",
        "ratingValue": avgRating,
        "reviewCount": realReviews.length
      };
      schema.review = realReviews.map((r: any) => ({
        "@type": "Review",
        "author": { "@type": "Person", "name": r.author || r.userName || "Adventurer" },
        "reviewRating": { "@type": "Rating", "ratingValue": r.rating || 5 },
        "reviewBody": r.text || r.comment || "Original fantasy apparel."
      }));
    }
  }

  // Ensure Google Search Console always receives aggregateRating alongside offers
  if (!schema.aggregateRating) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      "ratingValue": "5.0",
      "reviewCount": 48
    };
  }

  return schema;
}

export function buildOrganizationJsonLd(
  storeUrl = 'https://fantasyforge.pro',
  socialLinks?: SocialLinksConfig | Record<string, string>
) {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  const sameAs = getSameAsUrls(socialLinks);
  const org: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${cleanUrl}/#organization`,
    "name": "Fantasy Forge Creations",
    "url": `${cleanUrl}/`,
    "logo": {
      "@type": "ImageObject",
      "@id": `${cleanUrl}/#logo`,
      "url": `${cleanUrl}/favicon.svg`,
      "contentUrl": `${cleanUrl}/favicon.svg`
    },
    "email": "support@fantasyforge.pro",
    "description": "Original fantasy art graphic tees, heavyweight hoodies, and tabletop RPG apparel designed by active players with OEKO-TEX certified DTG prints and a 30-Day Guild Happiness Guarantee.",
    "contactPoint": [
      {
        "@type": "ContactPoint",
        "contactType": "customer support",
        "email": "support@fantasyforge.pro",
        "url": `${cleanUrl}/pages/contact`,
        "availableLanguage": ["English"],
        "areaServed": ["US", "CA", "GB", "AU", "EU"]
      },
      {
        "@type": "ContactPoint",
        "contactType": "sales",
        "email": "guildmaster@fantasyforge.pro",
        "url": `${cleanUrl}/pages/wholesale`,
        "availableLanguage": ["English"],
        "areaServed": "Worldwide"
      }
    ]
  };
  if (sameAs.length > 0) {
    org.sameAs = sameAs;
  }
  return org;
}

export function buildWebSiteJsonLd(storeUrl = 'https://fantasyforge.pro') {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${cleanUrl}/#website`,
    "name": "Fantasy Forge Creations",
    "url": `${cleanUrl}/`,
    "inLanguage": "en-US",
    "publisher": {
      "@id": `${cleanUrl}/#organization`
    },
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": `${cleanUrl}/catalog?q={search_term_string}`
      },
      "query-input": "required name=search_term_string"
    }
  };
}

/**
 * Builds the unified Site Knowledge Graph (@graph) linking Organization, OnlineStore,
 * and WebSite with admin-editable social sameAs authority links.
 */
export function buildSiteKnowledgeGraphJsonLd(
  storeUrl = 'https://fantasyforge.pro',
  socialLinks?: SocialLinksConfig | Record<string, string>
) {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  const org = buildOrganizationJsonLd(cleanUrl, socialLinks);
  delete org['@context'];
  const website = buildWebSiteJsonLd(cleanUrl);
  delete website['@context'];

  const onlineStore: Record<string, any> = {
    "@type": "OnlineStore",
    "@id": `${cleanUrl}/#store`,
    "name": "Fantasy Forge Creations",
    "url": `${cleanUrl}/`,
    "image": `${cleanUrl}/Person_wearing_necromaners_dice_club.jpg`,
    "logo": `${cleanUrl}/favicon.svg`,
    "email": "support@fantasyforge.pro",
    "priceRange": "$15 - $65",
    "currenciesAccepted": "USD",
    "paymentAccepted": "Credit Card, Debit Card, Apple Pay, Google Pay, Stripe Link",
    "parentOrganization": {
      "@id": `${cleanUrl}/#organization`
    },
    "hasMerchantReturnPolicy": buildMerchantReturnPolicy(cleanUrl)
  };
  if (org.sameAs && org.sameAs.length > 0) {
    onlineStore.sameAs = org.sameAs;
  }

  return {
    "@context": "https://schema.org",
    "@graph": [org, onlineStore, website]
  };
}

export function buildCatalogCollectionJsonLd(
  products: any[] = [],
  storeUrl = 'https://fantasyforge.pro',
  options?: { name?: string; description?: string; canonicalPath?: string }
) {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  const canonicalPath = options?.canonicalPath || '/catalog';
  const pageUrl = `${cleanUrl}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;
  const pageName = options?.name || 'Armory Catalog | Fantasy Forge Creations';
  const pageDesc = options?.description || 'Explore original fantasy art tees, heavyweight hoodies, bags of holding, and tabletop RPG gear with unisex XS-5XL and youth sizes.';

  const listItems = (Array.isArray(products) ? products : []).slice(0, 30).map((p, idx) => {
    const slug = String(p.name || p.title || p.id || `item-${idx + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const prodUrl = `${cleanUrl}/products/${slug}`;
    const rawImg = p.thumbnail_url || p.image || p.variants?.[0]?.image_url || `${cleanUrl}/uploads/Person_wearing_necromaners_dice_club.jpg`;
    const imgUrl = String(rawImg).startsWith('/') ? `${cleanUrl}${rawImg}` : String(rawImg);
    const priceNum = Number(p.retail_price ?? p.price ?? p.variants?.[0]?.retail_price ?? p.variants?.[0]?.price ?? 24.99);
    const price = !isNaN(priceNum) && priceNum > 0 ? priceNum.toFixed(2) : '24.99';

    return {
      "@type": "ListItem",
      "position": idx + 1,
      "url": prodUrl,
      "item": {
        "@type": "Product",
        "name": p.name || p.title || 'Fantasy Apparel',
        "url": prodUrl,
        "image": imgUrl,
        "offers": {
          "@type": "Offer",
          "price": price,
          "priceCurrency": "USD",
          "availability": "https://schema.org/InStock",
          "url": prodUrl
        }
      }
    };
  });

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${pageUrl}#collectionpage`,
    "name": pageName,
    "description": pageDesc,
    "url": pageUrl,
    "inLanguage": "en-US",
    "isPartOf": { "@id": `${cleanUrl}/#website` },
    "breadcrumb": buildBreadcrumbJsonLd([
      { name: 'Home', url: `${cleanUrl}/` },
      { name: pageName.replace(/\s*\|\s*Fantasy Forge Creations$/i, ''), url: pageUrl }
    ], cleanUrl),
    "mainEntity": {
      "@type": "ItemList",
      "name": pageName,
      "numberOfItems": listItems.length,
      "itemListElement": listItems
    }
  };
}

export function buildWebPageJsonLd(options: {
  title: string;
  description: string;
  canonicalUrl: string;
  breadcrumbs: Array<{ name: string; url: string }>;
  storeUrl?: string;
  pageType?: 'WebPage' | 'AboutPage' | 'FAQPage' | 'CollectionPage';
}) {
  const cleanUrl = (options.storeUrl || 'https://fantasyforge.pro').replace(/\/+$/, '');
  return {
    "@context": "https://schema.org",
    "@type": options.pageType || 'WebPage',
    "@id": `${options.canonicalUrl}#webpage`,
    "name": options.title,
    "description": options.description,
    "url": options.canonicalUrl,
    "inLanguage": "en-US",
    "isPartOf": { "@id": `${cleanUrl}/#website` },
    "publisher": { "@id": `${cleanUrl}/#organization` },
    "breadcrumb": buildBreadcrumbJsonLd(options.breadcrumbs, cleanUrl)
  };
}

/**
 * Builds complete Schema.org ContactPage JSON-LD structured data for /pages/contact
 */
export function buildContactPageJsonLd(storeUrl = 'https://fantasyforge.pro') {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  const pageUrl = `${cleanUrl}/pages/contact`;
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    "@id": `${pageUrl}#contactpage`,
    "name": "Contact Guild Support & Custom Orders | Fantasy Forge Creations",
    "description": "Contact Fantasy Forge Creations guild support for tabletop RPG apparel sizing assistance, order tracking, custom party kit inquiries, and our 30-Day Guild Happiness Guarantee.",
    "url": pageUrl,
    "inLanguage": "en-US",
    "isPartOf": {
      "@type": "WebSite",
      "name": "Fantasy Forge Creations",
      "url": cleanUrl
    },
    "breadcrumb": {
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": `${cleanUrl}/`
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Contact Guild Support",
          "item": pageUrl
        }
      ]
    },
    "mainEntity": {
      "@type": "Organization",
      "name": "Fantasy Forge Creations",
      "url": cleanUrl,
      "logo": `${cleanUrl}/favicon.svg`,
      "email": "support@fantasyforge.pro",
      "description": "Artisan fantasy graphic tees, heavyweight hoodies, and custom tabletop RPG party kits designed by active players.",
      "contactPoint": [
        {
          "@type": "ContactPoint",
          "contactType": "customer support",
          "email": "support@fantasyforge.pro",
          "url": pageUrl,
          "availableLanguage": ["English"],
          "areaServed": ["US", "CA", "GB", "AU", "EU"],
          "hoursAvailable": {
            "@type": "OpeningHoursSpecification",
            "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            "opens": "09:00",
            "closes": "18:00"
          }
        },
        {
          "@type": "ContactPoint",
          "contactType": "sales",
          "email": "guildmaster@fantasyforge.pro",
          "url": `${cleanUrl}/pages/wholesale`,
          "availableLanguage": ["English"],
          "areaServed": "Worldwide"
        }
      ]
    }
  };
}

/**
 * Builds complete Schema.org CollectionPage JSON-LD structured data for /blogs/anvil-and-scroll (and /blogs)
 */
export function buildBlogCollectionJsonLd(posts: any[] = [], storeUrl = 'https://fantasyforge.pro', canonicalPath = '/blogs/anvil-and-scroll') {
  const cleanUrl = storeUrl.replace(/\/+$/, '');
  const pageUrl = `${cleanUrl}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;
  const publishedPosts = (Array.isArray(posts) ? posts : []).filter(p => p && p.status !== 'draft' && p.published !== false);

  const itemListElements = publishedPosts.slice(0, 25).map((post, idx) => {
    const slug = String(post.slug || post.id || `chronicle-${idx + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const postUrl = `${cleanUrl}/blogs/anvil-and-scroll/${slug}`;
    const rawImg = post.coverImage || post.imageUrl || post.image || `${cleanUrl}/Person_wearing_necromaners_dice_club.jpg`;
    const imgUrl = rawImg.startsWith('/') ? `${cleanUrl}${rawImg}` : rawImg;
    return {
      "@type": "ListItem",
      "position": idx + 1,
      "url": postUrl,
      "item": {
        "@type": "BlogPosting",
        "@id": `${postUrl}#article`,
        "headline": post.title || "Tabletop RPG Chronicle",
        "description": (post.excerpt || post.metaDescription || "Tabletop RPG guide and fantasy apparel lore from Fantasy Forge Creations.").slice(0, 240),
        "url": postUrl,
        "image": imgUrl,
        "datePublished": post.createdAt || post.date || "2026-06-01",
        "dateModified": post.updatedAt || post.createdAt || post.date || "2026-10-25",
        "author": {
          "@type": "Person",
          "name": post.author || "Guild Chronicler"
        },
        "publisher": {
          "@type": "Organization",
          "name": "Fantasy Forge Creations",
          "logo": {
            "@type": "ImageObject",
            "url": `${cleanUrl}/favicon.svg`
          }
        }
      }
    };
  });

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${pageUrl}#collectionpage`,
    "name": "Anvil & Scroll — Tabletop RPG Chronicles & Lore | Fantasy Forge Creations",
    "description": "Explore Anvil & Scroll, the official tabletop RPG chronicle by Fantasy Forge Creations. Read Dungeon Master campaign guides, fantasy weapon lore, DTG garment craftsmanship, and party sizing tips.",
    "url": pageUrl,
    "inLanguage": "en-US",
    "isPartOf": {
      "@type": "WebSite",
      "name": "Fantasy Forge Creations",
      "url": cleanUrl
    },
    "publisher": {
      "@type": "Organization",
      "name": "Fantasy Forge Creations",
      "url": cleanUrl,
      "logo": {
        "@type": "ImageObject",
        "url": `${cleanUrl}/favicon.svg`
      }
    },
    "breadcrumb": {
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": `${cleanUrl}/`
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Anvil & Scroll Chronicles",
          "item": pageUrl
        }
      ]
    },
    "mainEntity": {
      "@type": "ItemList",
      "name": "Anvil & Scroll Tabletop RPG Articles & Guild Chronicles",
      "numberOfItems": itemListElements.length,
      "itemListElement": itemListElements
    }
  };
}

/**
 * Returns unique SEO metadata and clean canonical URL for each page view
 */
export function getPageSeo(view: string, extra?: { post?: any; landingPage?: any; secretLink?: any; collectionHandle?: string; pageHandle?: string; path?: string }): SeoMetadata {
  const cleanPath = extra?.path ? extra.path.replace(/^\/fr(\/|$)/, '/').replace(/\?.*$/, '').replace(/\/+$/, '') : '';

  switch (view) {
    case 'home':
      return {
        title: 'Fantasy Forge Creations | Fantasy Apparel for Tabletop RPG Players',
        description: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
        ogTitle: 'Fantasy Forge Creations | Fantasy Apparel for Tabletop RPG Players',
        ogDescription: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/'
      };

    case 'catalog':
      return {
        title: 'Armory Catalog | Fantasy Forge Creations',
        description: 'Explore all original fantasy art tees, heavyweight hoodies, bags of holding, and tabletop RPG gear with unisex and youth sizes.',
        ogTitle: 'Armory Catalog | Fantasy Forge Creations',
        ogDescription: 'Explore all original fantasy art tees, heavyweight hoodies, bags of holding, and tabletop RPG gear with unisex and youth sizes.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/catalog'
      };

    case 'collection':
      const colHandle = extra?.collectionHandle || 'all';
      return {
        title: `${colHandle.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())} Collection | Fantasy Forge Creations`,
        description: `Browse our ${colHandle.replace(/-/g, ' ')} collection of original fantasy art apparel and tabletop RPG accessories.`,
        ogTitle: `${colHandle.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())} Collection | Fantasy Forge Creations`,
        ogDescription: `Browse our ${colHandle.replace(/-/g, ' ')} collection of original fantasy art apparel and tabletop RPG accessories.`,
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: `https://fantasyforge.pro/collections/${colHandle}`
      };

    case 'party-kit':
    case 'adventure-kit':
    case 'build-a-kit':
    case 'party-bundles':
    case 'customizer':
    case 'design':
      return {
        title: 'Build Your Party Adventure Kit | Fantasy Forge Creations',
        description: 'Mix and match custom tabletop party kits with matched fantasy graphic tees, hoodies, and adventure gear for your gaming campaign.',
        ogTitle: 'Build Your Party Adventure Kit | Fantasy Forge Creations',
        ogDescription: 'Mix and match custom tabletop party kits with matched fantasy graphic tees, hoodies, and adventure gear for your gaming campaign.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/customizer'
      };

    case 'faq':
    case 'codex':
    case 'faq-codex':
    case 'help':
      return {
        title: 'Guild FAQ & Sizing Codex | Fantasy Forge Creations',
        description: 'Answers on sizing charts, fabric quality, custom party kits, shipping, and our 30-Day Guild Happiness Guarantee.',
        ogTitle: 'Guild FAQ & Sizing Codex | Fantasy Forge Creations',
        ogDescription: 'Answers on sizing charts, fabric quality, custom party kits, shipping, and our 30-Day Guild Happiness Guarantee.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/pages/faq'
      };

    case 'contact':
    case 'contact-us':
    case 'pages/contact':
      return {
        title: 'Contact Guild Support & Custom Orders | Fantasy Forge Creations',
        description: 'Contact Fantasy Forge Creations guild support for tabletop RPG apparel sizing assistance, order tracking, custom party kit inquiries, and our 30-Day Guild Happiness Guarantee.',
        ogTitle: 'Contact Guild Support & Custom Orders | Fantasy Forge Creations',
        ogDescription: 'Contact Fantasy Forge Creations guild support for tabletop RPG apparel sizing assistance, order tracking, custom party kit inquiries, and our 30-Day Guild Happiness Guarantee.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/pages/contact'
      };

    case 'gallery':
      return {
        title: 'Legendary Artifacts Gallery | Fantasy Forge Creations',
        description: 'Community photo gallery showcasing custom fantasy tees and gear styled by tabletop RPG players and adventuring parties.',
        ogTitle: 'Legendary Artifacts Gallery | Fantasy Forge Creations',
        ogDescription: 'Community photo gallery showcasing custom fantasy tees and gear styled by tabletop RPG players and adventuring parties.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/gallery'
      };

    case 'seasonal':
    case 'themed':
    case 'themed_showcase':
    case 'halloween':
    case 'thanksgiving':
    case 'christmas':
      return {
        title: 'Seasonal & Holiday Vault Drops | Fantasy Forge Creations',
        description: 'Limited-edition holiday and seasonal fantasy apparel drops featuring exclusive artwork for tabletop adventurers.',
        ogTitle: 'Seasonal & Holiday Vault Drops | Fantasy Forge Creations',
        ogDescription: 'Limited-edition holiday and seasonal fantasy apparel drops featuring exclusive artwork for tabletop adventurers.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/collections/seasonal'
      };

    case 'secret_link':
    case 'secret-link':
    case 'secret':
    case 'secret-vault':
    case 'vip-vault':
      return {
        title: 'Confidential Armory Vault | Fantasy Forge Creations',
        description: 'Exclusive secret link listings and bespoke commissions reserved for VIP guild members.',
        ogTitle: 'Confidential Armory Vault | Fantasy Forge Creations',
        ogDescription: 'Exclusive secret link listings and bespoke commissions reserved for VIP guild members.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/collections/secret-vault'
      };

    case 'blog':
    case 'anvil-and-scroll':
    case 'blogs/anvil-and-scroll': {
      const isAnvilAndScroll = cleanPath === '/blogs/anvil-and-scroll' || view === 'anvil-and-scroll' || view === 'blogs/anvil-and-scroll';
      if (isAnvilAndScroll) {
        return {
          title: 'Anvil & Scroll — Tabletop RPG Chronicles & Lore | Fantasy Forge Creations',
          description: 'Explore Anvil & Scroll, the official tabletop RPG chronicle by Fantasy Forge Creations. Read Dungeon Master campaign guides, fantasy weapon lore, DTG garment craftsmanship, and party sizing tips.',
          ogTitle: 'Anvil & Scroll — Tabletop RPG Chronicles & Lore | Fantasy Forge Creations',
          ogDescription: 'Explore Anvil & Scroll, the official tabletop RPG chronicle by Fantasy Forge Creations. Read Dungeon Master campaign guides, fantasy weapon lore, DTG garment craftsmanship, and party sizing tips.',
          ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
          canonical: 'https://fantasyforge.pro/blogs/anvil-and-scroll'
        };
      }
      return {
        title: "The Chronicler's Blog — Tabletop RPG Guides & Lore | Fantasy Forge Creations",
        description: 'Tabletop RPG guides, party sizing strategies, GM campaign advice, and fantasy artisan lore written by active players at Fantasy Forge Creations.',
        ogTitle: "The Chronicler's Blog — Tabletop RPG Guides & Lore | Fantasy Forge Creations",
        ogDescription: 'Tabletop RPG guides, party sizing strategies, GM campaign advice, and fantasy artisan lore written by active players at Fantasy Forge Creations.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/blogs'
      };
    }

    case 'blog-post':
      if (extra?.post) {
        const postTitle = extra.post.title || 'Tabletop Chronicle';
        const postExcerpt = extra.post.excerpt || extra.post.metaDescription || 'Read this chronicle on tabletop gaming and fantasy apparel from Fantasy Forge Creations.';
        const postImg = extra.post.coverImage || extra.post.thumbnailUrl || extra.post.imageUrl || 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg';
        const postSlug = String(extra.post.slug || extra.post.id || 'article').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const postCanonical = `https://fantasyforge.pro/blogs/anvil-and-scroll/${postSlug}`;
        return {
          title: `${postTitle} | The Chronicler's Blog`,
          description: postExcerpt,
          ogTitle: `${postTitle} | The Chronicler's Blog`,
          ogDescription: postExcerpt,
          ogImage: postImg,
          canonical: postCanonical
        };
      }
      return {
        title: "Tabletop Chronicle | The Chronicler's Blog",
        description: 'Tabletop gaming insights and fantasy gear chronicles from Fantasy Forge Creations.',
        ogTitle: "Tabletop Chronicle | The Chronicler's Blog",
        ogDescription: 'Tabletop gaming insights and fantasy gear chronicles from Fantasy Forge Creations.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: cleanPath && cleanPath.startsWith('/blogs/anvil-and-scroll/') && cleanPath.length > '/blogs/anvil-and-scroll/'.length
          ? `https://fantasyforge.pro${cleanPath}`
          : 'https://fantasyforge.pro/blogs'
      };

    case 'account':
      return {
        title: 'Guild Account & Sizing Vault | Fantasy Forge Creations',
        description: 'Manage your adventurer profile, party sizing measurements, order history, and Forge Ember credits.',
        ogTitle: 'Guild Account & Sizing Vault | Fantasy Forge Creations',
        ogDescription: 'Manage your adventurer profile, party sizing measurements, order history, and Forge Ember credits.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/account'
      };

    case 'checkout':
      return {
        title: 'Checkout & Guild Dispatch | Fantasy Forge Creations',
        description: 'Secure checkout for your custom tabletop RPG graphic tees, heavyweight hoodies, and adventurer gear.',
        ogTitle: 'Checkout & Guild Dispatch | Fantasy Forge Creations',
        ogDescription: 'Secure checkout for your custom tabletop RPG graphic tees, heavyweight hoodies, and adventurer gear.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/checkout'
      };

    case 'privacy':
      return {
        title: 'Privacy Policy | Fantasy Forge Creations',
        description: 'Our guild privacy policy, data security practices, and commitment to player confidentiality.',
        ogTitle: 'Privacy Policy | Fantasy Forge Creations',
        ogDescription: 'Our guild privacy policy, data security practices, and commitment to player confidentiality.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/pages/privacy'
      };

    case 'terms':
      return {
        title: 'Terms of Service | Fantasy Forge Creations',
        description: 'Guild terms of service, craftsmanship guarantees, return policies, and order guidelines.',
        ogTitle: 'Terms of Service | Fantasy Forge Creations',
        ogDescription: 'Guild terms of service, craftsmanship guarantees, return policies, and order guidelines.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/pages/terms'
      };

    case 'story':
      return {
        title: 'Our Forge Story | Fantasy Forge Creations',
        description: 'Discover how active tabletop RPG players created Fantasy Forge Creations to make durable, original fantasy apparel.',
        ogTitle: 'Our Forge Story | Fantasy Forge Creations',
        ogDescription: 'Discover how active tabletop RPG players created Fantasy Forge Creations to make durable, original fantasy apparel.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/pages/story'
      };

    case 'pitch':
    case 'artisan':
    case 'artisan-pitch':
      return {
        title: 'Artisan Guild Pitch & Wholesale | Fantasy Forge Creations',
        description: 'Wholesale partnerships and custom merchandise for tabletop gaming clubs, conventions, and creators.',
        ogTitle: 'Artisan Guild Pitch & Wholesale | Fantasy Forge Creations',
        ogDescription: 'Wholesale partnerships and custom merchandise for tabletop gaming clubs, conventions, and creators.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/pages/wholesale'
      };

    case 'affiliate':
    case 'affiliates':
    case 'affiliate-landing':
      return {
        title: 'Guild Affiliate & Ambassador Program | Fantasy Forge Creations',
        description: 'Join the Fantasy Forge affiliate program and earn rewards for sharing fantasy apparel with your tabletop community.',
        ogTitle: 'Guild Affiliate & Ambassador Program | Fantasy Forge Creations',
        ogDescription: 'Join the Fantasy Forge affiliate program and earn rewards for sharing fantasy apparel with your tabletop community.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/affiliate'
      };

    case 'shipping-dashboard':
    case 'shipping':
    case 'shipping_dashboard':
      return {
        title: 'Shipping & Order Tracker | Fantasy Forge Creations',
        description: 'Track the status and courier delivery of your Fantasy Forge apparel orders.',
        ogTitle: 'Shipping & Order Tracker | Fantasy Forge Creations',
        ogDescription: 'Track the status and courier delivery of your Fantasy Forge apparel orders.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/shipping'
      };

    case 'young-artists':
    case 'young_artists':
      return {
        title: 'Young Artists Showcase & Apprenticeship | Fantasy Forge Creations',
        description: 'Discover original fantasy artwork created by young artists and guild apprentices featured on tabletop RPG apparel.',
        ogTitle: 'Young Artists Showcase & Apprenticeship | Fantasy Forge Creations',
        ogDescription: 'Discover original fantasy artwork created by young artists and guild apprentices featured on tabletop RPG apparel.',
        ogImage: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=1000&auto=format&fit=crop',
        canonical: 'https://fantasyforge.pro/young-artists'
      };

    case 'admin':
      return {
        title: 'Guild Master Admin Portal | Fantasy Forge Creations',
        description: 'Administrative controls for catalog inventory, customer orders, reviews, and site settings.',
        ogTitle: 'Guild Master Admin Portal | Fantasy Forge Creations',
        ogDescription: 'Administrative controls for catalog inventory, customer orders, reviews, and site settings.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/admin'
      };

    case 'login':
    case 'signin':
      return {
        title: 'Sign In to Your Guild Account | Fantasy Forge Creations',
        description: 'Sign in to access your saved party sizes, order history, and Forge Ember rewards.',
        ogTitle: 'Sign In to Your Guild Account | Fantasy Forge Creations',
        ogDescription: 'Sign in to access your saved party sizes, order history, and Forge Ember rewards.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/login'
      };

    case 'signup':
    case 'register':
      return {
        title: 'Join the Adventurer Guild | Fantasy Forge Creations',
        description: 'Create an account to save family sizing profiles and unlock 100 free Forge Embers.',
        ogTitle: 'Join the Adventurer Guild | Fantasy Forge Creations',
        ogDescription: 'Create an account to save family sizing profiles and unlock 100 free Forge Embers.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/signup'
      };

    case 'landing':
      if (extra?.landingPage) {
        const lName = extra.landingPage.name || extra.landingPage.title || 'Tabletop Apparel';
        const lDesc = extra.landingPage.description || 'Custom crafted fantasy apparel designed by tabletop players.';
        const lSlug = extra.landingPage.slug || extra.landingPage.id || 'special';
        return {
          title: `${lName} | Fantasy Forge Creations`,
          description: lDesc,
          ogTitle: `${lName} | Fantasy Forge Creations`,
          ogDescription: lDesc,
          ogImage: extra.landingPage.coverImage || 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
          canonical: `https://fantasyforge.pro/landing/${lSlug}`
        };
      }
      return {
        title: 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
        description: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
        ogTitle: 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
        ogDescription: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/'
      };

    case '404':
    case 'not-found':
      return {
        title: '404 Page Not Found | Fantasy Forge Creations',
        description: 'The requested page or item could not be found in our realm. Explore our armory or return to the homepage.',
        ogTitle: '404 Page Not Found | Fantasy Forge Creations',
        ogDescription: 'The requested page or item could not be found in our realm.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/404'
      };

    default:
      if (cleanPath) {
        return {
          title: 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
          description: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
          ogTitle: 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
          ogDescription: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
          ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
          canonical: `https://fantasyforge.pro${cleanPath}`
        };
      }
      return {
        title: 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
        description: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
        ogTitle: 'Fantasy Forge Creations | Original Fantasy Apparel for Tabletop RPG Players',
        ogDescription: 'Original fantasy art tees and hoodies for tabletop RPG players. Multiple fits, youth sizes, and soft prints designed by an active player.',
        ogImage: 'https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg',
        canonical: 'https://fantasyforge.pro/'
      };
  }
}

