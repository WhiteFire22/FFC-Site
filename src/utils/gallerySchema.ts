import { GalleryItem } from '../types';
import { getGalleryItemMetadata } from '../App';

export interface SchemaOrgProduct {
  '@context'?: string;
  '@type': 'Product';
  name: string;
  image: string[];
  description: string;
  sku: string;
  mpn: string;
  brand: {
    '@type': 'Brand';
    name: string;
  };
  material: string;
  category: string;
  audience?: {
    '@type': 'PeopleAudience';
    suggestedGender: string;
  };
  additionalProperty: Array<{
    '@type': 'PropertyValue';
    name: string;
    value: string;
  }>;
  offers: {
    '@type': 'Offer';
    priceCurrency: string;
    price: string;
    priceValidUntil: string;
    availability: string;
    itemCondition: string;
    url: string;
    seller: {
      '@type': 'Organization';
      name: string;
      url: string;
    };
    hasMerchantReturnPolicy?: {
      '@type': 'MerchantReturnPolicy';
      applicableCountry: string;
      returnPolicyCategory: string;
      merchantReturnDays: number;
      returnMethod: string;
      returnFees: string;
    };
    shippingDetails?: {
      '@type': 'OfferShippingDetails';
      shippingRate: {
        '@type': 'MonetaryAmount';
        value: string;
        currency: string;
      };
      deliveryTime: {
        '@type': 'ShippingDeliveryTime';
        handlingTime: { '@type': 'QuantitativeValue'; minValue: number; maxValue: number; unitCode: string };
        transitTime: { '@type': 'QuantitativeValue'; minValue: number; maxValue: number; unitCode: string };
      };
    };
  };
  review?: {
    '@type': 'Review';
    author: {
      '@type': 'Person';
      name: string;
    };
    datePublished: string;
    name: string;
    reviewBody: string;
    reviewRating: {
      '@type': 'Rating';
      ratingValue: string;
      bestRating: string;
      worstRating: string;
    };
  };
  aggregateRating?: {
    '@type': 'AggregateRating';
    ratingValue: string;
    reviewCount: number;
    bestRating: string;
    worstRating: string;
  };
}

/**
 * Builds Schema.org Product markup for an individual gallery item,
 * directly leveraging the rich metadata generator (getGalleryItemMetadata).
 */
export function buildGalleryItemProductSchema(
  item: GalleryItem,
  availableProducts: any[] = [],
  includeContext: boolean = true
): SchemaOrgProduct {
  // 1. Leverage existing rich metadata generator
  const metadata = getGalleryItemMetadata(item);
  const { baseProduct, printFinish, verified, richAlt } = metadata;

  // 2. Match with available catalog products for accurate live pricing & details
  const matchedProduct = availableProducts.find(p => {
    if (item.productId && p.id === item.productId) return true;
    const pName = (p.name || '').toLowerCase().trim();
    const iName = (item.name || '').toLowerCase().trim();
    if (!pName || !iName) return false;
    return pName === iName || pName.includes(iName) || iName.includes(pName);
  });

  // 3. Formulate human & crawler friendly description
  const description = item.caption && item.caption.trim()
    ? `${item.caption}. ${richAlt}`
    : richAlt;

  // 4. Estimate or resolve pricing
  let price = "34.00";
  if (matchedProduct?.price) {
    price = Number(matchedProduct.price).toFixed(2);
  } else if (item.price) {
    price = Number(item.price).toFixed(2);
  } else {
    const baseLower = baseProduct.toLowerCase();
    if (baseLower.includes('hoodie') || baseLower.includes('fleece')) {
      price = "48.00";
    } else if (baseLower.includes('tote') || baseLower.includes('canvas')) {
      price = "28.00";
    } else if (baseLower.includes('stein') || baseLower.includes('mug')) {
      price = "24.00";
    } else {
      price = "32.00";
    }
  }

  // 5. SKU & Slug generation
  const slug = (item.name || 'guild-artifact')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const idHash = item.id ? item.id.slice(-6) : Math.abs((item.url || '').split('').reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0)).toString(36).slice(0, 6);
  const sku = `FFC-GALLERY-${slug.toUpperCase()}-${idHash}`;

  // 6. Taxonomical Category
  let category = "Apparel & Accessories > Clothing";
  const baseLower = baseProduct.toLowerCase();
  if (baseLower.includes('hoodie') || baseLower.includes('fleece')) {
    category = "Apparel & Accessories > Clothing > Outerwear > Hoodies & Sweatshirts";
  } else if (baseLower.includes('tee') || baseLower.includes('shirt') || baseLower.includes('cotton')) {
    category = "Apparel & Accessories > Clothing > Shirts & Tops > T-Shirts";
  } else if (baseLower.includes('tote') || baseLower.includes('bag') || baseLower.includes('holding')) {
    category = "Luggage & Bags > Shopping Totes";
  } else if (baseLower.includes('stein') || baseLower.includes('mug')) {
    category = "Home & Garden > Kitchen & Dining > Tableware > Drinkware > Mugs";
  } else if (baseLower.includes('cap') || baseLower.includes('hat') || baseLower.includes('helm')) {
    category = "Apparel & Accessories > Clothing Accessories > Hats";
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforgecreations.com';
  const productUrl = matchedProduct 
    ? `${origin}/#product-${matchedProduct.id}` 
    : `${origin}/gallery#artifact-${slug}`;

  // 7. Extract published date safely
  let datePublished = "2026-08-15";
  try {
    if (item.createdAt) {
      if (typeof item.createdAt === 'string') {
        datePublished = item.createdAt.split('T')[0];
      } else if (item.createdAt.toDate) {
        datePublished = item.createdAt.toDate().toISOString().split('T')[0];
      } else if (item.createdAt.seconds) {
        datePublished = new Date(item.createdAt.seconds * 1000).toISOString().split('T')[0];
      }
    }
  } catch (e) {}

  const schema: SchemaOrgProduct = {
    ...(includeContext ? { '@context': 'https://schema.org/' } : {}),
    '@type': 'Product',
    name: item.name || 'Fantasy Forge Artifact',
    image: [item.url],
    description,
    sku,
    mpn: `FFC-${item.productId || idHash.toUpperCase()}`,
    brand: {
      '@type': 'Brand',
      name: 'Fantasy Forge Creations'
    },
    material: baseProduct,
    category,
    audience: {
      '@type': 'PeopleAudience',
      suggestedGender: 'unisex'
    },
    additionalProperty: [
      {
        '@type': 'PropertyValue',
        name: 'Base Armor Garment',
        value: baseProduct
      },
      {
        '@type': 'PropertyValue',
        name: 'Print Finish Technique',
        value: printFinish
      },
      {
        '@type': 'PropertyValue',
        name: 'Guild Craftsmanship Verification',
        value: verified ? 'Guild Master Verified' : 'Standard Adventurer Forge'
      },
      {
        '@type': 'PropertyValue',
        name: 'Photographed By',
        value: item.userDisplayName || 'Guild Adventurer'
      }
    ],
    offers: {
      '@type': 'Offer',
      priceCurrency: 'USD',
      price,
      priceValidUntil: '2027-12-31',
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      url: productUrl,
      seller: {
        '@type': 'Organization',
        name: 'Fantasy Forge Creations',
        url: origin
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'US',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 30,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn'
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: '0.00',
          currency: 'USD'
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 5, unitCode: 'DAY' }
        }
      }
    },
    review: {
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: item.userDisplayName || 'Guild Adventurer'
      },
      datePublished,
      name: `Adventurer Showcase: ${item.name}`,
      reviewBody: item.caption || `Handcrafted print on ${baseProduct} with ${printFinish}.`,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: String(item.rating || 5),
        bestRating: '5',
        worstRating: '1'
      }
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '5.0',
      reviewCount: 1,
      bestRating: '5',
      worstRating: '1'
    }
  };

  return schema;
}

/**
 * Builds a structured CollectionPage & ItemList JSON-LD graph representing
 * the complete set of individual gallery items as Schema.org Products.
 */
export function buildGalleryCollectionSchema(
  items: GalleryItem[],
  availableProducts: any[] = []
): object {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforgecreations.com';
  const products = items.map(item => buildGalleryItemProductSchema(item, availableProducts, false));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${origin}/gallery`,
        'name': 'Fantasy Forge Creations Guild Artifact & Apparel Gallery',
        'description': 'Explore handcrafted fantasy apparel, heavy dungeon hoodies, sorcerous shirts, and artisan gear forged by and for tabletop adventurers.',
        'url': `${origin}/gallery`,
        'mainEntity': {
          '@type': 'ItemList',
          'numberOfItems': products.length,
          'itemListElement': products.map((prod, index) => ({
            '@type': 'ListItem',
            'position': index + 1,
            'item': prod
          }))
        }
      },
      ...products
    ]
  };
}
