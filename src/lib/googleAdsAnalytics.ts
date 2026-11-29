import { db } from './firebase';
import { doc, getDoc, setDoc, collection, addDoc, serverTimestamp, query, where, getDocs, orderBy, limit } from 'firebase/firestore';

export interface GoogleAdsConfig {
  // Google Ads
  conversionId: string; // e.g. AW-123456789
  purchaseLabel: string; // e.g. xyz_9876
  addToCartLabel?: string;
  enableGtag: boolean;
  gtmContainerId?: string; // e.g. GTM-XXXXXX

  // Google Analytics GA4
  gaMeasurementId?: string; // e.g. G-4829104829
  gaPropertyId?: string; // e.g. 928374102
  ga4Enabled?: boolean;

  // Google Search Console
  gscVerificationTag?: string; // e.g. wX928371092837192837
  gscEnabled?: boolean;

  // Google Merchant Center
  merchantId?: string; // e.g. 509283741
  merchantTargetCountry?: string; // e.g. US
  merchantCurrency?: string; // e.g. USD
  merchantFeedUrl?: string;

  // Meta (Facebook & Instagram Shop)
  metaPixelId?: string; // e.g. 918273645019283
  metaCapiToken?: string; // e.g. EAAG...
  metaCatalogId?: string; // e.g. 109283746501928
  metaShopEnabled?: boolean;

  // TikTok Shop
  tikTokPixelId?: string; // e.g. C8192039482
  tikTokShopId?: string; // e.g. US10928374
  tikTokAccessToken?: string;
  tikTokShopEnabled?: boolean;

  // Returning User Offers
  returningOfferCode: string; // e.g. RETURN15
  returningOfferDiscountPercent: number; // e.g. 15
  returningOfferEnabled: boolean;

  // Custom Google Ads / AW Code Snippet (raw script or event tag)
  customAwSnippet?: string;
}

export const DEFAULT_GOOGLE_ADS_CONFIG: GoogleAdsConfig = {
  conversionId: '',
  purchaseLabel: '',
  addToCartLabel: '',
  enableGtag: true,
  gtmContainerId: 'GTM-WLDG4GDN',

  gaMeasurementId: 'G-MFPG7QXNDM',
  gaPropertyId: '',
  ga4Enabled: true,

  gscVerificationTag: '',
  gscEnabled: false,

  merchantId: '',
  merchantTargetCountry: 'US',
  merchantCurrency: 'USD',
  merchantFeedUrl: '/api/feeds/google-merchant.xml',

  metaPixelId: '',
  metaCapiToken: '',
  metaCatalogId: '',
  metaShopEnabled: false,

  tikTokPixelId: '',
  tikTokShopId: '',
  tikTokAccessToken: '',
  tikTokShopEnabled: false,

  returningOfferCode: 'RETURN15',
  returningOfferDiscountPercent: 15,
  returningOfferEnabled: true,
  customAwSnippet: '',
};

// Global reference for stored config
let currentConfig: GoogleAdsConfig = { ...DEFAULT_GOOGLE_ADS_CONFIG };

// Clean legacy mock IDs from config
function sanitizeConfig(loaded: Partial<GoogleAdsConfig>): GoogleAdsConfig {
  const isMock = (val?: string) => !val || val.includes('11092837482') || val.includes('4829104829') || val.includes('918273645019283') || val.includes('C819203948271') || val.includes('wX928371092837192837');
  
  return {
    ...DEFAULT_GOOGLE_ADS_CONFIG,
    ...loaded,
    conversionId: isMock(loaded.conversionId) ? '' : (loaded.conversionId || ''),
    purchaseLabel: isMock(loaded.purchaseLabel) ? '' : (loaded.purchaseLabel || ''),
    addToCartLabel: loaded.addToCartLabel || '',
    enableGtag: !isMock(loaded.conversionId) && (loaded.enableGtag ?? false),
    gtmContainerId: loaded.gtmContainerId?.includes('FFCRE82') ? 'GTM-WLDG4GDN' : (loaded.gtmContainerId || 'GTM-WLDG4GDN'),
    gaMeasurementId: isMock(loaded.gaMeasurementId) ? '' : (loaded.gaMeasurementId || ''),
    gaPropertyId: isMock(loaded.gaPropertyId) ? '' : (loaded.gaPropertyId || ''),
    ga4Enabled: !isMock(loaded.gaMeasurementId) && (loaded.ga4Enabled ?? false),
    gscVerificationTag: isMock(loaded.gscVerificationTag) ? '' : (loaded.gscVerificationTag || ''),
    gscEnabled: !isMock(loaded.gscVerificationTag) && (loaded.gscEnabled ?? false),
    merchantId: loaded.merchantId?.includes('509283741') ? '' : (loaded.merchantId || ''),
    merchantTargetCountry: loaded.merchantTargetCountry || 'US',
    merchantCurrency: loaded.merchantCurrency || 'USD',
    merchantFeedUrl: loaded.merchantFeedUrl || '/api/feeds/google-merchant.xml',
    metaPixelId: isMock(loaded.metaPixelId) ? '' : (loaded.metaPixelId || ''),
    metaCapiToken: loaded.metaCapiToken?.includes('EAAG1092837465') ? '' : (loaded.metaCapiToken || ''),
    metaCatalogId: loaded.metaCatalogId?.includes('109283746501928') ? '' : (loaded.metaCatalogId || ''),
    metaShopEnabled: !isMock(loaded.metaPixelId) && (loaded.metaShopEnabled ?? false),
    tikTokPixelId: isMock(loaded.tikTokPixelId) ? '' : (loaded.tikTokPixelId || ''),
    tikTokShopId: loaded.tikTokShopId?.includes('US10928374') ? '' : (loaded.tikTokShopId || ''),
    tikTokAccessToken: loaded.tikTokAccessToken?.includes('tt_app_token_928374102') ? '' : (loaded.tikTokAccessToken || ''),
    tikTokShopEnabled: !isMock(loaded.tikTokPixelId) && (loaded.tikTokShopEnabled ?? false),
    returningOfferCode: loaded.returningOfferCode || 'RETURN15',
    returningOfferDiscountPercent: loaded.returningOfferDiscountPercent ?? 15,
    returningOfferEnabled: loaded.returningOfferEnabled ?? true,
    customAwSnippet: loaded.customAwSnippet || '',
  };
}

export interface ParsedGoogleAdsSnippet {
  conversionId?: string;
  purchaseLabel?: string;
  addToCartLabel?: string;
  gtmContainerId?: string;
  isFullGtag: boolean;
  isEventSnippet: boolean;
  detectedSummary: string[];
}

/**
 * Automatically parses raw Google Ads code, gtag.js scripts, or conversion event snippets
 * and extracts the AW- Conversion ID and Conversion Labels.
 */
export function parseGoogleAdsCodeSnippet(rawSnippet: string): ParsedGoogleAdsSnippet {
  const result: ParsedGoogleAdsSnippet = {
    isFullGtag: false,
    isEventSnippet: false,
    detectedSummary: []
  };

  if (!rawSnippet || typeof rawSnippet !== 'string') return result;

  const text = rawSnippet.trim();

  // 1. Detect conversion ID in 'AW-XXXXXXXXX' format
  const awMatch = text.match(/AW-\d+/i);
  if (awMatch) {
    result.conversionId = awMatch[0].toUpperCase();
    result.detectedSummary.push(`Conversion ID: ${result.conversionId}`);
  }

  // 2. Detect GTM container ID 'GTM-XXXXXX'
  const gtmMatch = text.match(/GTM-[A-Z0-9]+/i);
  if (gtmMatch) {
    result.gtmContainerId = gtmMatch[0].toUpperCase();
    result.detectedSummary.push(`GTM Container: ${result.gtmContainerId}`);
  }

  // 3. Detect 'send_to': 'AW-XXXX/YYYYYYYY'
  const sendToMatch = text.match(/['"]send_to['"]\s*:\s*['"](AW-[^/'"]+)\/([^'"]+)['"]/i);
  if (sendToMatch) {
    result.conversionId = sendToMatch[1].toUpperCase();
    const label = sendToMatch[2].trim();
    if (text.toLowerCase().includes('purchase') || text.toLowerCase().includes('transaction') || !result.purchaseLabel) {
      result.purchaseLabel = label;
      result.detectedSummary.push(`Purchase Label: ${label}`);
    } else if (text.toLowerCase().includes('add_to_cart')) {
      result.addToCartLabel = label;
      result.detectedSummary.push(`Add to Cart Label: ${label}`);
    }
    result.isEventSnippet = true;
  }

  // 4. Fallback search for label pattern like AW-123456/AbC-D_ef
  if (!result.purchaseLabel) {
    const rawSlashMatch = text.match(/(AW-\d+)\/([a-zA-Z0-9_-]+)/);
    if (rawSlashMatch) {
      result.conversionId = rawSlashMatch[1].toUpperCase();
      result.purchaseLabel = rawSlashMatch[2];
      result.detectedSummary.push(`Conversion Label: ${rawSlashMatch[2]}`);
    }
  }

  // 5. Detect if full gtag.js loader script is present
  if (text.includes('googletagmanager.com/gtag/js') || text.includes('gtag(') || text.includes('dataLayer')) {
    result.isFullGtag = true;
    result.detectedSummary.push('Standard Google tag (gtag.js) script detected');
  }

  return result;
}

// Initialize Visitor Session & Returning User Tracking
export interface VisitorSession {
  visitorId: string;
  visitCount: number;
  isReturning: boolean;
  firstVisit: string;
  lastVisit: string;
}

export function getVisitorSession(): VisitorSession {
  if (typeof window === 'undefined') {
    return { visitorId: 'guest', visitCount: 1, isReturning: false, firstVisit: new Date().toISOString(), lastVisit: new Date().toISOString() };
  }

  let visitorId = localStorage.getItem('ff_visitor_id');
  if (!visitorId) {
    visitorId = 'v_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
    localStorage.setItem('ff_visitor_id', visitorId);
  }

  const firstVisit = localStorage.getItem('ff_first_visit') || new Date().toISOString();
  if (!localStorage.getItem('ff_first_visit')) {
    localStorage.setItem('ff_first_visit', firstVisit);
  }

  const rawCount = parseInt(localStorage.getItem('ff_visit_count') || '0', 10);
  const newCount = rawCount + 1;
  localStorage.setItem('ff_visit_count', newCount.toString());
  localStorage.setItem('ff_last_visit', new Date().toISOString());

  return {
    visitorId,
    visitCount: newCount,
    isReturning: newCount > 1,
    firstVisit,
    lastVisit: new Date().toISOString(),
  };
}

// Fetch Google Ads settings from Firestore
export async function loadGoogleAdsConfig(): Promise<GoogleAdsConfig> {
  try {
    const configSnap = await getDoc(doc(db, 'settings', 'google_ads'));
    if (configSnap.exists()) {
      const data = configSnap.data() as Partial<GoogleAdsConfig>;
      currentConfig = sanitizeConfig({
        ...DEFAULT_GOOGLE_ADS_CONFIG,
        ...data,
        gaMeasurementId: data.gaMeasurementId || 'G-MFPG7QXNDM',
        ga4Enabled: data.ga4Enabled ?? true,
        enableGtag: data.enableGtag ?? true,
      });
    } else {
      currentConfig = { ...DEFAULT_GOOGLE_ADS_CONFIG };
    }
  } catch (err) {
    console.warn("Using default Google Ads config due to fetch guard:", err);
    currentConfig = { ...DEFAULT_GOOGLE_ADS_CONFIG };
  }
  return currentConfig;
}

// Save Google Ads settings to Firestore
export async function saveGoogleAdsConfig(config: GoogleAdsConfig): Promise<boolean> {
  try {
    const sanitized = sanitizeConfig({
      ...config,
      gaMeasurementId: config.gaMeasurementId?.trim() || 'G-MFPG7QXNDM',
      enableGtag: true,
      ga4Enabled: true,
    });
    await setDoc(doc(db, 'settings', 'google_ads'), sanitized, { merge: true });
    currentConfig = { ...sanitized };
    injectGoogleAdsScript(sanitized);
    return true;
  } catch (err) {
    console.error("Failed to save Google Ads config:", err);
    return false;
  }
}

// Dynamically inject scripts & meta tags for all enabled integrations
export function injectGoogleAdsScript(config: GoogleAdsConfig) {
  if (typeof window === 'undefined') return;

  // 1. Google Tag (GA4 + Google Ads)
  const gaId = config.gaMeasurementId?.trim() || 'G-MFPG7QXNDM';

  (window as any).dataLayer = (window as any).dataLayer || [];
  if (typeof (window as any).gtag !== 'function') {
    function gtag(...args: any[]) {
      (window as any).dataLayer.push(args);
    }
    (window as any).gtag = gtag;
  }

  const isSafeGoogleTagId = (id?: string) => !!id && /^(?:AW|G|GT|DC)-[A-Za-z0-9_-]{4,25}$/i.test(id.trim());
  const safeGaId = isSafeGoogleTagId(gaId) ? gaId : 'G-MFPG7QXNDM';
  const safeConversionId = isSafeGoogleTagId(config.conversionId) ? config.conversionId.trim() : '';
  const safeMainGtagId = safeGaId || safeConversionId;

  if (safeMainGtagId) {
    const scriptId = 'google-tag-js';
    const hasScript = document.getElementById(scriptId) || document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
    if (!hasScript) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(safeMainGtagId)}`;
      document.head.appendChild(script);
    }

    if (typeof (window as any).gtag === 'function') {
      (window as any).gtag('js', new Date());
      if (safeGaId) {
        (window as any).gtag('config', safeGaId, { send_page_view: true });
      }
      if (safeConversionId) {
        (window as any).gtag('config', safeConversionId);
      }
    }
  }

  // 1a. Google Tag Manager (GTM-XXXXXX) Container Loader
  const gtmId = config.gtmContainerId?.trim() || 'GTM-WLDG4GDN';
  if (gtmId && /^GTM-[A-Z0-9]+$/i.test(gtmId)) {
    const gtmScriptExists = document.querySelector(`script[src*="googletagmanager.com/gtm.js?id=${gtmId}"]`);
    if (!gtmScriptExists) {
      (window as any).dataLayer = (window as any).dataLayer || [];
      (window as any).dataLayer.push({
        'gtm.start': new Date().getTime(),
        event: 'gtm.js',
      });
      const gtmScript = document.createElement('script');
      gtmScript.async = true;
      gtmScript.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
      document.head.appendChild(gtmScript);
    }
  }

  // 1b. Custom Google Ads / AW Snippet: extract only validated Google tag IDs (never execute arbitrary raw scripts)
  if (config.customAwSnippet && config.customAwSnippet.trim()) {
    const extractedTagIds = Array.from(
      new Set(
        (config.customAwSnippet.match(/\b(?:AW|G|GT|DC)-[A-Za-z0-9_-]{4,25}\b/gi) || [])
          .map((id) => id.toUpperCase())
      )
    );
    for (const tagId of extractedTagIds) {
      if (!document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${tagId}"]`)) {
        const tagScript = document.createElement('script');
        tagScript.async = true;
        tagScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tagId)}`;
        document.head.appendChild(tagScript);
      }
      if (typeof (window as any).gtag === 'function') {
        (window as any).gtag('config', tagId);
      }
    }
  }

  // 2. Google Search Console Meta Verification Tag
  if (config.gscVerificationTag) {
    let metaTag = document.querySelector('meta[name="google-site-verification"]');
    if (!metaTag) {
      metaTag = document.createElement('meta');
      metaTag.setAttribute('name', 'google-site-verification');
      document.head.appendChild(metaTag);
    }
    const cleanTag = config.gscVerificationTag.replace(/^google-site-verification=/, '').trim();
    metaTag.setAttribute('content', cleanTag);
  }

  // 3. Meta (Facebook / Instagram) Pixel
  const safeMetaPixelId = config.metaPixelId?.trim() || '';
  if (safeMetaPixelId && /^\d{5,25}$/.test(safeMetaPixelId) && config.metaShopEnabled) {
    if (!document.getElementById('meta-pixel-js')) {
      const script = document.createElement('script');
      script.id = 'meta-pixel-js';
      script.textContent = `
        !function(f,b,e,v,n,t,s)
        {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
        n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t,s)}(window, document,'script',
        'https://connect.facebook.net/en_US/fbevents.js');
        fbq('init', ${JSON.stringify(safeMetaPixelId)});
        fbq('track', 'PageView');
      `;
      document.head.appendChild(script);
    }
  }

  // 4. TikTok Pixel
  const safeTikTokPixelId = config.tikTokPixelId?.trim() || '';
  if (safeTikTokPixelId && /^[A-Za-z0-9_-]{5,40}$/.test(safeTikTokPixelId) && config.tikTokShopEnabled) {
    if (!document.getElementById('tiktok-pixel-js')) {
      const script = document.createElement('script');
      script.id = 'tiktok-pixel-js';
      script.textContent = `
        !function (w, d, t) {
          w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];
          ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);
          ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};
          ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";
          ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};
          var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;
          var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};
          ttq.load(${JSON.stringify(safeTikTokPixelId)});
          ttq.page();
        }(window, document, 'ttq');
      `;
      document.head.appendChild(script);
    }
  }
}

// Helper to get local analytics events cache
export function getLocalAnalyticsEvents(): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('ff_local_analytics_events');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// Helper to record local analytics event
export function recordLocalAnalyticsEvent(event: any) {
  if (typeof window === 'undefined') return;
  try {
    const existing = getLocalAnalyticsEvents();
    const updated = [event, ...existing].slice(0, 300); // Keep last 300
    localStorage.setItem('ff_local_analytics_events', JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues
  }
}

// Dispatch Page View Event to Analytics & Firestore
export async function trackPageView(pageName: string, userId?: string | null) {
  const session = getVisitorSession();

  // Record locally first for instant, guaranteed telemetry on Overview tab
  const localEvent = {
    id: 'local_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    eventName: 'page_view',
    eventType: 'page_view',
    pageName: pageName || 'home',
    visitorId: session.visitorId,
    visitCount: session.visitCount,
    isReturning: session.isReturning,
    userId: userId || null,
    timestamp: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
  };
  recordLocalAnalyticsEvent(localEvent);

  // Dispatch structured GTM dataLayer event + GA4 gtag
  if (typeof window !== 'undefined') {
    (window as any).dataLayer = (window as any).dataLayer || [];
    (window as any).dataLayer.push({
      event: 'virtual_page_view',
      page_title: pageName || 'home',
      page_location: window.location.href,
      page_path: window.location.pathname + window.location.search,
      visitor_id: session.visitorId,
      is_returning: session.isReturning,
      user_id: userId || undefined,
    });
  }

  if (typeof window !== 'undefined' && (window as any).gtag) {
    const gaId = currentConfig.gaMeasurementId || 'G-MFPG7QXNDM';
    try {
      (window as any).gtag('event', 'page_view', {
        page_title: pageName,
        page_location: window.location.href,
        page_path: window.location.pathname + window.location.search,
        send_to: gaId,
      });

      if (currentConfig.conversionId) {
        (window as any).gtag('event', 'page_view', {
          page_title: pageName,
          page_location: window.location.href,
          send_to: currentConfig.conversionId,
        });
      }
    } catch (e) {
      console.warn('[GA4 page_view dispatch note]:', e);
    }
  }

  // Log to Firestore Analytics (with eventName compliant with firestore.rules)
  try {
    await addDoc(collection(db, 'analytics_events'), {
      eventName: 'page_view',
      eventType: 'page_view',
      pageName: pageName || 'home',
      visitorId: session.visitorId,
      visitCount: session.visitCount,
      isReturning: session.isReturning,
      userId: userId || null,
      timestamp: serverTimestamp(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    });
  } catch (err) {
    // Non-blocking telemetry
    console.debug("Telemetry logging notice:", err);
  }
}

// Dispatch Conversion Event to Google Analytics 4 & Google Ads
export async function trackGoogleAdsConversion(
  eventName: 'purchase' | 'add_to_cart' | 'begin_checkout',
  data: { transactionId?: string; value: number; currency?: string; items?: any[] },
  userId?: string | null
) {
  const session = getVisitorSession();
  const currency = data.currency || 'USD';

  // Record conversion locally
  const localConversion = {
    id: 'local_conv_' + Date.now(),
    eventName: `conversion_${eventName}`,
    eventType: `conversion_${eventName}`,
    value: data.value,
    currency,
    transactionId: data.transactionId || null,
    itemsCount: data.items?.length || 0,
    visitorId: session.visitorId,
    isReturning: session.isReturning,
    userId: userId || null,
    timestamp: new Date().toISOString(),
  };
  recordLocalAnalyticsEvent(localConversion);

  // Push standard GTM Ecommerce dataLayer object (clears previous ecommerce object first per Google best practices)
  if (typeof window !== 'undefined') {
    (window as any).dataLayer = (window as any).dataLayer || [];
    (window as any).dataLayer.push({ ecommerce: null });
    (window as any).dataLayer.push({
      event: eventName,
      ecommerce: {
        transaction_id: data.transactionId || undefined,
        value: Number(data.value || 0),
        currency: currency,
        items: (data.items || []).map((item: any, index: number) => ({
          item_id: String(item.item_id || item.id || `sku_${index}`),
          item_name: String(item.item_name || item.name || 'Fantasy Forge Gear'),
          item_category: String(item.item_category || item.category || 'Apparel'),
          item_variant: String(item.item_variant || item.size || item.color || ''),
          price: Number(item.price || 0),
          quantity: Number(item.quantity || 1),
        })),
      },
      user_id: userId || undefined,
      visitor_id: session.visitorId,
    });
  }

  if (typeof window !== 'undefined' && (window as any).gtag) {
    const gaId = currentConfig.gaMeasurementId || 'G-MFPG7QXNDM';
    try {
      // Google Analytics 4 Ecommerce standard event
      (window as any).gtag('event', eventName, {
        send_to: gaId,
        value: data.value,
        currency: currency,
        transaction_id: data.transactionId || '',
        items: data.items || [],
      });

      // Google Ads conversion event if conversionId is configured
      if (currentConfig.conversionId) {
        const sendTo = currentConfig.purchaseLabel 
          ? `${currentConfig.conversionId}/${currentConfig.purchaseLabel}` 
          : currentConfig.conversionId;

        (window as any).gtag('event', eventName, {
          send_to: sendTo,
          value: data.value,
          currency: currency,
          transaction_id: data.transactionId || '',
          items: data.items || [],
        });
      }
      console.log(`[Analytics Event Fired]: ${eventName}`, { gaId, ...data });
    } catch (e) {
      console.warn('[GA4 conversion dispatch note]:', e);
    }
  }

  // Record conversion in Firestore for Admin Telemetry
  try {
    await addDoc(collection(db, 'analytics_events'), {
      eventName: `conversion_${eventName}`,
      eventType: `conversion_${eventName}`,
      value: data.value,
      currency,
      transactionId: data.transactionId || null,
      itemsCount: data.items?.length || 0,
      visitorId: session.visitorId,
      isReturning: session.isReturning,
      userId: userId || null,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.debug("Conversion event log notice:", err);
  }
}

/**
 * Send an immediate live test ping to Google Analytics 4 (Realtime verification)
 */
export function sendGaRealtimeTestPing(customLabel: string = 'Admin Test Beacon'): boolean {
  if (typeof window === 'undefined') return false;
  const gaId = currentConfig.gaMeasurementId || 'G-MFPG7QXNDM';
  try {
    (window as any).dataLayer = (window as any).dataLayer || [];
    if (typeof (window as any).gtag !== 'function') {
      function gtag(...args: any[]) {
        (window as any).dataLayer.push(args);
      }
      (window as any).gtag = gtag;
    }

    const gtag = (window as any).gtag;
    gtag('js', new Date());
    gtag('config', gaId, { send_page_view: true });

    gtag('event', 'page_view', {
      page_title: 'Fantasy Forge Store - Realtime Test Ping',
      page_location: window.location.href,
      page_path: window.location.pathname,
      send_to: gaId,
    });

    gtag('event', 'user_engagement', {
      engagement_time_msec: 1500,
      send_to: gaId,
    });

    gtag('event', 'guild_beacon_test', {
      event_category: 'testing',
      event_label: customLabel,
      value: 1,
      send_to: gaId,
    });

    console.log(`[GA4 Realtime Ping Dispatched to ${gaId}]`);
    return true;
  } catch (err) {
    console.error('Failed dispatching GA4 test ping:', err);
    return false;
  }
}
