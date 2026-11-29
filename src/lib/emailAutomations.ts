/**
 * Shared types, helpers, and live email preview renderer for the
 * Built-In Multi-Step Email Flows Engine & Klaviyo REST API Sync.
 */

export type AutomationTriggerType =
  | 'welcome_series'
  | 'abandoned_cart'
  | 'post_purchase'
  | 'win_back'
  | 'order_cancelled'
  | 'back_in_stock';

export type DelayUnit = 'minutes' | 'hours' | 'days';

export interface EmailFlowStep {
  id: string;
  stepOrder: number;
  name: string;
  delayValue: number;
  delayUnit: DelayUnit;
  skipIfConverted: boolean;
  subject: string;
  preheader: string;
  eyebrow: string;
  headline: string;
  bodyHtml: string;
  ctaText: string;
  ctaUrl: string;
  attachCoupon: boolean;
  couponPrefix: string;
  couponType: 'percent' | 'flat';
  couponValue: number;
  couponExpiryDays: number;
  startDate?: string;
  endDate?: string;
}

export interface EmailFlow {
  id: string;
  name: string;
  description: string;
  triggerType: AutomationTriggerType;
  status: 'active' | 'paused';
  inactivityDays?: number;
  abandonThresholdMinutes?: number;
  startDate?: string;
  endDate?: string;
  steps: EmailFlowStep[];
  enrolledCount: number;
  sentCount: number;
  convertedCount: number;
  updatedAt?: string;
}

export type AutomationJobStatus =
  | 'scheduled'
  | 'processing'
  | 'sent'
  | 'skipped'
  | 'cancelled'
  | 'failed';

export interface AutomationJob {
  id: string;
  flowId: string;
  flowName: string;
  stepId: string;
  stepName?: string;
  stepOrder: number;
  recipientEmail: string;
  recipientName: string;
  triggerType: AutomationTriggerType;
  status: AutomationJobStatus;
  skipReason?: string;
  errorMessage?: string;
  promoCodeGenerated?: string;
  messageId?: string;
  contextData?: Record<string, any>;
  runAt: string;
  executedAt?: string;
  createdAt: string;
}

export interface StockAlertSubscription {
  id: string;
  email: string;
  productId: string;
  productTitle: string;
  variantLabel?: string;
  productUrl?: string;
  status: 'waiting' | 'notified';
  createdAt: string;
  notifiedAt?: string;
}

export interface KlaviyoSyncEventToggles {
  welcome: boolean;
  cart: boolean;
  checkout: boolean;
  orderPlaced: boolean;
  orderCancelled: boolean;
  backInStock: boolean;
  winBack: boolean;
}

export interface KlaviyoConfigSummary {
  enabled: boolean;
  configured: boolean;
  maskedPrivateKey: string | null;
  publicSiteId: string;
  defaultListId: string;
  revision: string;
  subscribeOnNewsletter: boolean;
  syncEvents: KlaviyoSyncEventToggles;
  updatedAt?: string;
}

export interface KlaviyoSyncLog {
  id: string;
  action: string;
  email?: string;
  metricName?: string;
  status: 'success' | 'error' | 'skipped';
  httpStatus?: number;
  message: string;
  timestamp: string;
}

export const TRIGGER_LABELS: Record<AutomationTriggerType, { label: string; triggerSummary: string }> = {
  welcome_series: {
    label: 'Welcome Series',
    triggerSummary: 'Newsletter opt-in or new account creation',
  },
  abandoned_cart: {
    label: 'Abandoned Cart',
    triggerSummary: 'Cart or checkout email idle without purchase',
  },
  post_purchase: {
    label: 'Post-Purchase & Review',
    triggerSummary: 'Completed order confirmed via Stripe or checkout',
  },
  win_back: {
    label: 'Customer Win-Back',
    triggerSummary: 'No new purchase after inactivity window',
  },
  order_cancelled: {
    label: 'Order Cancelled',
    triggerSummary: 'Order cancelled by customer or administrator',
  },
  back_in_stock: {
    label: 'Back in Stock',
    triggerSummary: 'Out-of-stock item restocked for waitlist shoppers',
  },
};

export const PERSONALIZATION_VARIABLES = [
  { token: '{{first_name}}', description: 'Customer first name' },
  { token: '{{promo_code}}', description: 'Auto-generated 1-time code' },
  { token: '{{discount_label}}', description: 'Formatted discount value' },
  { token: '{{order_id}}', description: 'Order identifier' },
  { token: '{{order_total}}', description: 'Formatted order amount' },
  { token: '{{product_title}}', description: 'Restocked item name' },
  { token: '{{cart_items_html}}', description: 'Cart line items summary' },
];

export function formatDelayLabel(value: number, unit: DelayUnit): string {
  const numeric = Math.max(0, Number(value) || 0);
  if (numeric === 0) return 'Immediately';
  const singular = unit.endsWith('s') ? unit.slice(0, -1) : unit;
  const displayUnit = numeric === 1 ? singular : unit;
  return `Wait ${numeric} ${displayUnit}`;
}

export function getLocalDateYmd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function evaluateRunDateRange(
  range?: { startDate?: string; endDate?: string } | null,
  targetDate: Date = new Date()
): { inRange: boolean; state: 'always' | 'active' | 'upcoming' | 'ended'; reason?: string } {
  const start = String(range?.startDate || '').trim().slice(0, 10);
  const end = String(range?.endDate || '').trim().slice(0, 10);
  if (!start && !end) {
    return { inRange: true, state: 'always' };
  }
  const today = getLocalDateYmd(targetDate);
  if (start && today < start) {
    return { inRange: false, state: 'upcoming', reason: `Scheduled to start ${start}` };
  }
  if (end && today > end) {
    return { inRange: false, state: 'ended', reason: `Run date range ended ${end}` };
  }
  return { inRange: true, state: 'active' };
}

export function formatRunDateRangeLabel(range?: { startDate?: string; endDate?: string } | null): string {
  const start = String(range?.startDate || '').trim().slice(0, 10);
  const end = String(range?.endDate || '').trim().slice(0, 10);
  if (!start && !end) return 'Always active (no date limit)';
  const fmt = (ymd: string) => {
    const dt = new Date(`${ymd}T00:00:00`);
    if (Number.isNaN(dt.getTime())) return ymd;
    return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };
  if (start && end) return `${fmt(start)} – ${fmt(end)}`;
  if (start) return `From ${fmt(start)}`;
  return `Until ${fmt(end)}`;
}

export function renderAutomationPreviewHtml(
  step: EmailFlowStep,
  flow: EmailFlow,
  sampleOverrides?: Partial<{
    firstName: string;
    promoCode: string;
    orderId: string;
    orderTotal: string;
    productTitle: string;
    cartItemsHtml: string;
  }>
): string {
  const firstName = sampleOverrides?.firstName || 'Adventurer';
  const promoCode =
    sampleOverrides?.promoCode ||
    (step.attachCoupon ? `${(step.couponPrefix || 'FORGE').toUpperCase()}-7X9K` : 'FORGE15');
  const discountLabel =
    step.couponType === 'flat'
      ? `$${Number(step.couponValue || 10).toFixed(2)} OFF`
      : `${Number(step.couponValue || 15)}% OFF`;
  const orderId = sampleOverrides?.orderId || 'ORD-48219';
  const orderTotal = sampleOverrides?.orderTotal || '$64.50';
  const productTitle = sampleOverrides?.productTitle || 'Dragonscale Heavyweight Hoodie';
  const cartItemsHtml =
    sampleOverrides?.cartItemsHtml ||
    `<div style="background:#1c1917;border:1px solid #3f3a36;border-radius:12px;padding:14px 16px;margin:16px 0;text-align:left;">
      <div style="font-size:12px;color:#fbbf24;font-weight:700;margin-bottom:6px;">Items waiting in your bag</div>
      <div style="font-size:13px;color:#e7e5e4;line-height:1.5;">1x ${productTitle} (L · Obsidian) — $54.00</div>
    </div>`;

  const applyTokens = (input: string) =>
    String(input || '')
      .replace(/\{\{\s*first_name\s*\}\}/gi, firstName)
      .replace(/\{\{\s*promo_code\s*\}\}/gi, promoCode)
      .replace(/\{\{\s*discount_label\s*\}\}/gi, discountLabel)
      .replace(/\{\{\s*order_id\s*\}\}/gi, orderId)
      .replace(/\{\{\s*order_total\s*\}\}/gi, orderTotal)
      .replace(/\{\{\s*product_title\s*\}\}/gi, productTitle)
      .replace(/\{\{\s*cart_items_html\s*\}\}/gi, cartItemsHtml);

  const headline = applyTokens(step.headline);
  const bodyHtml = applyTokens(step.bodyHtml).replace(/\n/g, '<br/>');
  const ctaText = applyTokens(step.ctaText || 'Visit Store');
  const eyebrow = applyTokens(step.eyebrow || flow.name);

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #141210; color: #f5f5f4; border-radius: 18px; border: 1px solid rgba(245, 158, 11, 0.35); overflow: hidden;">
      <div style="padding: 32px 28px;">
        <div style="text-align: center; margin-bottom: 22px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: #fbbf24; margin-bottom: 10px;">
            ${eyebrow}
          </div>
          <h1 style="color: #fef3c7; font-size: 24px; font-weight: 800; margin: 0 0 12px; line-height: 1.25;">
            ${headline}
          </h1>
          <div style="color: #d6d3d1; font-size: 14px; line-height: 1.65; text-align: left;">
            ${bodyHtml}
          </div>
        </div>

        ${
          step.attachCoupon
            ? `
          <div style="background: #1f1a16; border: 2px dashed #f59e0b; border-radius: 14px; padding: 20px; text-align: center; margin: 22px 0;">
            <div style="font-size: 11px; color: #fbbf24; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 6px;">
              ${discountLabel} · SINGLE-USE CODE
            </div>
            <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 26px; font-weight: 800; color: #ffffff; letter-spacing: 4px; margin: 6px 0;">
              ${promoCode}
            </div>
            <div style="font-size: 12px; color: #a8a29e; margin-top: 4px;">
              Automatically valid for ${step.couponExpiryDays || 7} days at checkout
            </div>
          </div>`
            : ''
        }

        <div style="text-align: center; margin: 26px 0 18px;">
          <a href="#preview-cta" style="display: inline-block; background: #d97706; color: #ffffff; font-weight: 700; font-size: 14px; padding: 13px 28px; border-radius: 10px; text-decoration: none;">
            ${ctaText}
          </a>
        </div>

        <div style="border-top: 1px solid #292524; margin-top: 24px; padding-top: 16px; text-align: center; font-size: 11px; color: #78716c; line-height: 1.6;">
          Fantasy Forge Creations · Automated Customer Dispatch<br/>
          <a href="#unsubscribe" style="color: #fbbf24; text-decoration: underline;">Unsubscribe in 1-click</a>
        </div>
      </div>
    </div>
  `;
}
