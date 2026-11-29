/**
 * TikTok Pixel Integration Service for TikTok Shop & Analytics
 * Pixel ID: DBG2IR3C77UEENV8BOGG
 */

declare global {
  interface Window {
    ttq?: {
      load: (pixelId: string, options?: any) => void;
      page: () => void;
      track: (eventName: string, properties?: Record<string, any>) => void;
      identify: (userProperties: Record<string, any>) => void;
    };
  }
}

export const TIKTOK_PIXEL_ID = 'DBG2IR3C77UEENV8BOGG';

/**
 * Tracks generic page views
 */
export function trackTikTokPageView() {
  if (typeof window !== 'undefined' && window.ttq && typeof window.ttq.page === 'function') {
    try {
      window.ttq.page();
    } catch (e) {
      console.warn('TikTok Pixel track page failed:', e);
    }
  }
}

/**
 * Tracks product detail view (ViewContent)
 */
export function trackTikTokViewContent(product: {
  id: string | number;
  name: string;
  price?: number | string;
  category?: string;
}) {
  if (typeof window !== 'undefined' && window.ttq && typeof window.ttq.track === 'function') {
    try {
      window.ttq.track('ViewContent', {
        content_id: String(product.id),
        content_name: product.name,
        content_type: 'product',
        currency: 'USD',
        value: Number(product.price) || 0
      });
    } catch (e) {
      console.warn('TikTok Pixel track ViewContent failed:', e);
    }
  }
}

/**
 * Tracks AddToCart event
 */
export function trackTikTokAddToCart(product: {
  id: string | number;
  name: string;
  price?: number | string;
  quantity?: number;
}) {
  if (typeof window !== 'undefined' && window.ttq && typeof window.ttq.track === 'function') {
    try {
      window.ttq.track('AddToCart', {
        content_id: String(product.id),
        content_name: product.name,
        content_type: 'product',
        quantity: product.quantity || 1,
        currency: 'USD',
        value: (Number(product.price) || 0) * (product.quantity || 1)
      });
    } catch (e) {
      console.warn('TikTok Pixel track AddToCart failed:', e);
    }
  }
}

/**
 * Tracks InitiateCheckout event
 */
export function trackTikTokInitiateCheckout(items: Array<{ id: string | number; name: string; price?: number | string; quantity?: number }>, totalValue: number) {
  if (typeof window !== 'undefined' && window.ttq && typeof window.ttq.track === 'function') {
    try {
      window.ttq.track('InitiateCheckout', {
        contents: items.map(item => ({
          content_id: String(item.id),
          content_name: item.name,
          quantity: item.quantity || 1,
          price: Number(item.price) || 0
        })),
        content_type: 'product',
        currency: 'USD',
        value: Number(totalValue) || 0
      });
    } catch (e) {
      console.warn('TikTok Pixel track InitiateCheckout failed:', e);
    }
  }
}

/**
 * Tracks CompletePayment event (Purchase / TikTok Shop order conversion)
 */
export function trackTikTokCompletePayment(orderId: string, items: Array<{ id: string | number; name: string; price?: number | string; quantity?: number }>, totalValue: number) {
  if (typeof window !== 'undefined' && window.ttq && typeof window.ttq.track === 'function') {
    try {
      window.ttq.track('CompletePayment', {
        content_id: orderId,
        contents: items.map(item => ({
          content_id: String(item.id),
          content_name: item.name,
          quantity: item.quantity || 1,
          price: Number(item.price) || 0
        })),
        content_type: 'product',
        currency: 'USD',
        value: Number(totalValue) || 0
      });
    } catch (e) {
      console.warn('TikTok Pixel track CompletePayment failed:', e);
    }
  }
}
