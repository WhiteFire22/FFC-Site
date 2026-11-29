/**
 * Sitemap XML Generator Utility
 * Produces standards-compliant sitemaps (sitemaps.org 0.9 + Google Image Extension)
 * for search engines (Google, Bing, DuckDuckGo, Yandex) and AI search agents (Perplexity, Gemini, ChatGPT).
 */

import { SEED_POSTS } from '../data/seedPosts';
import { isLaunchPageExpired } from './launchEarlyAccess';
import { getThemedItemPath } from '../utils/themedVaultUrls';

export interface SitemapUrlEntry {
  loc: string;
  lastmod: string;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: string;
  category: 'core' | 'product' | 'blog' | 'landing' | 'feed';
  title?: string;
  image?: string;
  imageCaption?: string;
}

export interface SitemapGenerateOptions {
  baseUrl: string;
  products?: any[];
  posts?: any[];
  pages?: any[];
  landingPages?: any[];
  seasonalThemes?: any[];
}

export function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeCanonicalBaseUrl(rawBaseUrl?: string): string {
  const fallback = 'https://fantasyforge.pro';
  const trimmed = (rawBaseUrl || fallback).trim().replace(/\/+$/, '');
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'fantasyforge.pro' || host === 'www.fantasyforge.pro') {
      return fallback;
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return trimmed.toLowerCase().includes('fantasyforge.pro') ? fallback : trimmed;
  }
}

const CORE_OR_LEGACY_PAGE_IDS = new Set([
  'home', 'index', 'catalog', 'products', 'shop', 'gallery', 'blog', 'blogs',
  'story', 'about', 'about-us', 'faq', 'codex', 'sizing', 'help',
  'contact', 'contact-us', 'customizer', 'party-kit', 'build-a-kit', 'design',
  'shipping', 'shipping-policy', 'track-order', 'order-status',
  'affiliate', 'affiliates', 'wholesale', 'pitch', 'young-artists',
  'terms', 'terms-and-conditions', 'terms-of-service', 'refund-policy',
  'privacy', 'privacy-policy', 'fr', 'seasonal'
]);

const REDIRECTING_PATHS = new Set([
  '/collections/kraken-cove-collection',
  '/collections/all',
  '/collections/frontpage',
  '/collections/types',
  '/collections',
  '/collections/apparel',
  '/collections/t-shirts',
  '/collections/tees',
  '/collections/hoodies',
  '/collections/accessories',
  '/products/kraken-cove-unisex-t-shirt-bella-canvas',
  '/products/kraken-cove-youth-t-shirt',
  '/products/the-clockwork-cartographer-unisex-t-shirt',
  '/products/the-clockwork-cartographer-unisex-',
  '/products/master-of-the-',
  '/products/oversized-faded-t-shirt',
  '/products/red-dragon-youth-t-shirt',
  '/products/baby-owlbear-onesie',
  '/products/baby-owlbear-jersey-short-sleeve-tee',
  '/blog',
  '/pages/about',
  '/pages/about-us',
  '/pages/codex',
  '/pages/sizing',
  '/pages/contact-us',
  '/pages/help',
  '/pages/privacy-policy',
  '/pages/terms-and-conditions',
  '/pages/terms-of-service',
  '/pages/refund-policy',
  '/pages/shipping-policy',
  '/pages/track-order',
  '/pages/order-status',
  '/fr',
  '/blogs/anvil-and-scroll/article-lair-of-the-ash-drake-4-tactical-ru-munmunsq',
  '/blogs/anvil-and-scroll/spark-beyond-the-persuasion-check-4-muh9rcpa',
  '/blogs/anvil-and-scroll/spark-beyond-the-persuasion-check-4--muh9rcpa'
]);

/**
 * Normalizes any image or page URL into a fully-qualified, absolute URL with http(s) scheme.
 * Resolves relative paths (like /uploads/...) against baseUrl, escapes spaces, and discards
 * unsupported schemes such as data:, blob:, javascript:, or anchor fragments.
 */
export function toAbsoluteSitemapUrl(url: string | undefined | null, baseUrl: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Google does not index data:, blob:, or javascript: URIs in sitemaps
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('#')
  ) {
    return null;
  }

  const cleanBase = normalizeCanonicalBaseUrl(baseUrl);

  let fullUrl = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    fullUrl = trimmed;
  } else if (trimmed.startsWith('//')) {
    fullUrl = `https:${trimmed}`;
  } else {
    // Relative path (e.g. /uploads/image.webp or uploads/image.webp)
    const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    fullUrl = `${cleanBase}${cleanPath}`;
  }

  try {
    const parsed = new URL(fullUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const lowerHost = parsed.hostname.toLowerCase();
    if (lowerHost === 'fantasyforge.pro' || lowerHost === 'www.fantasyforge.pro') {
      parsed.protocol = 'https:';
      parsed.hostname = 'fantasyforge.pro';
      parsed.port = '';
    }
    // Encode spaces and special characters in pathname without double-encoding existing %-escapes
    parsed.pathname = parsed.pathname
      .split('/')
      .map(segment => {
        try {
          return encodeURIComponent(decodeURIComponent(segment));
        } catch {
          return segment.replace(/\s+/g, '%20');
        }
      })
      .join('/');
    return parsed.toString();
  } catch {
    if (/^https?:\/\//i.test(fullUrl)) {
      return fullUrl.replace(/\s+/g, '%20');
    }
    return null;
  }
}

/**
 * Builds the list of all indexed URL entries across the entire storefront
 */
export function buildSitemapEntries(options: SitemapGenerateOptions): SitemapUrlEntry[] {
  const baseUrl = normalizeCanonicalBaseUrl(options.baseUrl);
  const today = new Date().toISOString().split('T')[0];
  const rawEntries: SitemapUrlEntry[] = [];

  // 1. Core High-Priority Real Clean Pages
  rawEntries.push(
    { loc: `${baseUrl}/`, lastmod: today, changefreq: 'daily', priority: '1.0', category: 'core', title: 'Fantasy Forge Creations - Storefront Homepage', image: toAbsoluteSitemapUrl('https://fantasyforge.pro/Person_wearing_necromaners_dice_club.jpg', baseUrl) || undefined },
    { loc: `${baseUrl}/catalog`, lastmod: today, changefreq: 'daily', priority: '0.95', category: 'core', title: 'Complete Armory Catalog - Fantasy Graphic Apparel' },
    { loc: `${baseUrl}/customizer`, lastmod: today, changefreq: 'weekly', priority: '0.90', category: 'core', title: 'Build Your Party Adventure Kit - Tabletop Bundler' },
    { loc: `${baseUrl}/gallery`, lastmod: today, changefreq: 'weekly', priority: '0.85', category: 'core', title: 'Legendary Artifacts Community Gallery' },
    { loc: `${baseUrl}/pages/faq`, lastmod: today, changefreq: 'weekly', priority: '0.85', category: 'core', title: 'Guild FAQ & Sizing Codex' },
    { loc: `${baseUrl}/pages/contact`, lastmod: today, changefreq: 'weekly', priority: '0.85', category: 'core', title: 'Contact Guild Support - Customer Service & Orders' },
    { loc: `${baseUrl}/collections/seasonal`, lastmod: today, changefreq: 'weekly', priority: '0.85', category: 'core', title: 'Seasonal & Holiday Vault Drops' },
    { loc: `${baseUrl}/blogs/anvil-and-scroll`, lastmod: today, changefreq: 'daily', priority: '0.90', category: 'core', title: 'Anvil & Scroll — Tabletop RPG Chronicles & Lore' },
    { loc: `${baseUrl}/blogs`, lastmod: today, changefreq: 'daily', priority: '0.90', category: 'core', title: "The Chronicler's Blog - Tabletop Gaming Guides" },
    { loc: `${baseUrl}/pages/story`, lastmod: today, changefreq: 'monthly', priority: '0.80', category: 'core', title: 'Our Forge Story - Tabletop Apparel Origins' },
    { loc: `${baseUrl}/pages/wholesale`, lastmod: today, changefreq: 'monthly', priority: '0.75', category: 'core', title: 'Artisan Guild Pitch & Wholesale Inquiries' },
    { loc: `${baseUrl}/affiliate`, lastmod: today, changefreq: 'monthly', priority: '0.75', category: 'core', title: 'Guild Affiliate & Ambassador Program' },
    { loc: `${baseUrl}/shipping`, lastmod: today, changefreq: 'monthly', priority: '0.70', category: 'core', title: 'Shipping & Order Tracker' },
    { loc: `${baseUrl}/young-artists`, lastmod: today, changefreq: 'weekly', priority: '0.85', category: 'core', title: 'Young Artists Showcase & Apprenticeship - Fantasy Forge', image: toAbsoluteSitemapUrl('https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=1000&auto=format&fit=crop', baseUrl) || undefined },
    { loc: `${baseUrl}/pages/privacy`, lastmod: '2026-10-25', changefreq: 'monthly', priority: '0.40', category: 'core', title: 'Privacy Policy' },
    { loc: `${baseUrl}/pages/terms`, lastmod: '2026-10-25', changefreq: 'monthly', priority: '0.40', category: 'core', title: 'Terms of Service' }
  );

  // 2. Custom Site Pages from PageBuilder
  if (Array.isArray(options.pages)) {
    options.pages.forEach(page => {
      if (!page || page.isHidden || isLaunchPageExpired(page)) return;
      const idStr = String(page.id || '').toLowerCase();
      if (CORE_OR_LEGACY_PAGE_IDS.has(idStr)) return;
      if (page.isLandingPage) return;

      if (idStr.includes('#') || idStr.includes('llms') || idStr.includes('feed') || idStr.includes('gelato_') || idStr.includes('printify_')) return;

      const cleanSlug = idStr.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      if (!cleanSlug || CORE_OR_LEGACY_PAGE_IDS.has(cleanSlug)) return;

      rawEntries.push({
        loc: `${baseUrl}/pages/${cleanSlug}`,
        lastmod: today,
        changefreq: 'weekly',
        priority: '0.75',
        category: 'core',
        title: page.name || `Page: ${page.id}`
      });
    });
  }

  // 3. Campaign & Dedicated Landing Pages
  const landingPages = options.landingPages || (options.pages || []).filter(p => p?.isLandingPage);
  if (Array.isArray(landingPages)) {
    landingPages.forEach(lp => {
      if (!lp || lp.isHidden || isLaunchPageExpired(lp)) return;
      const idStr = String(lp.slug || lp.id || '').toLowerCase();
      if (idStr.includes('#') || idStr.includes('llms') || idStr.includes('feed') || idStr.includes('gelato_') || idStr.includes('printify_')) return;

      const slug = idStr.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      if (!slug) return;

      rawEntries.push({
        loc: `${baseUrl}/landing/${slug}`,
        lastmod: lp.updatedAt ? new Date(lp.updatedAt).toISOString().split('T')[0] : today,
        changefreq: 'weekly',
        priority: '0.85',
        category: 'landing',
        title: lp.name || `Landing Page: ${slug}`,
        image: toAbsoluteSitemapUrl(lp.sections?.[0]?.imageUrl || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80', baseUrl) || undefined
      });
    });
  }

  // 4. Published Blog Posts & Chronicles
  const activePosts = (Array.isArray(options.posts) && options.posts.length > 0)
    ? options.posts
    : SEED_POSTS;

  activePosts.forEach(post => {
    if (!post || !post.id) return;
    if (post.status === 'draft' || post.status === 'archived' || post.published === false || post.isDraft === true) return;
    const rawSlugSource = post.slug || post.title || post.id || '';
    const postSlug = String(rawSlugSource).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (!postSlug || postSlug.includes('llms') || postSlug.includes('feed')) return;
    if (REDIRECTING_PATHS.has(`/blogs/anvil-and-scroll/${postSlug}`)) return;

    const rawImg = post.coverImage || post.imageUrl || post.image;
    const img = toAbsoluteSitemapUrl(rawImg, baseUrl) || undefined;
    const postDate = post.updatedAt || post.createdAt || post.date;
    let lastmod = today;
    try {
      if (postDate) {
        const d = new Date(postDate);
        if (!isNaN(d.getTime())) lastmod = d.toISOString().split('T')[0];
      }
    } catch (_) {}

    rawEntries.push({
      loc: `${baseUrl}/blogs/anvil-and-scroll/${postSlug}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.85',
      category: 'blog',
      title: post.title || `Post: ${post.id}`,
      image: img,
      imageCaption: (post.excerpt || post.subtitle || post.title || '').slice(0, 200) || undefined
    });
  });

  // 5. Published Core Products (Excluding gelato/printify samples, mockups, draft/archived, and legacy redirect aliases)
  if (Array.isArray(options.products) && options.products.length > 0) {
    options.products.forEach(p => {
      if (!p || !p.id) return;
      const statusLower = String(p.status || '').toLowerCase();
      if (
        statusLower === 'draft' ||
        statusLower === 'archived' ||
        p.isDraft ||
        p.isArchived ||
        p.hidden === true ||
        p.isHidden === true
      ) {
        return;
      }

      const pIdStr = String(p.id).toLowerCase();
      if (pIdStr.startsWith('gelato_') || pIdStr.startsWith('printify_') || p.isMockup || p.isSample || p.isTest) return;

      const slug = (p.name || p.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || pIdStr;
      if (!slug || slug.includes('gelato_') || slug.includes('printify_')) return;
      if (REDIRECTING_PATHS.has(`/products/${slug}`)) return;

      const rawImg = p.image || p.thumbnail_url || p.imageUrl;
      const img = toAbsoluteSitemapUrl(rawImg, baseUrl) || undefined;
      let lastmod = today;
      try {
        if (p.updatedAt) {
          const d = new Date(p.updatedAt);
          if (!isNaN(d.getTime())) lastmod = d.toISOString().split('T')[0];
        }
      } catch (_) {}

      rawEntries.push({
        loc: `${baseUrl}/products/${slug}`,
        lastmod,
        changefreq: 'daily',
        priority: '0.85',
        category: 'product',
        title: p.name || p.title,
        image: img,
        imageCaption: (p.description || p.details || p.name || '').slice(0, 200) || undefined
      });
    });
  }

  // 6. Active Themed Vault Listings (Unique URL per item under /collections/seasonal/:themeSlug/:itemSlug)
  if (Array.isArray(options.seasonalThemes) && options.seasonalThemes.length > 0) {
    options.seasonalThemes.forEach(theme => {
      if (!theme || theme.isActive === false || !Array.isArray(theme.standaloneProducts)) return;
      let themeLastmod = today;
      try {
        if (theme.updatedAt) {
          const d = new Date(theme.updatedAt);
          if (!isNaN(d.getTime())) themeLastmod = d.toISOString().split('T')[0];
        }
      } catch (_) {}

      theme.standaloneProducts.forEach((item: any) => {
        if (!item || !item.id || !item.name) return;
        const itemPath = getThemedItemPath(item, theme);
        const rawImg = item.customImageUrl || item.thumbnail_url || item.variants?.[0]?.image_url;
        const img = toAbsoluteSitemapUrl(rawImg, baseUrl) || undefined;

        rawEntries.push({
          loc: `${baseUrl}${itemPath}`,
          lastmod: themeLastmod,
          changefreq: 'weekly',
          priority: '0.80',
          category: 'product',
          title: item.name,
          image: img,
          imageCaption: (item.subtitle || item.description || item.name || '').slice(0, 200) || undefined
        });
      });
    });
  }

  // Final Strict Canonical Sanitation Filter
  // Ensures zero redirecting URLs (http://, www., /fr, legacy aliases, query params, or anchor fragments) ever appear
  const cleanEntries = rawEntries.filter(entry => {
    if (!entry || !entry.loc) return false;
    const locLower = entry.loc.toLowerCase();

    // 1. Explicitly Exclude Anchor Links & Query Strings
    if (locLower.includes('#') || locLower.includes('?')) return false;

    // 2. Parse URL to strictly validate scheme, host, and canonical pathname
    let parsedPath = '';
    try {
      const parsed = new URL(entry.loc);
      const hostname = parsed.hostname.toLowerCase();
      if (hostname.startsWith('www.')) return false;
      if (hostname === 'fantasyforge.pro' && parsed.protocol !== 'https:') return false;
      parsedPath = (parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname).toLowerCase();
    } catch {
      return false;
    }

    // 3. Reject localized /fr paths (/fr or /fr/*) and non-root trailing slashes
    if (parsedPath === '/fr' || parsedPath.startsWith('/fr/')) return false;

    // 4. Reject known 301-redirecting legacy paths and utility/private endpoints
    if (REDIRECTING_PATHS.has(parsedPath)) return false;
    if (
      parsedPath === '/blog' ||
      parsedPath.startsWith('/blog/') ||
      parsedPath.startsWith('/policies') ||
      parsedPath === '/search' ||
      parsedPath.startsWith('/search/') ||
      parsedPath === '/clear' ||
      parsedPath.startsWith('/clear/') ||
      parsedPath === '/cdn' ||
      parsedPath.startsWith('/cdn/') ||
      parsedPath.startsWith('/services/') ||
      parsedPath.startsWith('/customer_authentication') ||
      parsedPath.startsWith('/cart') ||
      parsedPath.startsWith('/admin') ||
      parsedPath.startsWith('/account') ||
      parsedPath.startsWith('/checkout') ||
      parsedPath.startsWith('/login') ||
      parsedPath.startsWith('/signup')
    ) {
      return false;
    }

    // 5. Explicitly Exclude Mock / Sample Print-on-Demand Items
    if (locLower.includes('/gelato_') || locLower.includes('/printify_') || locLower.includes('gelato_') || locLower.includes('printify_')) {
      return false;
    }

    // 6. Explicitly Exclude Utility Feeds, LLM txt files, XML Feeds, and Spec files
    if (locLower.includes('llms.txt') ||
        locLower.includes('llms-full.txt') ||
        locLower.includes('google-shopping.xml') ||
        locLower.includes('agent.json') ||
        locLower.includes('/api/feeds/') ||
        locLower.endsWith('.xml') ||
        locLower.endsWith('.txt') ||
        entry.category === 'feed') {
      return false;
    }

    return true;
  });

  // Deduplicate by location URL
  const seenUrls = new Set<string>();
  const finalEntries: SitemapUrlEntry[] = [];
  cleanEntries.forEach(entry => {
    if (!seenUrls.has(entry.loc)) {
      seenUrls.add(entry.loc);
      finalEntries.push(entry);
    }
  });

  return finalEntries;
}

/**
 * Generates valid sitemap.xml with optional Google Image Sitemap tags
 */
export function generateSitemapXml(options: SitemapGenerateOptions): string {
  const baseUrl = normalizeCanonicalBaseUrl(options.baseUrl);
  const entries = buildSitemapEntries(options);

  const xmlUrls = entries.map(entry => {
    let imgBlock = '';
    const absoluteImg = toAbsoluteSitemapUrl(entry.image, baseUrl);
    if (absoluteImg) {
      imgBlock = `
    <image:image>
      <image:loc>${escapeXml(absoluteImg)}</image:loc>
      ${entry.title ? `<image:title>${escapeXml(entry.title)}</image:title>` : ''}
      ${entry.imageCaption ? `<image:caption>${escapeXml(entry.imageCaption)}</image:caption>` : ''}
    </image:image>`;
    }

    const absoluteLoc = toAbsoluteSitemapUrl(entry.loc, baseUrl) || entry.loc;

    return `  <url>
    <loc>${escapeXml(absoluteLoc)}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>${imgBlock}
  </url>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${xmlUrls}
</urlset>`;
}

