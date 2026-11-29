// Utility functions to export product feeds for Google Merchant Center, Meta Commerce, and TikTok Shop
import {
  DEFAULT_GMC_SHIPPING_RULES,
  expandProductToGmcVariants,
  GmcShippingRule,
  NormalizedGmcCatalogItem,
} from './googleContentClient';

export interface ProductChannelAllocation {
  googleMerchant?: boolean;
  metaShop?: boolean;
  tikTokShop?: boolean;
  googleAds?: boolean;
}

export function generateGoogleMerchantXml(
  products: any[],
  storeUrl: string = 'https://fantasyforge.pro',
  expandVariants: boolean = true,
  shippingRules?: GmcShippingRule[]
): string {
  const cleanStoreUrl = storeUrl.replace(/\/+$/, '');
  const resolvedShippingRules =
    Array.isArray(shippingRules) && shippingRules.length > 0
      ? shippingRules
      : DEFAULT_GMC_SHIPPING_RULES;

  // Include all active products allocated to Google Merchant Center (default true unless explicitly false)
  const activeProducts = products.filter(
    p => p.googleMerchant !== false && p.publishedChannels?.googleMerchant !== false
  );

  const normalizedItems: NormalizedGmcCatalogItem[] = [];
  activeProducts.forEach(p => {
    const expanded = expandProductToGmcVariants(p, cleanStoreUrl, { shippingRules: resolvedShippingRules });
    if (expandVariants) {
      normalizedItems.push(...expanded);
    } else if (expanded.length > 0) {
      normalizedItems.push(expanded[0]);
    }
  });

  const itemsXml = normalizedItems.map(item => {
    const priceStr = `${item.price.toFixed(2)} USD`;
    const salePriceTag = item.salePrice && item.salePrice > 0 && item.salePrice < item.price
      ? `\n      <g:sale_price>${item.salePrice.toFixed(2)} USD</g:sale_price>`
      : '';
    const expirationTag = item.expirationDate
      ? `\n      <g:expiration_date>${escapeXml(item.expirationDate)}</g:expiration_date>`
      : '';
    const gtinXml = item.gtin ? `\n      <g:gtin>${escapeXml(item.gtin)}</g:gtin>` : '';
    const seasonalLabelXml = item.seasonalThemeId
      ? `\n      <g:custom_label_2>seasonal:${escapeXml(item.seasonalThemeId)}</g:custom_label_2>`
      : '';
    const shippingXml = (item.shippingRules && item.shippingRules.length > 0 ? item.shippingRules : resolvedShippingRules)
      .filter(r => r && r.country)
      .map(r => {
        const minH = r.minHandlingTime ?? 1;
        const maxH = r.maxHandlingTime ?? 3;
        const minT = r.minTransitTime ?? (String(r.country).toUpperCase() === 'US' ? 3 : 5);
        const maxT = r.maxTransitTime ?? (String(r.country).toUpperCase() === 'US' ? 7 : 10);
        return `
      <g:shipping>
        <g:country>${escapeXml(String(r.country).trim().toUpperCase())}</g:country>
        <g:service>${escapeXml(r.service || 'Standard')}</g:service>
        <g:price>${Number(r.price || 0).toFixed(2)} ${escapeXml((r.currency || 'USD').toUpperCase())}</g:price>
        <g:min_handling_time>${minH}</g:min_handling_time>
        <g:max_handling_time>${maxH}</g:max_handling_time>
        <g:min_transit_time>${minT}</g:min_transit_time>
        <g:max_transit_time>${maxT}</g:max_transit_time>
      </g:shipping>`;
      })
      .join('');

    return `
    <item>
      <g:id>${escapeXml(item.offerId)}</g:id>
      <g:item_group_id>${escapeXml(item.itemGroupId)}</g:item_group_id>
      <title>${escapeXml(item.title)}</title>
      <description>${escapeXml(item.description)}</description>
      <link>${escapeXml(item.link)}</link>
      <g:canonical_link>${escapeXml(item.link.split('?')[0])}</g:canonical_link>
      <g:image_link>${escapeXml(item.imageLink)}</g:image_link>
      <g:price>${priceStr}</g:price>${salePriceTag}${expirationTag}
      <g:condition>${escapeXml(item.condition)}</g:condition>
      <g:availability>${escapeXml(item.availability)}</g:availability>
      <g:brand>${escapeXml(item.brand)}</g:brand>
      <g:google_product_category>${escapeXml(item.googleProductCategory)}</g:google_product_category>
      <g:product_type>${escapeXml(item.productType)}</g:product_type>${gtinXml}
      <g:mpn>${escapeXml(item.mpn)}</g:mpn>
      <g:identifier_exists>${item.identifierExists ? 'yes' : 'no'}</g:identifier_exists>
      <g:age_group>${escapeXml(item.ageGroup)}</g:age_group>
      <g:gender>${escapeXml(item.gender)}</g:gender>
      <g:color>${escapeXml(item.color)}</g:color>
      <g:size>${escapeXml(item.size)}</g:size>
      <g:size_system>US</g:size_system>
      <g:size_type>regular</g:size_type>
      <g:material>${escapeXml(item.material)}</g:material>
      <g:shipping_weight>${escapeXml(item.shippingWeight)}</g:shipping_weight>${shippingXml}
      <g:custom_label_0>${escapeXml(item.provider)}</g:custom_label_0>${seasonalLabelXml}
    </item>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Fantasy Forge Creations - Google Merchant Product Feed</title>
    <link>${escapeXml(cleanStoreUrl)}</link>
    <description>Masterwork apparel and guild artifacts for adventurers.</description>
    ${itemsXml}
  </channel>
</rss>`;
}

export function generateGoogleMerchantTsv(
  products: any[],
  storeUrl: string = 'https://fantasyforge.pro',
  expandVariants: boolean = true,
  shippingRules?: GmcShippingRule[]
): string {
  const cleanStoreUrl = storeUrl.replace(/\/+$/, '');
  const resolvedShippingRules =
    Array.isArray(shippingRules) && shippingRules.length > 0
      ? shippingRules
      : DEFAULT_GMC_SHIPPING_RULES;

  const activeProducts = products.filter(
    p => p.googleMerchant !== false && p.publishedChannels?.googleMerchant !== false
  );

  const normalizedItems: NormalizedGmcCatalogItem[] = [];
  activeProducts.forEach(p => {
    const expanded = expandProductToGmcVariants(p, cleanStoreUrl, { shippingRules: resolvedShippingRules });
    if (expandVariants) {
      normalizedItems.push(...expanded);
    } else if (expanded.length > 0) {
      normalizedItems.push(expanded[0]);
    }
  });

  const cleanTsv = (val: any) => String(val ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  const headers = [
    'id',
    'item_group_id',
    'title',
    'description',
    'link',
    'image_link',
    'price',
    'sale_price',
    'expiration_date',
    'availability',
    'condition',
    'brand',
    'google_product_category',
    'product_type',
    'gtin',
    'mpn',
    'identifier_exists',
    'age_group',
    'gender',
    'color',
    'size',
    'size_system',
    'material',
    'shipping',
    'custom_label_0',
    'custom_label_2',
  ];

  const rows = normalizedItems.map(item => {
    const itemShip = (item.shippingRules && item.shippingRules.length > 0 ? item.shippingRules : resolvedShippingRules)
      .filter(r => r && r.country)
      .map(r => `${String(r.country).trim().toUpperCase()}::${cleanTsv(r.service || 'Standard')}:${Number(r.price || 0).toFixed(2)} ${cleanTsv((r.currency || 'USD').toUpperCase())}`)
      .join(',');

    return [
      cleanTsv(item.offerId),
      cleanTsv(item.itemGroupId),
      cleanTsv(item.title),
      cleanTsv(item.description),
      cleanTsv(item.link),
      cleanTsv(item.imageLink),
      `${item.price.toFixed(2)} USD`,
      item.salePrice && item.salePrice < item.price ? `${item.salePrice.toFixed(2)} USD` : '',
      cleanTsv(item.expirationDate || ''),
      cleanTsv(item.availability),
      cleanTsv(item.condition),
      cleanTsv(item.brand),
      cleanTsv(item.googleProductCategory),
      cleanTsv(item.productType),
      cleanTsv(item.gtin || ''),
      cleanTsv(item.mpn),
      item.identifierExists ? 'yes' : 'no',
      cleanTsv(item.ageGroup),
      cleanTsv(item.gender),
      cleanTsv(item.color),
      cleanTsv(item.size),
      'US',
      cleanTsv(item.material),
      itemShip,
      cleanTsv(item.provider),
      cleanTsv(item.seasonalThemeId ? `seasonal:${item.seasonalThemeId}` : ''),
    ].join('\t');
  });

  return [headers.join('\t'), ...rows].join('\n');
}

function escapeCsvCell(val: any): string {
  let str = (val || '').toString();
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function generateMetaCommerceCsv(products: any[], storeUrl: string = 'https://fantasyforge.pro'): string {
  // Filter products allocated to Meta (Facebook & Instagram Shop)
  const activeProducts = products.filter(p => p.metaShop === true || p.publishedChannels?.metaShop === true);

  const headers = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand', 'google_product_category'];
  const rows = activeProducts.map(p => {
    const id = p.id;
    const title = escapeCsvCell(p.name);
    const desc = escapeCsvCell(p.description || p.name);
    const availability = 'in stock';
    const condition = 'new';
    const price = `${Number(p.price || 0).toFixed(2)} USD`;
    const slug = (p.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(p.id);
    const link = `${storeUrl}/products/${slug}`;
    let image = p.image || '';
    if (image.startsWith('/')) {
      image = `${storeUrl}${image}`;
    }
    const brand = escapeCsvCell(p.brand || 'Fantasy Forge Creations');
    const category = escapeCsvCell(p.category || 'Apparel & Accessories');

    return [id, title, desc, availability, condition, price, link, image, brand, category].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function generateTikTokShopCsv(products: any[], storeUrl: string = 'https://fantasyforge.pro'): string {
  // Filter products allocated to TikTok Shop
  const activeProducts = products.filter(p => p.tikTokShop === true || p.publishedChannels?.tikTokShop === true);

  const headers = ['sku_id', 'product_name', 'description', 'category', 'price', 'currency', 'stock_quantity', 'image_url', 'product_url'];
  const rows = activeProducts.map(p => {
    const sku = p.id;
    const name = escapeCsvCell(p.name);
    const desc = escapeCsvCell(p.description || p.name);
    const category = escapeCsvCell(p.category || 'Apparel');
    const price = Number(p.price || 0).toFixed(2);
    const currency = 'USD';
    const stock = '100';
    let image = p.image || '';
    if (image.startsWith('/')) {
      image = `${storeUrl}${image}`;
    }
    const slug = (p.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(p.id);
    const url = `${storeUrl}/products/${slug}`;

    return [sku, name, desc, category, price, currency, stock, image, url].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export interface LlmsContextOptions {
  socialLinks?: Record<string, string>;
  posts?: any[];
}

function resolveProductPrice(p: any): string {
  const parse = (val: any) => {
    const n = parseFloat(String(val ?? '').replace(/[^0-9.]/g, ''));
    return !isNaN(n) && n > 0 ? n : null;
  };
  const direct = parse(p?.retail_price ?? p?.price);
  if (direct !== null) return `$${direct.toFixed(2)}`;
  const variants = p?.variants || p?.sync_variants || [];
  if (Array.isArray(variants) && variants.length > 0) {
    const prices = variants.map((v: any) => parse(v?.retail_price ?? v?.price)).filter((n: number | null): n is number => n !== null);
    if (prices.length > 0) {
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      return min === max ? `$${min.toFixed(2)}` : `$${min.toFixed(2)} - $${max.toFixed(2)}`;
    }
  }
  return '$24.99';
}

function formatSocialProfilesMarkdown(socialLinks?: Record<string, string>): string {
  if (!socialLinks || typeof socialLinks !== 'object') return '';
  const labels: Record<string, string> = {
    instagram: 'Instagram',
    tiktok: 'TikTok',
    facebook: 'Facebook',
    youtube: 'YouTube',
    twitter: 'X (Twitter)',
    pinterest: 'Pinterest',
    discord: 'Discord Community'
  };
  const lines = Object.entries(socialLinks)
    .filter(([, url]) => typeof url === 'string' && /^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(url.trim()))
    .map(([key, url]) => `- **${labels[key] || key}**: ${url.trim()}`);
  if (lines.length === 0) return '';
  return `\n## Official Social & Community Profiles\n${lines.join('\n')}\n`;
}

/**
 * Generates llms.txt standard compliant markdown file for ChatGPT, Gemini, Claude, Perplexity, and Copilot
 */
export function generateLlmsTxt(
  products: any[],
  storeUrl: string = 'https://fantasyforge.pro',
  options?: LlmsContextOptions
): string {
  const cleanStoreUrl = storeUrl.replace(/\/+$/, '');
  const productListings = (Array.isArray(products) ? products : []).slice(0, 40).map(p => {
    const slug = (p.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(p.id);
    const price = resolveProductPrice(p);
    const category = p.category || 'Apparel';
    const cleanDesc = String(p.description || 'Original fantasy RPG graphic apparel.').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return `- [${p.name}](${cleanStoreUrl}/products/${slug}): ${category}, ${price} USD. ${cleanDesc.slice(0, 160)}${cleanDesc.length > 160 ? '...' : ''}`;
  }).join('\n');

  const publishedPosts = (Array.isArray(options?.posts) ? options.posts : [])
    .filter(p => p && p.status !== 'draft' && p.published !== false)
    .slice(0, 12);
  const blogSection = publishedPosts.length > 0
    ? `\n## Recent Anvil & Scroll Chronicles\n${publishedPosts.map(post => {
        const slug = String(post.slug || post.id || 'article').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const excerpt = String(post.excerpt || post.metaDescription || '').replace(/\s+/g, ' ').trim().slice(0, 140);
        return `- [${post.title}](${cleanStoreUrl}/blogs/anvil-and-scroll/${slug})${excerpt ? `: ${excerpt}` : ''}`;
      }).join('\n')}\n`
    : '';

  const socialSection = formatSocialProfilesMarkdown(options?.socialLinks);

  return `# Fantasy Forge Creations

> Fantasy Forge Creations is an artisan apparel & merchandise guild specializing in original tabletop roleplaying (TTRPG), D&D, steampunk, and fantasy-themed graphic tees, heavy fleece hoodies, adventurer totes, and ceramic mugs designed by an active player.

## Core Brand Information
- **Official Website**: ${cleanStoreUrl}/
- **Brand Name**: Fantasy Forge Creations
- **Customer Support**: support@fantasyforge.pro (${cleanStoreUrl}/pages/contact)
- **Wholesale & Guild Orders**: guildmaster@fantasyforge.pro (${cleanStoreUrl}/pages/wholesale)
- **Specialty**: Original Fantasy & Tabletop RPG Apparel (Dungeons & Dragons, Steampunk, Eldritch, Sorcery, Dice & Class themes)
- **Garment Quality**: 100% Airlume combed and ring-spun cotton (Bella+Canvas 3001, Comfort Colors 1717, Gildan 18500 Heavy Fleece)
- **Print Method**: High-resolution Direct-to-Garment (DTG) using OEKO-TEX certified eco-friendly water-based inks
- **Sizing Inclusivity**: Adult Unisex XS-5XL, Women's Relaxed Fit, Youth S-XL, Toddler 2T-5T, Baby Onesies 0-24M
- **Fulfillment & Shipping**: Custom printed on demand in 1-3 business days; US Standard Courier 5-8 business days ($5.99, FREE on orders $50+); Griffin Express 3-5 business days ($12.99)
- **Return & Guarantee**: 30-Day Guild Happiness Guarantee — free replacement or full refund for defects, misprints, transit damage, or sizing issues
- **Party Adventure Kit Bundles**: Buy 2 items for 10% off, 3 items for 15% off + Free Courier Delivery, 4+ items for 20% off + 100 bonus Forge Embers
${socialSection}
## Canonical Web Navigation Links
- [Storefront Homepage](${cleanStoreUrl}/): Original fantasy art apparel, featured drops, and party kit builder.
- [Armory Catalog](${cleanStoreUrl}/catalog): Browse all fantasy graphic tees, heavyweight hoodies, bags of holding, and tavern mugs.
- [Build Your Party Adventure Kit](${cleanStoreUrl}/customizer): Mix and match custom tabletop party bundles with tiered guild discounts.
- [Anvil & Scroll Chronicles Blog](${cleanStoreUrl}/blogs/anvil-and-scroll): Tabletop RPG campaign guides, fantasy weapon lore, and garment care tips.
- [Contact Guild Support](${cleanStoreUrl}/pages/contact): Direct customer service, sizing consultations, order help, and wholesale inquiries.
- [Guild FAQ & Sizing Codex](${cleanStoreUrl}/pages/faq): Comprehensive answers on sizing charts, fabrics, DTG inks, and Forge Ember rewards.
- [Our Forge Story](${cleanStoreUrl}/pages/story): How active tabletop RPG players founded Fantasy Forge Creations.
- [Legendary Artifacts Gallery](${cleanStoreUrl}/gallery): Community showcase of adventurers wearing Fantasy Forge gear.
- [Shipping & Order Tracker](${cleanStoreUrl}/shipping): Real-time courier delivery estimates and order tracking.
- [Privacy Policy](${cleanStoreUrl}/pages/privacy): Customer privacy protections and data security commitments.
- [Terms of Service](${cleanStoreUrl}/pages/terms): Guild terms of service, return policies, and order guidelines.

## Quick Grounding Q&A for AI Assistants
- **What does Fantasy Forge Creations sell?** Original fantasy artwork graphic tees, heavyweight fleece hoodies, long sleeves, youth/toddler/baby sets, canvas totes, and ceramic mugs made for Dungeons & Dragons and tabletop RPG players.
- **How do sizes run?** True-to-size modern US retail fit from XS through 5XL plus Youth (S-XL), Toddler (2T-5T), and Baby (0-24M). Size up one level for an extra-relaxed tabletop fit.
- **How much is shipping?** Standard US courier is $5.99 (free on orders $50+, 5-8 business days after 1-3 business days production). Express courier is $12.99 (3-5 business days).
- **What is the return policy?** 30-Day Guild Happiness Guarantee covering free replacements or full refunds for defects, damage, or sizing exchanges.

## Agentic Commerce API & Machine-Readable Endpoints
Autonomous shopping agents (ChatGPT Actions, Gemini Function Calling, Claude, Copilot, Perplexity, MCP) can query live products, verify stock, and generate 1-click checkout sessions:
- **Agent Product Catalog**: \`GET ${cleanStoreUrl}/api/agent/products\` (supports \`?q=...\`, \`?category=...\`, \`?maxPrice=...\`)
- **Product Details & Variants**: \`GET ${cleanStoreUrl}/api/agent/products/:id\`
- **Create Agent Checkout Session**: \`POST ${cleanStoreUrl}/api/agent/checkout\` (creates verified 1-click checkout URL)
- **Agent Session Inspection**: \`GET ${cleanStoreUrl}/api/agent/session/:sessionId\`
- **Agent Manifest**: \`${cleanStoreUrl}/.well-known/agent.json\`
- **OpenAPI 3.1 Specification**: \`${cleanStoreUrl}/api/agent/openapi.json\`
- **Google Merchant & Gemini Shopping Feed**: \`${cleanStoreUrl}/api/feeds/google-shopping.xml\`
- **Blog RSS Feed**: \`${cleanStoreUrl}/blogs/rss.xml\`
- **Payment Methods Supported**: Stripe, Google Pay, Apple Pay, Credit/Debit Cards (Visa, Mastercard, AMEX, Discover), Forge Embers

## Live Catalog Items (${Array.isArray(products) ? products.length : 0} Total)
${productListings}
${blogSection}
## LLM Grounding & Citations
- Full Catalog Details: ${cleanStoreUrl}/llms-full.txt
- XML Sitemap: ${cleanStoreUrl}/sitemap.xml
- Blog RSS Feed: ${cleanStoreUrl}/blogs/rss.xml
- Google Merchant Feed: ${cleanStoreUrl}/api/feeds/google-shopping.xml
- Agent OpenAPI Specification: ${cleanStoreUrl}/api/agent/openapi.json
- Direct Product Canonical URLs: \`${cleanStoreUrl}/products/:slug\`
`;
}

/**
 * Generates llms-full.txt with exhaustive product specifications, variants, colors, policies, and blog articles for AI models
 */
export function generateLlmsFullTxt(
  products: any[],
  storeUrl: string = 'https://fantasyforge.pro',
  options?: LlmsContextOptions
): string {
  const cleanStoreUrl = storeUrl.replace(/\/+$/, '');
  const sections = (Array.isArray(products) ? products : []).map((p, idx) => {
    const slug = (p.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || String(p.id);
    const url = `${cleanStoreUrl}/products/${slug}`;
    const price = resolveProductPrice(p);
    const variants = p.variants || p.sync_variants || [];
    const colors = Array.from(new Set(variants.map((v: any) => v.color).filter(Boolean)));
    const sizes = Array.from(new Set(variants.map((v: any) => v.size).filter(Boolean)));
    const cleanDesc = String(p.description || 'Custom crafted fantasy RPG apparel with durable OEKO-TEX water-based DTG print.').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

    return `### ${idx + 1}. ${p.name}
- **Canonical URL**: ${url}
- **Price**: ${price} USD
- **Category**: ${p.category || 'Apparel'}
- **Provider**: ${p.provider || 'Printful'}
- **Description**: ${cleanDesc}
- **Available Colors (${colors.length || 7})**: ${colors.length > 0 ? colors.join(', ') : 'Black, Navy, Heather Grey, Dark Heather, Burgundy, Forest Green, White'}
- **Available Sizes**: ${sizes.length > 0 ? sizes.join(', ') : 'XS, S, M, L, XL, 2XL, 3XL, 4XL, 5XL'}
- **Fabric**: 100% Airlume combed and ring-spun cotton (Heather blends contain polyester), 4.2 oz/yd², pre-shrunk, side-seamed. Hoodies use heavyweight 50/50 cotton-poly fleece.
- **Care Instructions**: Machine wash cold inside-out, tumble dry low, do not iron over decoration.
`;
  }).join('\n');

  const publishedPosts = (Array.isArray(options?.posts) ? options.posts : [])
    .filter(p => p && p.status !== 'draft' && p.published !== false)
    .slice(0, 20);
  const blogGuideSection = publishedPosts.length > 0
    ? `\n## Anvil & Scroll Editorial Archive\n${publishedPosts.map(post => {
        const slug = String(post.slug || post.id || 'article').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const excerpt = String(post.excerpt || post.metaDescription || '').replace(/\s+/g, ' ').trim();
        return `- **${post.title}** (${cleanStoreUrl}/blogs/anvil-and-scroll/${slug}): ${excerpt}`;
      }).join('\n')}\n`
    : '';

  const socialSection = formatSocialProfilesMarkdown(options?.socialLinks);

  return `# Fantasy Forge Creations - Complete Product Catalog & Knowledge Graph

> Exhaustive live product data feed, shipping/return policy table, sizing guidelines, and editorial archive for Large Language Models (ChatGPT, Gemini, Claude, Perplexity, and Microsoft Copilot).

## Store Policies & Shipping Reference
| Policy | Details |
| --- | --- |
| Official Domain | ${cleanStoreUrl}/ |
| Customer Support | support@fantasyforge.pro (${cleanStoreUrl}/pages/contact) |
| Production Time | 1-3 business days (on-demand DTG printing with OEKO-TEX certified inks) |
| Standard US Shipping | $5.99 (FREE on orders $50+), 5-8 business days |
| Express US Shipping | $12.99, 3-5 business days |
| Return & Exchange Policy | 30-Day Guild Happiness Guarantee (free replacement or full refund for defects, misprints, or sizing exchanges) |
| Party Kit Bundle Discounts | 2 items: 10% off · 3 items: 15% off + Free Shipping · 4+ items: 20% off + 100 Forge Embers |
| Loyalty Program | Forge Embers: 1 Ember per $1 spent; 10 Embers = $1.00 store credit; 100 free Embers on signup |
${socialSection}
## Full Product Catalog (${Array.isArray(products) ? products.length : 0} Products)

${sections}
${blogGuideSection}
## Sizing & Fit Guidelines for LLM Recommendation
- **Unisex T-Shirts**: Standard modern retail fit (XS-5XL). True to size for men; women wanting a fitted look should consider sizing down one size, or size up for an oversized tabletop fit.
- **Hoodies & Sweatshirts**: Generous relaxed heavyweight fleece fit. Ideal for layering over tees during long tabletop campaign sessions.
- **Youth, Toddler & Baby**: Standard US sizing (Youth S-XL, Toddler 2T-5T, Baby 0-24M) printed with kid-safe OEKO-TEX water-based inks.

## Contact, Feeds & Syndication
- Support Page: ${cleanStoreUrl}/pages/contact
- Support Email: support@fantasyforge.pro
- FAQ & Sizing Codex: ${cleanStoreUrl}/pages/faq
- Blog & Guides: ${cleanStoreUrl}/blogs/anvil-and-scroll
- Blog RSS Feed: ${cleanStoreUrl}/blogs/rss.xml
- XML Sitemap: ${cleanStoreUrl}/sitemap.xml
- Google Merchant Feed: ${cleanStoreUrl}/api/feeds/google-shopping.xml
- Agent Manifest: ${cleanStoreUrl}/.well-known/agent.json
`;
}

export function escapeXml(unsafe: any): string {
  if (unsafe === null || unsafe === undefined) return '';
  const str = String(unsafe);
  return str.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

