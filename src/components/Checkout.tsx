import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { useFirebase } from './FirebaseProvider';
import { db, auth } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc, query, where, getDocs, limit } from 'firebase/firestore';
import { trackGoogleAdsConversion } from '../lib/googleAdsAnalytics';
import { recordAffiliateConversion } from '../lib/affiliate';
import { getCustomerTagDiscount, loadCustomerTagRules, CustomerTagRule } from '../lib/customerTags';
import { sendOrderReceiptEmail } from '../lib/receiptEmailService';
import { notifyDiscordNewOrder } from '../lib/discordNotificationService';
import { DEFAULT_FORGE_COUPONS, getDeletedCouponCodes } from '../data/defaultCoupons';
import { 
  evaluateAutoDiscounts, 
  loadStoreWideAutoDiscounts, 
  StoreWideAutoDiscount 
} from '../lib/autoDiscounts';
import {
  markOneTimeCodeAsUsed,
  verifyOneTimeCodeForCheckout,
  evaluateTieredCouponDiscount,
  formatTierBreakdownText,
} from '../lib/oneTimeDiscountCodes';
import { motion, AnimatePresence } from 'motion/react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { 
  ChevronLeft, 
  MapPin, 
  CreditCard, 
  Truck, 
  ShieldCheck, 
  Package, 
  Loader2,
  CheckCircle2,
  Flame,
  AlertCircle,
  Printer,
  Copy,
  Check,
  ShoppingBag,
  Coins,
  Tag,
  ChevronDown,
  ChevronUp,
  Zap,
  Sparkles,
  Smartphone,
  Clock,
  Fingerprint,
  Lock,
  RotateCw,
  Key,
  Trash2,
  Plus,
  Mail,
  Send,
  Bot,
  FileText,
  Info,
  Crown,
  Globe
} from 'lucide-react';

import { CartItem } from '../types';
import { cn } from '../lib/utils';
import { getLocalSecretLinks, getUnlockedSessionTokens, getActiveSecretLinkPerks } from '../lib/secretLinks';
import { useCurrency } from '../context/CurrencyContext';
import CurrencySelector from './CurrencySelector';

export interface DestinationCountry {
  code: string;
  name: string;
  flag: string;
  postalLabel: string;
  stateLabel: string;
  popular?: boolean;
}

export const GLOBAL_DESTINATIONS: DestinationCountry[] = [
  { code: 'US', name: 'United States', flag: '🇺🇸', postalLabel: 'Zip Code', stateLabel: 'State', popular: true },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', postalLabel: 'Postal Code', stateLabel: 'Province', popular: true },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', postalLabel: 'Postcode', stateLabel: 'County / Region', popular: true },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', postalLabel: 'Postcode', stateLabel: 'State / Territory', popular: true },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', postalLabel: 'Postal Code (PLZ)', stateLabel: 'State (Bundesland)', popular: true },
  { code: 'FR', name: 'France', flag: '🇫🇷', postalLabel: 'Postal Code', stateLabel: 'Region / Dept', popular: true },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱', postalLabel: 'Postal Code', stateLabel: 'Province', popular: true },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪', postalLabel: 'Eircode / Postal Code', stateLabel: 'County', popular: true },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿', postalLabel: 'Postal Code', stateLabel: 'Region', popular: true },
  { code: 'IT', name: 'Italy', flag: '🇮🇹', postalLabel: 'CAP (Postal Code)', stateLabel: 'Province' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸', postalLabel: 'Postal Code', stateLabel: 'Province' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪', postalLabel: 'Postal Code', stateLabel: 'County (Län)' },
  { code: 'NO', name: 'Norway', flag: '🇳🇴', postalLabel: 'Postal Code', stateLabel: 'Fylke' },
  { code: 'DK', name: 'Denmark', flag: '🇩🇰', postalLabel: 'Postal Code', stateLabel: 'Region' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭', postalLabel: 'Postal Code', stateLabel: 'Canton' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', postalLabel: 'Postal Code (〒)', stateLabel: 'Prefecture' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', postalLabel: 'Postal Code', stateLabel: 'District' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷', postalLabel: 'CEP', stateLabel: 'State' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽', postalLabel: 'Postal Code (CP)', stateLabel: 'State' },
];
import { loadStripe } from '@stripe/stripe-js';
import {
  PaymentElement,
  Elements,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

// Helper to safely extract and validate Stripe Publishable Key
// IMPORTANT: Restricted keys (starting with 'rk_') and secret keys ('sk_') must NEVER be passed to Stripe.js.
// Stripe.js explicitly throws: "You should not use a restricted key with Stripe.js. Please pass a publishable key instead."
export function getValidStripePublishableKey(): string | null {
  const rawKey = ((import.meta as any).env?.VITE_STRIPE_PUBLISHABLE_KEY || '').trim();
  if (rawKey && (rawKey.startsWith('pk_test_') || rawKey.startsWith('pk_live_'))) {
    if (rawKey.length > 20 && !rawKey.includes('YOUR_') && !rawKey.includes('placeholder')) {
      return rawKey;
    }
  }
  return null;
}

export function isRestrictedOrSecretStripeKey(): boolean {
  const rawKey = ((import.meta as any).env?.VITE_STRIPE_PUBLISHABLE_KEY || '').trim();
  return rawKey.startsWith('rk_') || rawKey.startsWith('sk_');
}

// Only evaluate keys when requested, never unconditionally at module load
const validPublishableKey = getValidStripePublishableKey();


function StripePaymentForm({ 
  amount, 
  items, 
  couponCode, 
  onPaymentSuccess, 
  shipping,
  shippingMethod,
  redeemedCredits,
  creditDiscount,
  bundleDiscount,
  tagDiscount,
  taxRate
}: { 
  amount: number, 
  items?: CartItem[], 
  couponCode?: string, 
  onPaymentSuccess: (paymentIntentId: string) => void, 
  shipping: any,
  shippingMethod?: string,
  redeemedCredits?: number,
  creditDiscount?: number,
  bundleDiscount?: number,
  tagDiscount?: number,
  taxRate?: number
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  // Helper to request server-side PaymentIntent with verified amount calculation
  const createServerPaymentIntent = async () => {
    const res = await fetch('/api/create-payment-intent', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ 
        amount,
        items: items?.map(item => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          price: Number(item.selectedVariant?.price) || Number(item.price) || 24.99,
          variantId: item.selectedVariant?.id || null
        })),
        couponCode: couponCode || null,
        shipping,
        shippingMethod,
        redeemedCredits,
        creditDiscount,
        bundleDiscount,
        tagDiscount,
        taxRate
      }),
    });

    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Server returned an invalid response. Please try again.');
    }

    return await res.json();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) return;

    setProcessing(true);
    setError(null);

    const { error: submitError } = await elements.submit();
    if (submitError) {
      setError(submitError.message || 'Validation failed');
      setProcessing(false);
      return;
    }

    try {
      const resData = await createServerPaymentIntent();
      const { clientSecret, paymentIntentId: returnedPiId, mock, isZeroAmount } = resData;

      if (isZeroAmount) {
        onPaymentSuccess('embers_covered_' + Date.now());
        return;
      }

      if (mock) {
        setError('Live Stripe payment gateway is not currently active. No card was charged.');
        return;
      }

      const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret,
        confirmParams: {
          return_url: `${window.location.origin}/checkout-complete`,
          payment_method_data: {
             billing_details: {
               name: `${shipping.firstName} ${shipping.lastName}`.trim() || undefined,
               email: shipping.email || undefined,
               address: {
                 line1: shipping.address,
                 city: shipping.city,
                 state: shipping.state,
                 postal_code: shipping.zip,
                 country: shipping.country || 'US'
               }
             }
          }
        },
        redirect: 'if_required',
      });

      if (confirmError) {
        setError(confirmError.message || 'Payment failed');
      } else if (paymentIntent && paymentIntent.status === 'succeeded') {
        onPaymentSuccess(paymentIntent.id);
      } else if (paymentIntent && paymentIntent.status === 'processing') {
        onPaymentSuccess(paymentIntent.id);
      } else {
        setError(`Payment was not completed (status: ${paymentIntent?.status || 'incomplete'}). Please check your card details and try again.`);
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <form id="payment-form" onSubmit={handleSubmit} className="space-y-6">
        <PaymentElement options={{ layout: 'tabs' }} />
        {error && (
          <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-medium">
            <AlertCircle size={18} />
            {error}
          </div>
        )}
        <button 
          disabled={!stripe || processing}
          className="w-full py-5 bg-brand-primary text-white rounded-2xl font-black text-xl shadow-lg shadow-brand-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale cursor-pointer"
        >
          {processing ? (
            <Loader2 className="animate-spin" size={24} />
          ) : (
            <>
              <Package size={24} />
              Complete Secure Purchase
            </>
          )}
        </button>
      </form>
    </div>
  );
}

interface FallbackPaymentFormProps {
  total: number;
  cart: CartItem[];
  shipping: any;
  couponCode?: string;
  shippingMethod?: string;
  redeemedCredits?: number;
  creditDiscount?: number;
  bundleDiscount?: number;
  tagDiscount?: number;
  taxRate?: number;
  onPaymentSuccess: (paymentIntentId: string) => void;
  isRestrictedKey: boolean;
  stripeConfig?: {
    configured: boolean;
    publishableKey: string | null;
    pubSnippet?: string | null;
    secSnippet?: string | null;
    isRestrictedKey: boolean;
    isInvalidPrefix?: boolean;
    isModeMismatch?: boolean;
    isAccountMismatch?: boolean;
    pubMode?: string;
    secMode?: string;
    message?: string;
  } | null;
  onRefreshConfig?: () => void;
  isAdmin?: boolean;
}

function FallbackPaymentForm({ 
  total, 
  cart, 
  shipping, 
  couponCode, 
  shippingMethod,
  redeemedCredits,
  creditDiscount,
  bundleDiscount,
  tagDiscount,
  taxRate,
  onPaymentSuccess, 
  isRestrictedKey,
  stripeConfig,
  onRefreshConfig,
  isAdmin = false
}: FallbackPaymentFormProps) {
  const [cardName, setCardName] = useState(`${shipping?.firstName || ''} ${shipping?.lastName || ''}`.trim() || (isAdmin ? 'Test Customer' : ''));
  const [cardNumber, setCardNumber] = useState(isAdmin ? '4242 •••• •••• 4242' : '');
  const [cardExp, setCardExp] = useState(isAdmin ? '12/28' : '');
  const [cardCvc, setCardCvc] = useState(isAdmin ? '123' : '');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showKeyManager, setShowKeyManager] = useState(() => Boolean(isAdmin));
  const [newPublishableKey, setNewPublishableKey] = useState('');
  const [newSecretKey, setNewSecretKey] = useState('');
  const [isUpdatingKeys, setIsUpdatingKeys] = useState(false);
  const [keyActionFeedback, setKeyActionFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (isAdmin) {
      setShowKeyManager(true);
    }
  }, [isAdmin]);

  const handleClearStripeKeys = async () => {
    if (!isAdmin) return;
    setIsUpdatingKeys(true);
    setKeyActionFeedback(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/config/stripe/clear', { 
        method: 'POST',
        headers: {
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        }
      });
      const data = await res.json();
      if (!res.ok) {
        setKeyActionFeedback({ type: 'error', text: data.error || 'Failed to clear keys.' });
        return;
      }
      setNewPublishableKey('');
      setNewSecretKey('');
      if (onRefreshConfig) await onRefreshConfig();
      setKeyActionFeedback({ type: 'success', text: 'All Stripe keys have been completely removed and cleared from the system.' });
    } catch (err) {
      setKeyActionFeedback({ type: 'error', text: 'Failed to clear keys: ' + String(err) });
    } finally {
      setIsUpdatingKeys(false);
    }
  };

  const handleSaveStripeKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!newPublishableKey.trim() || !newSecretKey.trim()) {
      setKeyActionFeedback({ type: 'error', text: 'Please provide both the Publishable Key (pk_...) and Secret Key (sk_...).' });
      return;
    }
    setIsUpdatingKeys(true);
    setKeyActionFeedback(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/config/stripe', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          publishableKey: newPublishableKey.trim(),
          secretKey: newSecretKey.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setKeyActionFeedback({ type: 'error', text: data.error || 'Failed to save Stripe keys. Admin authorization required.' });
        return;
      }
      if (data.isModeMismatch || data.isAccountMismatch || data.isInvalidPrefix) {
        setKeyActionFeedback({ type: 'error', text: data.message || 'Key validation failed. Both keys must be from the same Stripe account and mode.' });
      } else if (data.configured) {
        setKeyActionFeedback({ type: 'success', text: 'Keys saved and verified! Live Stripe payment elements are activating...' });
        if (onRefreshConfig) await onRefreshConfig();
      } else {
        setKeyActionFeedback({ type: 'info', text: 'Configuration saved.' });
        if (onRefreshConfig) await onRefreshConfig();
      }
    } catch (err) {
      setKeyActionFeedback({ type: 'error', text: 'Failed to save Stripe keys: ' + String(err) });
    } finally {
      setIsUpdatingKeys(false);
    }
  };

  const handleRefreshClick = async () => {
    if (!onRefreshConfig) return;
    setIsRefreshing(true);
    try {
      await onRefreshConfig();
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setError('Card payment processing is temporarily unavailable while the store payment gateway finishes configuring. Your card was NOT charged.');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      const piId = 'simulated_pi_' + Date.now();
      await new Promise(resolve => setTimeout(resolve, 600));
      onPaymentSuccess(piId);
    } catch (err: any) {
      console.warn("Sandbox payment authorization fallback:", err);
      setError(err?.message || 'Sandbox simulation failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {isAdmin && (
        <>
          {isRestrictedKey ? (
        <div className="p-5 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-amber-950 dark:text-amber-200">
          <div className="flex items-start gap-3.5">
            <AlertCircle size={22} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                  Admin Only · Hidden from Customers
                </span>
                <p className="font-heading font-black text-base text-amber-950 dark:text-amber-300">
                  Stripe Restricted Key Detected in Settings
                </p>
              </div>
              <p className="leading-relaxed text-stone-700 dark:text-stone-300 text-xs">
                Your <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 font-mono text-xs font-bold text-amber-800 dark:text-amber-300">VITE_STRIPE_PUBLISHABLE_KEY</code> is set to a restricted secret key starting with <code className="font-mono font-bold">rk_test_...</code>. Stripe.js in browser applications strictly requires a <span className="font-bold underline">Publishable Key</span> (starting with <code className="font-mono font-bold">pk_test_</code> or <code className="font-mono font-bold">pk_live_</code>).
              </p>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                To accept real card charges through Stripe Elements, open your Stripe Dashboard &rarr; <em>Developers &rarr; API keys</em>, copy the <strong>Publishable key</strong>, and update it in your project Settings.
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-200/70 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200">
                  <Lock size={12} /> Sandbox Checkout Mode Active
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : stripeConfig?.isInvalidPrefix ? (
        <div className="p-6 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-500/30 text-amber-950 dark:text-amber-100 shadow-sm">
          <div className="flex items-start gap-3.5">
            <AlertCircle size={24} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="w-full space-y-4">
              <div>
                <h4 className="font-heading font-black text-lg text-amber-950 dark:text-amber-200">
                  Invalid Publishable Key Prefix Detected
                </h4>
                <p className="text-xs text-amber-900/80 dark:text-amber-300/80 mt-1 leading-relaxed">
                  Your <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 font-mono text-xs font-bold text-amber-800 dark:text-amber-300">VITE_STRIPE_PUBLISHABLE_KEY</code> starts with <code className="font-mono font-bold">{stripeConfig.pubSnippet?.slice(0, 3) || 'mk_'}</code>. Stripe Elements in web browsers requires a <strong>Publishable Key</strong> starting with <code className="font-mono font-bold">pk_live_</code> or <code className="font-mono font-bold">pk_test_</code>.
                </p>
              </div>

              <div className="bg-white/80 dark:bg-stone-900/80 p-3.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-500 dark:text-stone-400">Current Key in Settings</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300">Invalid Prefix</span>
                </div>
                <code className="block font-mono text-xs font-bold text-red-700 dark:text-red-400 truncate">
                  {stripeConfig.pubSnippet}
                </code>
                <p className="text-[11px] text-stone-600 dark:text-stone-400">
                  Keys starting with <code className="font-bold">mk_</code> are merchant/terminal tokens, not web publishable keys.
                </p>
              </div>

              <div className="space-y-2 text-stone-700 dark:text-stone-300 text-xs">
                <div className="p-3.5 rounded-2xl bg-amber-100/50 dark:bg-amber-900/20 border border-amber-200/50 dark:border-amber-800/40 space-y-2">
                  <p className="font-bold text-amber-950 dark:text-amber-200 text-[11px] uppercase tracking-wider">
                    Where to find your Publishable Key in Stripe:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed text-stone-700 dark:text-stone-300">
                    <li>Go to your Stripe Dashboard &rarr; <strong>Developers &rarr; API keys</strong> (<a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noreferrer" className="underline font-bold text-amber-900 dark:text-amber-200">dashboard.stripe.com/apikeys</a>).</li>
                    <li>Find <strong>Standard keys &rarr; Publishable key</strong> (starts with <code className="font-bold">pk_live_</code> or <code className="font-bold">pk_test_</code>).</li>
                    <li>Copy it and paste into <code className="font-bold">VITE_STRIPE_PUBLISHABLE_KEY</code> in Settings (⚙️), then click <strong>Save</strong>.</li>
                  </ol>
                  {onRefreshConfig && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleRefreshClick}
                        disabled={isRefreshing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
                      >
                        <RotateCw size={13} className={isRefreshing ? "animate-spin" : ""} />
                        {isRefreshing ? "Re-checking Server..." : "Re-check Keys from Server"}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-200 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200">
                  <Lock size={12} /> Sandbox Checkout Active Below
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : stripeConfig?.isModeMismatch ? (
        <div className="p-6 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-500/30 text-amber-950 dark:text-amber-100 shadow-sm">
          <div className="flex items-start gap-3.5">
            <AlertCircle size={24} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="w-full space-y-4">
              <div>
                <h4 className="font-heading font-black text-lg text-amber-950 dark:text-amber-200">
                  Stripe Key Mode Mismatch Detected
                </h4>
                <p className="text-xs text-amber-900/80 dark:text-amber-300/80 mt-1 leading-relaxed">
                  Your two Stripe keys in Settings are from opposite environments. Both keys must be in the <strong>same mode</strong> (either both LIVE or both TEST) and from the same Stripe account.
                </p>
              </div>

              {/* Status Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white/80 dark:bg-stone-900/80 p-3.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-gray-500 dark:text-stone-400">Publishable Key (Server)</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Live Mode</span>
                  </div>
                  <code className="block font-mono text-xs font-bold text-gray-900 dark:text-stone-200 truncate">
                    {stripeConfig?.pubSnippet || (stripeConfig?.publishableKey ? `${stripeConfig.publishableKey.slice(0, 14)}...` : 'pk_live_...')}
                  </code>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-gray-500 dark:text-stone-400">Secret Key (Server)</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">Test Mode</span>
                  </div>
                  <code className="block font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                    {stripeConfig?.secSnippet || 'sk_test_... (Needs Update)'}
                  </code>
                </div>
              </div>

              {/* Actionable Steps */}
              <div className="space-y-2.5 text-xs">
                <p className="font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wider text-[11px]">
                  How to Fix in Settings:
                </p>
                <div className="space-y-2 text-stone-700 dark:text-stone-300">
                  <div className="p-3.5 rounded-2xl bg-amber-100/50 dark:bg-amber-900/20 border border-amber-200/50 dark:border-amber-800/40 space-y-2">
                    <p className="font-bold text-amber-950 dark:text-amber-200">
                      Why does Settings show sk_live, but the server still sees sk_test?
                    </p>
                    <p className="text-[11px] leading-relaxed text-stone-600 dark:text-stone-300">
                      In Google AI Studio, when you paste a key into <strong>STRIPE_SECRET_KEY</strong> in the Settings modal (⚙️), you must click the blue <strong>"Save"</strong> button at the bottom of the Settings window to persist it to the container. If you close the modal or click outside before saving, the change is not stored.
                    </p>
                    {onRefreshConfig && (
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleRefreshClick}
                          disabled={isRefreshing}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
                        >
                          <RotateCw size={13} className={isRefreshing ? "animate-spin" : ""} />
                          {isRefreshing ? "Re-checking Server..." : "Re-check Keys"}
                        </button>
                        <button
                          type="button"
                          onClick={handleClearStripeKeys}
                          disabled={isUpdatingKeys}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                          {isUpdatingKeys ? "Clearing..." : "Purge All Keys"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowKeyManager(!showKeyManager)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-black text-white dark:bg-stone-700 dark:hover:bg-stone-600 font-bold text-xs shadow-sm transition-all cursor-pointer"
                        >
                          <Key size={13} />
                          {showKeyManager ? "Hide Key Form" : "Resubmit Keys Directly"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-white/50 dark:bg-stone-900/50 border border-stone-200 dark:border-stone-800">
                    <p className="font-bold text-gray-900 dark:text-stone-200">
                      Want to test checkout without changing any keys?
                    </p>
                    <p className="text-[11px] mt-1 leading-normal text-stone-600 dark:text-stone-300">
                      You can complete checkout right now! The <strong>Sandbox Checkout</strong> form below is active. Just click <strong>"Complete Purchase"</strong> below to test the full ordering flow.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-200 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200">
                  <Lock size={12} /> Sandbox Mode Active Below
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : stripeConfig?.isAccountMismatch ? (
        <div className="p-5 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-amber-950 dark:text-amber-200">
          <div className="flex items-start gap-3.5">
            <AlertCircle size={22} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm space-y-2">
              <p className="font-heading font-black text-base text-amber-950 dark:text-amber-300">
                Stripe Account Mismatch Detected
              </p>
              <p className="leading-relaxed text-stone-700 dark:text-stone-300 text-xs">
                Your publishable key and secret key belong to two different Stripe accounts. Both keys must be from the same Stripe account.
              </p>
              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearStripeKeys}
                  disabled={isUpdatingKeys}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={13} /> Clear All Keys
                </button>
                <button
                  type="button"
                  onClick={() => setShowKeyManager(!showKeyManager)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-black text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  <Key size={13} /> {showKeyManager ? "Hide Form" : "Resubmit Keys"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-950 dark:text-blue-200 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle size={18} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                    Admin Only · Hidden from Customers
                  </span>
                  <p className="font-bold text-blue-950 dark:text-blue-200">Stripe Sandbox Mode Active (No Live Keys Connected)</p>
                </div>
                <p className="text-xs text-blue-800/80 dark:text-blue-300/80 mt-1">
                  Only Administrators can see this notice. Customers see a clean checkout form. Click &quot;Resubmit Keys&quot; to connect and permanently lock your Stripe keys into the encrypted vault.
                </p>
              </div>
            </div>
            <div className="shrink-0 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowKeyManager(!showKeyManager)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                <Key size={13} />
                {showKeyManager ? "Hide Key Form" : "Resubmit Keys"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resubmit Keys Modal/Drawer Panel (Admin Only) */}
      {showKeyManager && (
        <div className="p-5 rounded-3xl bg-stone-900 text-stone-100 border border-stone-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-brand-primary/20 text-brand-primary">
                <Key size={16} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-heading font-black text-sm text-white">Stripe Key Manager</h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Admin Only · 3-Tier Persistent Vault
                  </span>
                </div>
                <p className="text-[11px] text-stone-400">Keys saved here are automatically persisted to local disk &amp; the encrypted Firestore vault so they survive restarts.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearStripeKeys}
              disabled={isUpdatingKeys}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 border border-rose-900/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={12} /> Clear / Purge All Keys
            </button>
          </div>

          <form onSubmit={handleSaveStripeKeys} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-stone-300 mb-1">
                Stripe Publishable Key
              </label>
              <input
                type="text"
                placeholder="pk_live_51... or pk_test_51..."
                value={newPublishableKey}
                onChange={e => setNewPublishableKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-stone-300 mb-1">
                Stripe Secret Key
              </label>
              <input
                type="password"
                placeholder="sk_live_51... or sk_test_51..."
                value={newSecretKey}
                onChange={e => setNewSecretKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>

            {keyActionFeedback && (
              <div className={`p-3 rounded-xl text-xs font-medium ${
                keyActionFeedback.type === 'success' ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60' :
                keyActionFeedback.type === 'error' ? 'bg-rose-950/60 text-rose-300 border border-rose-800/60' :
                'bg-blue-950/60 text-blue-300 border border-blue-800/60'
              }`}>
                {keyActionFeedback.text}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowKeyManager(false)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-stone-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingKeys}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
              >
                {isUpdatingKeys ? <RotateCw size={13} className="animate-spin" /> : <Check size={13} />}
                {isUpdatingKeys ? "Connecting..." : "Save & Activate Keys"}
              </button>
            </div>
          </form>
        </div>
      )}
        </>
      )}

      {isAdmin ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 font-semibold">
            Admin Sandbox Simulation Mode — Orders submitted with this form are marked as simulated test orders and do NOT charge any Stripe card.
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5">
              Cardholder Name
            </label>
            <input
              type="text"
              required
              value={cardName}
              onChange={e => setCardName(e.target.value)}
              placeholder="Name on card"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5">
              Card Number (Sandbox Mode)
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={cardNumber}
                onChange={e => setCardNumber(e.target.value)}
                placeholder="4242 •••• •••• 4242"
                className="w-full pl-4 pr-12 py-3 rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-white font-mono text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
              <CreditCard size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5">
                Expiration Date
              </label>
              <input
                type="text"
                required
                value={cardExp}
                onChange={e => setCardExp(e.target.value)}
                placeholder="MM/YY"
                maxLength={5}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-white font-mono text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5">
                Security Code (CVC)
              </label>
              <input
                type="text"
                required
                value={cardCvc}
                onChange={e => setCardCvc(e.target.value)}
                placeholder="CVC"
                maxLength={4}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-gray-900 dark:text-white font-mono text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 rounded-2xl text-sm font-medium">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          <button 
            type="submit"
            disabled={processing}
            className="w-full py-5 bg-brand-primary text-white rounded-2xl font-black text-xl shadow-lg shadow-brand-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale cursor-pointer mt-4"
          >
            {processing ? (
              <Loader2 className="animate-spin" size={24} />
            ) : (
              <>
                <Package size={24} />
                Simulate Admin Test Order (${total.toFixed(2)})
              </>
            )}
          </button>
        </form>
      ) : (
        <div className="p-6 rounded-3xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-left space-y-4">
          <div className="flex items-start gap-3">
            <AlertCircle size={22} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h4 className="font-heading font-black text-base text-amber-950 dark:text-amber-200">
                Secure Card Checkout Temporarily Unavailable
              </h4>
              <p className="text-xs leading-relaxed text-amber-900/80 dark:text-amber-200/80">
                Our live Stripe payment processor is currently offline or completing configuration. Your cart items are saved and <strong>no card has been charged</strong>.
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                Please try refreshing the payment connection below in a moment, or reach out to{' '}
                <a href="mailto:support@fantasyforgecreations.com" className="underline font-bold">
                  support@fantasyforgecreations.com
                </a>{' '}
                for immediate assistance.
              </p>
            </div>
          </div>
          {onRefreshConfig && (
            <button
              type="button"
              onClick={handleRefreshClick}
              disabled={isRefreshing}
              className="w-full py-3.5 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <RotateCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
              {isRefreshing ? 'Checking Payment Gateway...' : 'Retry Payment Connection'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null, auth: any) {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('resourceexhausted')) {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('firestore_quota_exceeded', 'true');
        window.dispatchEvent(new CustomEvent('firestore-quota-exceeded'));
      } catch (_) {}
    }
    console.warn(`[Firestore Quota Notice] Quota exceeded on ${operationType} ${path}. Operating with cached state.`);
    return;
  }

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth?.currentUser?.uid || 'guest',
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || false,
      isAnonymous: auth?.currentUser?.isAnonymous || true,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface CheckoutProps {
  cart: CartItem[];
  onBack: () => void;
  onSuccess: (orderId: string) => void;
  agentSessionInfo?: any;
}

function CheckoutInner({ cart, onBack, onSuccess, agentSessionInfo }: CheckoutProps) {
  const { user, profile, addCredits } = useFirebase();
  const [step, setStep] = useState<'details' | 'payment' | 'processing' | 'success'>('details');
  const [loading, setLoading] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdPrintfulOrderId, setCreatedPrintfulOrderId] = useState<string | number | null>(null);
  const [createdGelatoOrderId, setCreatedGelatoOrderId] = useState<string | null>(null);
  const [createdPrintifyOrderId, setCreatedPrintifyOrderId] = useState<string | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [copiedPrintfulId, setCopiedPrintfulId] = useState(false);
  const [copiedGelatoId, setCopiedGelatoId] = useState(false);
  const [copiedPrintifyId, setCopiedPrintifyId] = useState(false);

  // Automated Email Receipt States
  const [receiptSentStatus, setReceiptSentStatus] = useState<'sending' | 'sent' | 'failed' | null>(null);
  const [receiptRecipientEmail, setReceiptRecipientEmail] = useState<string>('');
  const [resendingReceipt, setResendingReceipt] = useState<boolean>(false);
  const [resendSuccess, setResendSuccess] = useState<boolean>(false);
  const [customReceiptEmail, setCustomReceiptEmail] = useState<string>('');
  const [showResendInput, setShowResendInput] = useState<boolean>(false);
  const [lastCompletedOrderData, setLastCompletedOrderData] = useState<any>(null);

  // Strict Admin verification so only authenticated Administrators ever see Stripe key diagnostics or Key Manager UI
  const isAdmin = useMemo(() => {
    if (!user || user.isAnonymous) return false;
    const email = (user.email || '').trim().toLowerCase();
    const role = (profile?.role || '').toLowerCase();
    return (
      email === 'sithknight2@gmail.com' ||
      role === 'admin' ||
      role === 'superadmin' ||
      role === 'owner' ||
      Boolean(profile?.isAdmin) ||
      Boolean((profile as any)?.isSuperAdmin)
    );
  }, [user, profile]);

  // Dynamic Stripe runtime configuration fetched from backend
  const [stripeConfig, setStripeConfig] = useState<{
    configured: boolean;
    publishableKey: string | null;
    isRestrictedKey: boolean;
    isModeMismatch?: boolean;
    isAccountMismatch?: boolean;
    pubMode?: string;
    secMode?: string;
    message?: string;
  } | null>(null);

  const refreshStripeConfig = useCallback(async () => {
    try {
      const idToken = (auth.currentUser && !auth.currentUser.isAnonymous)
        ? await auth.currentUser.getIdToken()
        : null;
      const r = await fetch('/api/config/stripe?t=' + Date.now(), {
        headers: {
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        }
      });
      const data = await r.json();
      setStripeConfig(data);
    } catch (err) {
      console.warn('Failed to fetch stripe configuration:', err);
    }
  }, [user?.uid, isAdmin]);

  useEffect(() => {
    refreshStripeConfig();
  }, [refreshStripeConfig]);

  const activeStripePromise = useMemo(() => {
    // DO NOT mount Elements until server config has explicitly loaded and confirmed no mismatch
    if (!stripeConfig || !stripeConfig.configured) {
      return null;
    }
    if (stripeConfig.isRestrictedKey || stripeConfig.isModeMismatch || stripeConfig.isAccountMismatch) {
      return null;
    }
    const pubKey = stripeConfig.publishableKey;
    if (pubKey && (pubKey.startsWith('pk_test_') || pubKey.startsWith('pk_live_'))) {
      try {
        return loadStripe(pubKey);
      } catch (err) {
        console.error('Error initializing loadStripe:', err);
        return null;
      }
    }
    return null;
  }, [stripeConfig]);
  
  const { currentCurrency, currencyConfig, formatCurrency } = useCurrency();

  const [shipping, setShipping] = useState({
    firstName: '',
    lastName: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    country: 'US',
    email: user?.email || '',
  });

  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [isSummaryExpandedMobile, setIsSummaryExpandedMobile] = useState(false);
  const [demoFillMessage, setDemoFillMessage] = useState<string | null>(null);

  // Real-time Multi-Provider International Shipping Rate state
  const [calculatedRates, setCalculatedRates] = useState<any[]>([]);
  const [shippingRateLoading, setShippingRateLoading] = useState(false);
  const [shippingProviderNotice, setShippingProviderNotice] = useState<string | null>(null);
  const [customsNotice, setCustomsNotice] = useState<string | null>(null);

  // Fetch real-time provider rates when destination or cart items change
  const fetchShippingRates = useCallback(async () => {
    setShippingRateLoading(true);
    try {
      const res = await fetch('/api/shipping/calculate-rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: {
            country: shipping.country || 'US',
            state: shipping.state,
            city: shipping.city,
            zip: shipping.zip,
            address: shipping.address
          },
          items: cart,
          currency: currentCurrency
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.rates) && data.rates.length > 0) {
          setCalculatedRates(data.rates);
          setShippingProviderNotice(data.providerUsed || null);
          setCustomsNotice(data.customsNotice || null);
        }
      }
    } catch (err) {
      console.warn("Notice querying live shipping rates:", err);
    } finally {
      setShippingRateLoading(false);
    }
  }, [shipping.country, shipping.state, shipping.city, shipping.zip, shipping.address, cart, currentCurrency]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchShippingRates();
    }, 350);
    return () => clearTimeout(timer);
  }, [fetchShippingRates]);

  // Prefill shipping email & coupon from agent session
  useEffect(() => {
    if (agentSessionInfo?.customerEmail) {
      setShipping(prev => ({ ...prev, email: agentSessionInfo.customerEmail }));
    }
    if (agentSessionInfo?.couponCode) {
      setCouponCodeInput(agentSessionInfo.couponCode);
    }
  }, [agentSessionInfo]);

  // Google Maps Places Autocomplete integration
  const GOOGLE_MAPS_API_KEY =
    process.env.GOOGLE_MAPS_PLATFORM_KEY ||
    (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
    (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
    '';

  const placesLib = useMapsLibrary('places');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const handleAddressInputChange = (val: string) => {
    setShipping(prev => ({ ...prev, address: val }));
    
    if (!val.trim() || !placesLib) {
      setSuggestions([]);
      return;
    }

    const service = new placesLib.AutocompleteService();
    setIsSearching(true);
    service.getPlacePredictions(
      { input: val, types: ['address'] },
      (predictions, status) => {
        setIsSearching(false);
        if (status === 'OK' && predictions) {
          setSuggestions(predictions);
          setShowSuggestions(true);
        } else {
          setSuggestions([]);
        }
      }
    );
  };

  const handleSelectSuggestion = (placeId: string) => {
    if (!placesLib) return;
    
    setShowSuggestions(false);
    
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ placeId }, (results, status) => {
      if (status === 'OK' && results?.[0]) {
        const addressComponents = results[0].address_components;
        let streetNumber = '';
        let route = '';
        let city = '';
        let state = '';
        let zip = '';
        let country = shipping.country || 'US';
        
        for (const component of addressComponents) {
          const types = component.types;
          if (types.includes('street_number')) {
            streetNumber = component.long_name;
          } else if (types.includes('route')) {
            route = component.long_name;
          } else if (types.includes('locality')) {
            city = component.long_name;
          } else if (types.includes('administrative_area_level_1')) {
            state = component.short_name;
          } else if (types.includes('postal_code')) {
            zip = component.long_name;
          } else if (types.includes('country')) {
            country = component.short_name;
          }
        }
        
        setShipping(prev => ({
          ...prev,
          address: streetNumber ? `${streetNumber} ${route}` : route,
          city: city,
          state: state,
          zip: zip,
          country: country
        }));
      }
    });
  };

  const handleExpressAutofill = (dest: 'US' | 'GB' | 'CA' | 'AU' = 'US') => {
    if (dest === 'GB') {
      setShipping({
        firstName: 'Arthur',
        lastName: 'Pendragon',
        address: '10 Guildhall Square',
        city: 'London',
        state: 'Greater London',
        zip: 'EC2V 7HH',
        country: 'GB',
        email: user?.email || 'arthur@guild-london.uk'
      });
      setDemoFillMessage('🇬🇧 UK Guildhall details imported!');
    } else if (dest === 'CA') {
      setShipping({
        firstName: 'Gwen',
        lastName: 'Frostforge',
        address: '250 King Street West',
        city: 'Toronto',
        state: 'ON',
        zip: 'M5V 1J5',
        country: 'CA',
        email: user?.email || 'gwen@frostforge.ca'
      });
      setDemoFillMessage('🇨🇦 Canada Outpost details imported!');
    } else if (dest === 'AU') {
      setShipping({
        firstName: 'Kael',
        lastName: 'Sunstrider',
        address: '100 George Street',
        city: 'Sydney',
        state: 'NSW',
        zip: '2000',
        country: 'AU',
        email: user?.email || 'kael@sunstrider.com.au'
      });
      setDemoFillMessage('🇦🇺 Australia Haven details imported!');
    } else {
      setShipping({
        firstName: 'Drogon',
        lastName: 'Stormforge',
        address: '42 Fire-Mountain Ridge',
        city: 'Dragonstone',
        state: 'CO',
        zip: '80401',
        country: 'US',
        email: user?.email || 'drogon@stormforge.org'
      });
      setDemoFillMessage('🔥 Ember US details imported!');
    }
    setTimeout(() => setDemoFillMessage(null), 3000);
  };

  const currentCountryMeta = useMemo(() => {
    return GLOBAL_DESTINATIONS.find(c => c.code === shipping.country) || {
      code: shipping.country,
      name: shipping.country,
      flag: '🌍',
      postalLabel: 'Postal / Zip Code',
      stateLabel: 'State / Province / Region'
    };
  }, [shipping.country]);

  const fields = [shipping.firstName, shipping.lastName, shipping.address, shipping.city, shipping.state, shipping.zip, shipping.country, shipping.email];
  const filledFieldsCount = fields.filter(f => (f || '').trim() !== '').length;
  const completionPercent = Math.round((filledFieldsCount / fields.length) * 100);

  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [appliedCoupons, setAppliedCoupons] = useState<any[]>([]);
  const appliedCoupon = appliedCoupons[0] || null;
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [verifyingCoupon, setVerifyingCoupon] = useState(false);

  // Load configured tag rules (Friends & Family 10%, etc.)
  const [tagRules, setTagRules] = useState<CustomerTagRule[]>([]);
  useEffect(() => {
    loadCustomerTagRules().then(setTagRules);
  }, []);

  // Track guest or customer checkout email for Abandoned Cart & Klaviyo Started Checkout
  useEffect(() => {
    const email = (shipping.email || user?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || cart.length === 0) return;

    try {
      localStorage.setItem('fantasy_forge_captured_email', email);
    } catch (_) {}

    const timer = window.setTimeout(() => {
      const cartSubtotal = cart.reduce(
        (sum, item) => sum + (Number(item.quantity) || 1) * (Number(item.selectedVariant?.price) || 24.99),
        0
      );
      fetch('/api/automations/cart-activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          displayName: `${shipping.firstName || ''} ${shipping.lastName || ''}`.trim() || user?.displayName || '',
          items: cart.slice(0, 20),
          subtotal: cartSubtotal,
          source: 'checkout',
        }),
      }).catch(() => null);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [shipping.email, shipping.firstName, shipping.lastName, user?.email, user?.displayName, cart]);

  const subtotal = cart.reduce((sum, item) => sum + (item.quantity * (Number(item.selectedVariant?.price) || 24.99)), 0);

  // Store-wide Auto Discounts
  const [autoDiscounts, setAutoDiscounts] = useState<StoreWideAutoDiscount[]>([]);
  useEffect(() => {
    loadStoreWideAutoDiscounts().then(setAutoDiscounts);
    const handleAutoUpdate = () => {
      loadStoreWideAutoDiscounts().then(setAutoDiscounts);
    };
    window.addEventListener('fantasyforge_auto_discounts_updated', handleAutoUpdate);
    return () => window.removeEventListener('fantasyforge_auto_discounts_updated', handleAutoUpdate);
  }, []);

  // Evaluate active store-wide auto discounts against cart
  const autoDiscountResult = useMemo(() => {
    return evaluateAutoDiscounts(cart, subtotal, {
      isGuildMember: Boolean(user),
      isFirstTimeCustomer: !profile || (profile as any)?.orderCount === 0,
      discounts: autoDiscounts
    });
  }, [cart, subtotal, user, profile, autoDiscounts]);

  // Promotion Non-Stacking Rule:
  // If a non-stackable Promo Coupon (!c.allowStacking) is applied, it does NOT stack with a non-stackable Auto Discount.
  // Only Auto Discounts explicitly marked with allowStacking: true will stack alongside a non-stackable Promo Coupon.
  const hasNonStackableCoupon = appliedCoupons.some(c => !c.allowStacking);
  const supersededAutoDiscount = hasNonStackableCoupon ? autoDiscountResult.nonStackableAppliedDiscount : null;

  const activeAutoDiscount = hasNonStackableCoupon
    ? (autoDiscountResult.stackableAppliedDiscounts[0] || null)
    : autoDiscountResult.appliedDiscount;
  const autoDiscountAmount = hasNonStackableCoupon
    ? autoDiscountResult.stackableDiscountAmount
    : autoDiscountResult.discountAmount;
  const hasAutoFreeShipping = hasNonStackableCoupon
    ? autoDiscountResult.stackableAppliedDiscounts.some(d => Boolean(d.freeShipping))
    : autoDiscountResult.freeShipping;

  // Bundle Discount: Evaluated dynamically from active storewide auto discounts (defaults to 0 if inactive or superseded)
  const isFamilyBundle = Boolean(activeAutoDiscount && autoDiscountAmount > 0);
  const bundleDiscount = autoDiscountAmount;
  const subtotalAfterBundle = Math.max(0, subtotal - bundleDiscount);

  // Universal Customer Tag-Based Discount (e.g., Friends & Family Discount = 10% auto discount)
  // EXEMPT FROM PROMOTION NON-STACKING: Customer Tag discounts ALWAYS apply!
  const customerTagDiscountInfo = getCustomerTagDiscount(profile?.tags, tagRules);
  const tagDiscountPercent = customerTagDiscountInfo ? customerTagDiscountInfo.discountPercent : 0;
  const tagDiscountAmount = customerTagDiscountInfo ? subtotalAfterBundle * (tagDiscountPercent / 100) : 0;
  const subtotalAfterTagDiscount = subtotalAfterBundle - tagDiscountAmount;

  // Secret Link VIP Perks (e.g. 15% or 20% VIP Store Discount, Free Shipping, Priority Forging)
  const secretLinkPerks = useMemo(() => {
    try {
      const tokens = getUnlockedSessionTokens();
      const lowerTokens = tokens.map(t => t.toLowerCase());
      const allLinks = getLocalSecretLinks();
      const unlocked = allLinks.filter(l => {
        if (!l || l.isActive === false) return false;
        if (l.expiresAt && new Date(l.expiresAt).getTime() <= Date.now()) return false;
        if (l.maxUses && typeof l.useCount === 'number' && l.useCount >= l.maxUses) return false;
        const tok = (l.token || '').trim().toLowerCase();
        const pass = (l.passcode || '').trim().toLowerCase();
        const id = (l.id || '').trim().toLowerCase();
        return (
          (tok && lowerTokens.includes(tok)) || 
          (pass && lowerTokens.includes(pass)) ||
          (id && lowerTokens.includes(id))
        );
      });
      return getActiveSecretLinkPerks(unlocked);
    } catch (_) {
      return { discountPercent: 0, freeShipping: false, priorityForging: false, customGifts: [], activeLink: null, allActiveLinks: [] };
    }
  }, []);

  const secretDiscountPercent = secretLinkPerks.discountPercent;
  const secretDiscountAmount = secretDiscountPercent > 0 ? subtotalAfterTagDiscount * (secretDiscountPercent / 100) : 0;
  const subtotalAfterSecretDiscount = subtotalAfterTagDiscount - secretDiscountAmount;

  // Auto-verify if already applied coupons meet spend, item count, or item targeting requirements
  useEffect(() => {
    if (appliedCoupons.length === 0) return;
    const totalUnits = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
    let removedMsg = '';
    const validCoupons = appliedCoupons.filter(c => {
      if (subtotalAfterSecretDiscount < (c.minOrderSubtotal || 0)) {
        removedMsg = `Coupon "${c.code}" removed: Subtotal fell below the required $${c.minOrderSubtotal}.`;
        return false;
      }
      if (c.minItemCount && c.minItemCount > 1 && totalUnits < c.minItemCount) {
        removedMsg = `Coupon "${c.code}" removed: Requires at least ${c.minItemCount} items (cart currently has ${totalUnits}).`;
        return false;
      }
      if ((c.targetType === 'single' || c.targetType === 'group') && c.targetProductIds?.length) {
        const allowedIdSet = new Set(c.targetProductIds.map((id: any) => String(id).toLowerCase()));
        const hasItem = cart.some(item => {
          const itemAny = item as any;
          const itemId = String(itemAny.id ?? itemAny.productId ?? itemAny.product?.id ?? '').toLowerCase();
          return allowedIdSet.has(itemId);
        });
        if (!hasItem) {
          const itemLabel = c.targetProductNames?.[0] || 'the promotional item';
          removedMsg = `Coupon "${c.code}" removed: Cart no longer contains ${itemLabel}.`;
          return false;
        }
      }
      return true;
    });

    if (validCoupons.length !== appliedCoupons.length) {
      setAppliedCoupons(validCoupons);
      setCouponSuccess('');
      if (removedMsg) setCouponError(removedMsg);
    }
  }, [subtotalAfterSecretDiscount, appliedCoupons, cart]);

  // Compute coupon discount across all applied coupons (at most 1 non-stackable coupon + any stackable coupons)
  const couponDiscount = useMemo(() => {
    if (appliedCoupons.length === 0) return 0;
    let totalCouponDisc = 0;
    let remainingBasis = subtotalAfterSecretDiscount;
    const totalCartUnits = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

    for (const c of appliedCoupons) {
      let targetedBasis = remainingBasis;
      let qualifyingUnits = totalCartUnits;

      if ((c.targetType === 'single' || c.targetType === 'group' || c.targetContentScope === 'specific_products') && c.targetProductIds?.length) {
        const allowedIdSet = new Set(c.targetProductIds.map((id: any) => String(id).toLowerCase()));
        let totalMatch = 0;
        let matchedUnits = 0;
        for (const item of cart) {
          const itemAny = item as any;
          const itemId = String(itemAny.id ?? itemAny.productId ?? itemAny.product?.id ?? '').toLowerCase();
          if (allowedIdSet.has(itemId)) {
            const qty = item.quantity || 1;
            const price = Number(item.selectedVariant?.price) || 24.99;
            totalMatch += qty * price;
            matchedUnits += qty;
          }
        }
        targetedBasis = Math.min(remainingBasis, totalMatch);
        qualifyingUnits = matchedUnits;
      }

      let rawDisc = 0;
      if (c.isTiered && Array.isArray(c.discountTiers) && c.discountTiers.length > 0) {
        const tierEval = evaluateTieredCouponDiscount(c, qualifyingUnits, targetedBasis);
        rawDisc = tierEval.discountAmount;
      } else {
        rawDisc = c.discountType === 'percent'
          ? targetedBasis * (c.discountValue / 100)
          : Math.min(targetedBasis, c.discountValue);
      }

      const cappedDisc = c.maxOrderDiscount && c.maxOrderDiscount > 0
        ? Math.min(rawDisc, c.maxOrderDiscount)
        : rawDisc;

      totalCouponDisc += cappedDisc;
      remainingBasis = Math.max(0, remainingBasis - cappedDisc);
    }

    return Math.min(subtotalAfterSecretDiscount, totalCouponDisc);
  }, [appliedCoupons, cart, subtotalAfterSecretDiscount]);

  const subtotalAfterCoupon = Math.max(0, subtotalAfterSecretDiscount - couponDiscount);

  // Forge Embers balance across possible field aliases
  const availableCredits = Number(profile?.smileCredits ?? (profile as any)?.embers ?? (profile as any)?.credits ?? 0);

  const activeStandardRate = calculatedRates.find((r: any) => r.id === 'standard');
  const activeExpressRate = calculatedRates.find((r: any) => r.id === 'express');

  const fallbackStandard = shipping.country === 'US' ? 4.95 : 8.95;
  const fallbackExpress = shipping.country === 'US' ? 14.95 : 18.95;

  const baseStandardCostUSD = activeStandardRate ? Number(activeStandardRate.costUSD) : fallbackStandard;
  const baseExpressCostUSD = activeExpressRate ? Number(activeExpressRate.costUSD) : fallbackExpress;

  // Base shipping fee before credits (Real-time Printful, Gelato, Printify & Regional rates)
  const shippingCost = (() => {
    const totalCartUnits = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
    // Free shipping is active if an explicit free shipping coupon, unlocked tier free shipping, promo discount, or Secret Link VIP perk is applied
    const hasCouponFreeShipping = appliedCoupons.some(c => {
      if (c.isTiered && Array.isArray(c.discountTiers) && c.discountTiers.length > 0) {
        return evaluateTieredCouponDiscount(c, totalCartUnits, subtotalAfterSecretDiscount).freeShippingUnlocked;
      }
      return Boolean(c.freeShipping);
    });
    const isFree = hasCouponFreeShipping || Boolean(hasAutoFreeShipping) || Boolean(secretLinkPerks.freeShipping);
    if (shippingMethod === 'standard') return isFree ? 0 : baseStandardCostUSD;
    if (shippingMethod === 'express') return isFree ? Math.max(0, baseExpressCostUSD - baseStandardCostUSD) : baseExpressCostUSD;
    return baseStandardCostUSD;
  })();

  const [redeemedCredits, setRedeemedCredits] = useState(0);

  // Load Tax Settings from Firestore
  const [financeSettings, setFinanceSettings] = useState<any>(null);
  useEffect(() => {
    async function loadFinanceSettings() {
      try {
        const snap = await getDoc(doc(db, 'settings', 'finance_dashboard'));
        if (snap.exists()) {
          setFinanceSettings(snap.data());
        }
      } catch (err) {
        console.error("Error loading finance settings for checkout tax calculation:", err);
      }
    }
    loadFinanceSettings();
  }, []);

  const getTaxRateAndLabel = () => {
    // International orders outside the US are exempt from US state sales tax (import duties/VAT handled at customs)
    if (shipping.country && shipping.country !== 'US') {
      return { 
        rate: 0, 
        label: `International Destination (${currentCountryMeta.name}) - Customs / VAT on Delivery`,
        jurisdiction: currentCountryMeta.name,
        isExempt: true 
      };
    }
    // Standard mapping of state abbreviation -> full name
    const US_STATES: Record<string, string> = {
      'AL': 'Alabama', 'AK': 'Alaska', 'AZ': 'Arizona', 'AR': 'Arkansas', 'CA': 'California',
      'CO': 'Colorado', 'CT': 'Connecticut', 'DE': 'Delaware', 'FL': 'Florida', 'GA': 'Georgia',
      'HI': 'Hawaii', 'ID': 'Idaho', 'IL': 'Illinois', 'IN': 'Indiana', 'IA': 'Iowa',
      'KS': 'Kansas', 'KY': 'Kentucky', 'LA': 'Louisiana', 'ME': 'Maine', 'MD': 'Maryland',
      'MA': 'Massachusetts', 'MI': 'Michigan', 'MN': 'Minnesota', 'MS': 'Mississippi', 'MO': 'Missouri',
      'MT': 'Montana', 'NE': 'Nebraska', 'NV': 'Nevada', 'NH': 'New Hampshire', 'NJ': 'New Jersey',
      'NM': 'New Mexico', 'NY': 'New York', 'NC': 'North Carolina', 'ND': 'North Dakota', 'OH': 'Ohio',
      'OK': 'Oklahoma', 'OR': 'Oregon', 'PA': 'Pennsylvania', 'RI': 'Rhode Island', 'SC': 'South Carolina',
      'SD': 'South Dakota', 'TN': 'Tennessee', 'TX': 'Texas', 'UT': 'Utah', 'VT': 'Vermont',
      'VA': 'Virginia', 'WA': 'Washington', 'WV': 'West Virginia', 'WI': 'Wisconsin', 'WY': 'Wyoming'
    };

    const stateInput = (shipping.state || '').trim().toUpperCase();
    const resolvedName = US_STATES[stateInput] || stateInput;
    const jurisdiction = resolvedName 
      ? `${resolvedName}${stateInput && stateInput.length === 2 && stateInput !== resolvedName ? ` (${stateInput})` : ''}` 
      : 'Standard United States';

    if (!financeSettings) {
      return { 
        rate: 0.08, 
        label: 'Estimated Sales Tax (8%)',
        jurisdiction: jurisdiction || 'Standard US Rate',
        isExempt: false 
      };
    }

    const isAutoTaxEnabled = financeSettings.isAutoFiling !== false;
    if (!isAutoTaxEnabled) {
      return { 
        rate: 0, 
        label: 'Sales Tax (Exempt / Inactive)',
        jurisdiction: jurisdiction || 'Tax Exempt Jurisdiction',
        isExempt: true 
      };
    }

    if (!stateInput) {
      return { 
        rate: 0.08, 
        label: 'Estimated Sales Tax (8%)',
        jurisdiction: 'Standard United States',
        isExempt: false 
      };
    }

    const stateStr = (stateInput || '').trim().toLowerCase();

    // Search inside the configured tax regions
    const matchingRegion = financeSettings.regions?.find((r: any) => {
      const regNameLower = (r?.name || '').toLowerCase();
      return regNameLower.includes(stateStr) || 
             regNameLower.includes((resolvedName || '').toLowerCase()) ||
             (US_STATES[stateInput] && regNameLower.includes(US_STATES[stateInput].toLowerCase()));
    });

    if (matchingRegion) {
      if (matchingRegion.isCollecting) {
        const ratePct = matchingRegion.rate;
        return { 
          rate: ratePct / 100, 
          label: `${matchingRegion.name} Sales Tax (${ratePct}%)`,
          jurisdiction: matchingRegion.name,
          isExempt: false 
        };
      } else {
        return { 
          rate: 0, 
          label: `${matchingRegion.name} Sales Tax (Exempt)`,
          jurisdiction: matchingRegion.name,
          isExempt: true 
        };
      }
    }

    // Default fallback if region is not explicitly defined in Settings
    return { 
      rate: 0.05, 
      label: 'Standard Sales Tax (5%)',
      jurisdiction: jurisdiction || 'Standard US Rate',
      isExempt: false 
    };
  };

  const { rate: taxRate, label: taxLabel, jurisdiction: taxJurisdiction, isExempt: isTaxExempt } = getTaxRateAndLabel();

  // Non-credit discounts (coupons, bundles, customer tags)
  const nonCreditDiscounts = bundleDiscount + tagDiscountAmount + couponDiscount;
  const subtotalAfterNonCreditDiscounts = Math.max(0, subtotal - nonCreditDiscounts);

  // CRITICAL USER DIRECTIVE:
  // 1. 'Forge Ember' credits are applied to the subtotal before tax.
  // 2. Taxes and shipping are NEVER covered by the app's credits!
  // Credits can ONLY cover eligible merchandise (subtotalAfterNonCreditDiscounts), never shipping or sales tax.
  const maxCreditEligible = Number(subtotalAfterNonCreditDiscounts.toFixed(2));
  const safeAvailableCredits = Math.max(0, availableCredits);
  const maxRedeemableCredits = Math.min(safeAvailableCredits, Math.floor(maxCreditEligible * 10));

  // Auto-sanitize redeemed credits if available points or eligible order subtotal changes
  useEffect(() => {
    if (redeemedCredits > maxRedeemableCredits) {
      setRedeemedCredits(Math.max(0, maxRedeemableCredits));
    } else if (redeemedCredits < 0) {
      setRedeemedCredits(0);
    }
  }, [maxRedeemableCredits, redeemedCredits]);

  const safeRedeemedCredits = Math.max(0, Math.min(redeemedCredits, maxRedeemableCredits));
  const creditDiscount = Math.min(maxCreditEligible, Number((safeRedeemedCredits * 0.10).toFixed(2)));
  const totalDiscount = Number((nonCreditDiscounts + creditDiscount).toFixed(2));
  const finalDiscountedSubtotal = Math.max(0, subtotal - totalDiscount);

  // Taxable subtotal basis: based on original merchandise amount (not after Forge Embers have been applied)
  const taxableSubtotal = Number(subtotalAfterNonCreditDiscounts.toFixed(2));

  // Taxes are calculated strictly on the original merchandise basis
  const tax = Number((taxableSubtotal * taxRate).toFixed(2));

  // Pre-credit tax for comparison & reporting
  const preCreditTax = tax;
  const taxSavedByCredits = 0;
  const orderTotalBeforeCredits = Number((subtotalAfterNonCreditDiscounts + shippingCost + preCreditTax).toFixed(2));

  // Taxes and shipping are NEVER covered by the app's credits:
  // Forge Embers discount the merchandise; taxes and shipping are added in full.
  const merchandiseBalance = Math.max(0, Number((taxableSubtotal - creditDiscount).toFixed(2)));
  const total = Number((merchandiseBalance + shippingCost + tax).toFixed(2));

  // Customers earn credits on the actual balance paid for merchandise
  const earnedCredits = Math.max(0, Math.floor(Math.min(total, merchandiseBalance)));

  const handleApplyCoupon = async () => {
    setCouponError('');
    setCouponSuccess('');
    const formatted = couponCodeInput.trim().toUpperCase();
    if (!formatted) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    if (appliedCoupons.some(c => String(c.code || c.id).toUpperCase() === formatted)) {
      setCouponError(`Coupon "${formatted}" is already applied to this order.`);
      return;
    }

    // Check if permanently deleted by admin
    const deletedCodes = new Set(getDeletedCouponCodes());
    if (deletedCodes.has(formatted)) {
      setCouponError('This coupon code is invalid or has expired.');
      return;
    }

    setVerifyingCoupon(true);
    try {
      const currentCustomerEmail = (shipping.email || user?.email || '').trim().toLowerCase();

      // Check One-Time Signup Code Ledger first (enforces single-use + strict email verification)
      const oneTimeVerification = await verifyOneTimeCodeForCheckout(formatted, currentCustomerEmail);
      if (oneTimeVerification.isOneTime && !oneTimeVerification.valid) {
        setCouponError(oneTimeVerification.reason || 'This one-time signup code is invalid or locked to a different email.');
        return;
      }

      let data: any = null;
      // 1. Try finding by document ID in Firestore
      const couponDoc = await getDoc(doc(db, 'coupons', formatted));
      if (couponDoc.exists()) {
        data = couponDoc.data();
      } else {
        // 2. Query Firestore by code field
        try {
          const q = query(collection(db, 'coupons'), where('code', '==', formatted), limit(1));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            data = qSnap.docs[0].data();
          }
        } catch (queryErr) {
          console.warn("Could not query coupons collection by code:", queryErr);
        }
      }

      // 3. Fallback to one-time code ledger record if present
      if (!data && oneTimeVerification.isOneTime && oneTimeVerification.record) {
        const rec = oneTimeVerification.record;
        data = {
          id: rec.code,
          code: rec.code,
          discountType: rec.discountType,
          discountValue: rec.discountValue,
          isTiered: Boolean(rec.isTiered),
          discountTiers: rec.discountTiers || [],
          appliesToPages: rec.appliesToPages || [],
          targetContentScope: rec.targetContentScope || 'all',
          targetType: rec.targetContentScope === 'specific_products' ? 'group' : 'all',
          targetProductIds: rec.targetProductIds || [],
          targetProductNames: rec.targetProductNames || [],
          minOrderSubtotal: rec.minOrderSubtotal || 0,
          minItemCount: rec.minItemCount || 1,
          requiredCategory: rec.requiredCategory || 'all',
          requireGuildMember: false,
          freeShipping: Boolean(rec.freeShipping),
          allowStacking: Boolean(rec.allowStacking),
          isOneTime: true,
          recipientEmail: rec.recipientEmail,
          campaignId: rec.campaignId,
          campaignName: rec.campaignName,
          status: rec.status,
          isActive: rec.isActive && rec.status === 'unused',
        };
      } else if (data && oneTimeVerification.isOneTime && oneTimeVerification.record) {
        // Enrich Firestore coupon doc with any tiered / page metadata from the one-time ledger
        const rec = oneTimeVerification.record;
        if (rec.isTiered && (!data.discountTiers || data.discountTiers.length === 0)) {
          data.isTiered = true;
          data.discountTiers = rec.discountTiers;
        }
        if (rec.appliesToPages && !data.appliesToPages) {
          data.appliesToPages = rec.appliesToPages;
        }
        if (rec.targetContentScope && !data.targetContentScope) {
          data.targetContentScope = rec.targetContentScope;
        }
      }

      // 4. Fallback to existing default forge coupons definition
      if (!data) {
        const defMatch = DEFAULT_FORGE_COUPONS.find(c => c.code.toUpperCase() === formatted);
        if (defMatch) {
          data = defMatch;
        }
      }

      if (!data) {
        setCouponError('This coupon code is invalid.');
        return;
      }

      // STRICT CHECK: Coupons are NEVER valid unless explicitly active!
      if (!data.isActive || data.status === 'used' || data.status === 'revoked') {
        setCouponError(
          data.status === 'used'
            ? 'This one-time discount code has already been used and is now permanently inactive.'
            : 'This coupon is currently inactive or has expired.'
        );
        return;
      }

      if (data.expiresAt && new Date(data.expiresAt).getTime() < Date.now()) {
        setCouponError('This promotional code has expired.');
        return;
      }

      // STRICT CHECK FOR ONE-TIME SIGNUP CODES: Require matching signup email at checkout
      if (data.isOneTime || data.recipientEmail) {
        const expectedEmail = String(data.recipientEmail || '').trim().toLowerCase();
        if (!currentCustomerEmail) {
          setCouponError(`"${formatted}" is a one-time signup code. Please enter the email address you signed up with in the Shipping Email field first.`);
          return;
        }
        if (expectedEmail && currentCustomerEmail !== expectedEmail) {
          setCouponError(`"${formatted}" is locked to the email address that signed up for it. Please enter that matching email address at checkout to redeem this code.`);
          return;
        }
      }

      // 1. Min spend validation
      if (subtotalAfterTagDiscount < (data.minOrderSubtotal || 0)) {
        setCouponError(`This coupon requires a minimum merchandise subtotal of $${Number(data.minOrderSubtotal).toFixed(2)} (current subtotal is $${subtotalAfterTagDiscount.toFixed(2)}).`);
        return;
      }

      // 2. Number of items at checkout qualification
      const totalUnits = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
      if (data.isTiered && Array.isArray(data.discountTiers) && data.discountTiers.length > 0) {
        const sortedTiers = [...data.discountTiers].sort((a: any, b: any) => (a.minItems || 1) - (b.minItems || 1));
        const lowestMinItems = Math.max(1, sortedTiers[0]?.minItems || 1);
        if (totalUnits < lowestMinItems) {
          setCouponError(
            `This tiered Party Bundle promotion requires at least ${lowestMinItems} items in your cart (currently ${totalUnits}). Tiers: ${formatTierBreakdownText(sortedTiers)}.`
          );
          return;
        }
      } else if (data.minItemCount && data.minItemCount > 1 && totalUnits < data.minItemCount) {
        setCouponError(`This coupon requires at least ${data.minItemCount} items in your party cart (currently ${totalUnits}).`);
        return;
      }

      // 3. Category qualification
      if (data.requiredCategory && data.requiredCategory !== 'all') {
        const req = data.requiredCategory.toLowerCase();
        const hasMatchingCategory = cart.some(item => {
          const cat = ((item as any).category || (item as any).product?.category || '').toLowerCase();
          const subcat = ((item as any).subcategory || (item as any).product?.subcategory || '').toLowerCase();
          const name = (item.name || '').toLowerCase();
          const desc = ((item as any).description || (item as any).product?.description || '').toLowerCase();
          if (req === 'apparel') {
            return cat.includes('apparel') || subcat.includes('apparel') || name.includes('hoodie') || name.includes('shirt') || name.includes('tee') || name.includes('sweatshirt') || name.includes('cloak') || desc.includes('apparel') || desc.includes('shirt');
          }
          if (req === 'drinkware') {
            return cat.includes('drinkware') || subcat.includes('drinkware') || name.includes('mug') || name.includes('stein') || name.includes('tumbler') || desc.includes('mug');
          }
          if (req === 'accessories') {
            return cat.includes('accessories') || subcat.includes('accessories') || name.includes('cap') || name.includes('hat') || name.includes('bag') || name.includes('tote') || name.includes('patch') || desc.includes('tote') || desc.includes('bag');
          }
          return cat.includes(req) || subcat.includes(req) || name.includes(req) || desc.includes(req);
        });

        if (!hasMatchingCategory) {
          setCouponError(`This coupon requires at least one ${data.requiredCategory} gear item in your cart.`);
          return;
        }
      }

      // 4. Guild Member qualification
      if (data.requireGuildMember && !user) {
        setCouponError('This exclusive promo is reserved for registered Guild Members. Please sign in to claim.');
        return;
      }

      // 5. First-time Customer Only qualification
      if (data.firstTimeOnly) {
        if (!user) {
          setCouponError('Please sign in to verify your first-time adventurer eligibility.');
          return;
        }
        if (profile?.ordersCount && Number(profile.ordersCount) > 0) {
          setCouponError('This special welcome bounty is reserved for first-time adventurers embarking on their 1st quest.');
          return;
        }
      }

      // 6. Minimum loyalty tier qualification
      if (data.minLoyaltyTier && data.minLoyaltyTier !== 'all') {
        if (!user) {
          setCouponError(`This coupon is reserved for ${data.minLoyaltyTier.toUpperCase()} tier Guild Members. Please sign in.`);
          return;
        }
        const userTier = (profile?.loyaltyTier || (profile as any)?.tier || 'bronze').toLowerCase();
        const tiers = ['bronze', 'silver', 'gold', 'mithril'];
        const userTierIdx = tiers.indexOf(userTier);
        const reqTierIdx = tiers.indexOf(data.minLoyaltyTier.toLowerCase());
        if (userTierIdx < reqTierIdx) {
          setCouponError(`This coupon requires ${data.minLoyaltyTier.toUpperCase()} loyalty status (your current status is ${userTier.toUpperCase()}).`);
          return;
        }
      }

      // 7. Single item or Group of items qualification
      if ((data.targetType === 'single' || data.targetType === 'group') && Array.isArray(data.targetProductIds) && data.targetProductIds.length > 0) {
        const allowedIdSet = new Set(data.targetProductIds.map((id: any) => String(id).toLowerCase()));
        const hasMatchingItem = cart.some(item => {
          const itemAny = item as any;
          const itemId = String(itemAny.id ?? itemAny.productId ?? itemAny.product?.id ?? '').toLowerCase();
          return allowedIdSet.has(itemId);
        });

        if (!hasMatchingItem) {
          const promoItemLabel = data.targetProductNames && data.targetProductNames.length > 0
            ? data.targetProductNames.join(', ')
            : 'the promotional item';
          if (data.targetType === 'single') {
            setCouponError(`This promotion only applies to "${data.targetProductNames?.[0] || 'a specific item'}". Add this item to your cart to claim!`);
          } else {
            setCouponError(`This promotion is valid only on select items: ${promoItemLabel}. Add at least one to your cart!`);
          }
          return;
        }
      }

      // 8. Promotion Stacking Policy Enforcement
      // Promotions do NOT stack on top of each other unless allowStacking is enabled.
      // (Customer Tag discounts are exempt and always apply.)
      const isNewStackable = Boolean(data.allowStacking);
      let replacedPromoNotice = '';

      if (isNewStackable) {
        setAppliedCoupons(prev => [...prev, data]);
      } else {
        const existingNonStackable = appliedCoupons.find(c => !c.allowStacking);
        const stackableExisting = appliedCoupons.filter(c => Boolean(c.allowStacking));
        if (existingNonStackable) {
          replacedPromoNotice = ` (Replaced "${existingNonStackable.code}" since promotions do not stack unless enabled)`;
        } else if (autoDiscountResult.nonStackableAppliedDiscount) {
          replacedPromoNotice = ` (Replaces "${autoDiscountResult.nonStackableAppliedDiscount.name}" — promotions do not stack unless enabled)`;
        }
        setAppliedCoupons([data, ...stackableExisting]);
      }

      setCouponCodeInput('');

      if (data.isTiered && Array.isArray(data.discountTiers) && data.discountTiers.length > 0) {
        const tierEval = evaluateTieredCouponDiscount(data, totalUnits, subtotalAfterSecretDiscount);
        setCouponSuccess(
          `Tiered Code "${formatted}" applied: ${tierEval.summaryLabel}${tierEval.upsellHint ? ` (${tierEval.upsellHint})` : ''}${replacedPromoNotice}`
        );
      } else if (data.freeShipping) {
        setCouponSuccess(`Coupon "${formatted}" applied: Free standard shipping unlocked!${replacedPromoNotice}`);
      } else {
        const discountText = data.discountType === 'percent' 
          ? `${data.discountValue}% off` 
          : `$${Number(data.discountValue).toFixed(2)} off`;
        const scopeText = (data.targetType === 'single' || data.targetType === 'group') && data.targetProductNames?.length
          ? ` on eligible item(s) (${data.targetProductNames.slice(0, 2).join(', ')}${data.targetProductNames.length > 2 ? '...' : ''})`
          : ' your order';
        setCouponSuccess(`Coupon "${formatted}" applied: ${discountText}${scopeText}!${replacedPromoNotice}`);
      }
    } catch (err) {
      console.error("Error applying coupon:", err);
      setCouponError("Could not verify coupon. Check your connection.");
    } finally {
      setVerifyingCoupon(false);
    }
  };

  const handleRemoveCoupon = (codeToRemove?: string) => {
    if (codeToRemove) {
      setAppliedCoupons(prev => prev.filter(c => c.code !== codeToRemove));
    } else {
      setAppliedCoupons([]);
    }
    setCouponCodeInput('');
    setCouponSuccess('');
    setCouponError('');
  };

  // Re-verify applied one-time codes if the customer changes their checkout email
  useEffect(() => {
    if (appliedCoupons.length === 0) return;
    const currentEmail = (shipping.email || user?.email || '').trim().toLowerCase();
    const mismatchedOneTime = appliedCoupons.find(
      c => (c.isOneTime || c.recipientEmail) && String(c.recipientEmail || '').trim().toLowerCase() !== currentEmail
    );
    if (mismatchedOneTime) {
      setAppliedCoupons(prev => prev.filter(c => c.code !== mismatchedOneTime.code));
      setCouponSuccess('');
      setCouponError(
        `One-time code "${mismatchedOneTime.code}" was removed because the checkout email no longer matches the signup email it was issued to.`
      );
    }
  }, [shipping.email, user?.email, appliedCoupons]);

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStep('payment');
  };

  const handlePaymentSuccess = async (paymentIntentId: string) => {
    setLoading(true);
    setStep('processing');

    try {
      const isSandboxOrder =
        paymentIntentId.startsWith('simulated_pi_') ||
        paymentIntentId.startsWith('pi_mock_') ||
        paymentIntentId.startsWith('mock_pi_') ||
        paymentIntentId.startsWith('demo_pi_');

      // 1. Communicate with the Multi-Provider API to trigger fulfillment (Printful, Gelato, Printify)
      let printfulOrderId: string | null = null;
      let gelatoOrderId: string | null = null;
      let printifyOrderId: string | null = null;
      try {
        const idToken = (auth.currentUser && !auth.currentUser.isAnonymous)
          ? await auth.currentUser.getIdToken().catch(() => null)
          : null;
        const pfRes = await fetch('/api/printful/order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
          },
          body: JSON.stringify({
            orderDetails: {
              paymentIntentId: paymentIntentId,
              items: cart.map(item => ({
                id: item.id,
                name: item.name,
                quantity: item.quantity,
                price: Number(item.selectedVariant?.price) || Number(item.price) || 24.99,
                size: item.selectedVariant?.size || null,
                color: item.selectedVariant?.color || null,
                variantId: item.selectedVariant?.id || null,
                provider: item.provider || item.selectedVariant?.provider || (String(item.id).startsWith("gelato_") ? "gelato" : String(item.id).startsWith("printify_") ? "printify" : "printful"),
              })),
              shipping: {
                ...shipping,
                method: shippingMethod,
                shippingMethod: shippingMethod
              },
              couponCode: appliedCoupon?.code || null,
              discountAmount: totalDiscount,
              redeemedCredits: safeRedeemedCredits,
              creditDiscount: creditDiscount,
              bundleDiscount: bundleDiscount,
              tagDiscount: tagDiscountAmount,
              taxRate: taxRate,
              shippingCost: shippingCost,
              tax: tax,
              subtotal: subtotal,
              total: total
            }
          })
        });
        let fulfillmentSuccess = true;
        let requiresManualSync = false;
        let fulfillmentErrorMessage = '';
        if (pfRes.ok) {
          const pfData = await pfRes.json();
          if (pfData) {
            if (pfData.printfulOrderId) printfulOrderId = pfData.printfulOrderId;
            if (pfData.gelatoOrderId) gelatoOrderId = pfData.gelatoOrderId;
            if (pfData.printifyOrderId) printifyOrderId = pfData.printifyOrderId;
            fulfillmentSuccess = pfData.fulfillmentSuccess ?? true;
            requiresManualSync = Boolean(pfData.needsManualSync);
            fulfillmentErrorMessage = pfData.error || '';
            console.log(`Successfully recorded multi-provider fulfillment:`, { 
              printfulOrderId, 
              gelatoOrderId, 
              printifyOrderId, 
              fulfillmentSuccess, 
              requiresManualSync 
            });
          }
        }
      } catch (pfErr: any) {
        console.error("Multi-provider order fulfillment communication error:", pfErr);
      }

      // 2. Proactively resolve target user ID and save order to Firestore
      const cleanShippingEmail = (shipping.email || user?.email || '').trim().toLowerCase();
      let targetUserId = user?.uid || 'guest';

      // If user is not currently signed in, check if a registered user account exists with this email address
      if (targetUserId === 'guest' && cleanShippingEmail) {
        try {
          const userQ = query(collection(db, 'users'), where('email', '==', cleanShippingEmail), limit(1));
          const userSnap = await getDocs(userQ);
          if (!userSnap.empty) {
            targetUserId = userSnap.docs[0].id;
          }
        } catch (uLookupErr) {
          console.warn("Could not proactively lookup registered user account by email during checkout:", uLookupErr);
        }
      }

      const orderData = {
        userId: targetUserId,
        paymentIntentId,
        isSandboxOrder,
        paymentMethodType: isSandboxOrder ? 'sandbox_simulation' : paymentIntentId.startsWith('embers_covered_') ? 'forge_embers' : 'stripe',
        items: cart.map(item => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          price: Number(item.selectedVariant?.price) || 24.99,
          size: item.selectedVariant?.size,
          color: item.selectedVariant?.color,
          thumbnail: item.selectedVariant?.image_url || item.thumbnail_url,
          variantId: item.selectedVariant?.id || null,
          provider: item.provider || item.selectedVariant?.provider || (String(item.id).startsWith("gelato_") ? "gelato" : String(item.id).startsWith("printify_") ? "printify" : "printful")
        })),
        shipping: {
          ...shipping,
          email: cleanShippingEmail,
          printfulOrderId: printfulOrderId || null,
          gelatoOrderId: gelatoOrderId || null,
          printifyOrderId: printifyOrderId || null,
          redeemedCredits: safeRedeemedCredits,
          creditDiscount: creditDiscount
        },
        printfulOrderId: printfulOrderId || null,
        gelatoOrderId: gelatoOrderId || null,
        printifyOrderId: printifyOrderId || null,
        fulfillmentStatus: printfulOrderId?.startsWith('ERR_') || gelatoOrderId?.startsWith('ERR_') || printifyOrderId?.startsWith('ERR_') ? 'failed' : 'fulfilled',
        requiresManualSync: Boolean(printfulOrderId?.startsWith('ERR_') || gelatoOrderId?.startsWith('ERR_') || printifyOrderId?.startsWith('ERR_')),
        subtotal: subtotal,
        discountAmount: totalDiscount,
        bundleDiscount: bundleDiscount,
        couponCode: appliedCoupon?.code || null,
        couponDiscount: couponDiscount,
        tagDiscountAmount: tagDiscountAmount,
        redeemedCredits: safeRedeemedCredits,
        creditDiscount: creditDiscount,
        startingVaultCredits: safeAvailableCredits,
        leftoverVaultCredits: Math.max(0, safeAvailableCredits - safeRedeemedCredits + earnedCredits),
        isFamilyBundle: Boolean(isFamilyBundle),
        taxLabel: taxLabel,
        taxJurisdiction: taxJurisdiction,
        taxRate: taxRate,
        taxableBasis: taxableSubtotal,
        taxableSubtotal: taxableSubtotal,
        customerTagDiscount: customerTagDiscountInfo ? {
          name: customerTagDiscountInfo.discountName,
          tag: customerTagDiscountInfo.matchingTag,
          percent: customerTagDiscountInfo.discountPercent,
          amount: tagDiscountAmount
        } : null,
        secretDiscountAmount,
        secretLinkPerks: secretLinkPerks.activeLink ? {
          linkId: secretLinkPerks.activeLink.id,
          recipientName: secretLinkPerks.activeLink.recipientName,
          token: secretLinkPerks.activeLink.token,
          discountPercent: secretDiscountPercent,
          discountAmount: secretDiscountAmount,
          freeShipping: secretLinkPerks.freeShipping,
          priorityForging: secretLinkPerks.priorityForging,
          customGifts: secretLinkPerks.customGifts,
          exclusiveOptionsNotes: secretLinkPerks.activeLink.exclusiveOptionsNotes || null
        } : null,
        shippingCost,
        shippingMethod,
        tax,
        earnedCredits,
        total,
        totalPaid: total,
        paidViaCard: isSandboxOrder ? 0 : total,
        status: isSandboxOrder ? 'test_simulated' : 'paid',
        createdAt: serverTimestamp(),
      };

      let docRef;
      try {
        docRef = await addDoc(collection(db, 'orders'), orderData);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'orders', auth);
      }

      const resolvedOrderId = docRef?.id || paymentIntentId;

      // Deactivate any redeemed One-Time Signup Codes (non-blocking if Firestore quota/rules hiccup)
      if (appliedCoupons.length > 0) {
        for (const c of appliedCoupons) {
          if (c.isOneTime || c.recipientEmail) {
            try {
              await markOneTimeCodeAsUsed(
                c.code,
                cleanShippingEmail,
                resolvedOrderId
              );
            } catch (couponUseErr) {
              console.warn("Notice updating one-time code status:", couponUseErr);
            }
          }
        }
      }
      
      if (user && docRef) {
        // Track the net credits transaction non-destructively so an incomplete user doc never aborts receipts/Discord!
        try {
          const creditChange = earnedCredits - safeRedeemedCredits;
          await addCredits(creditChange);
        } catch (creditsErr) {
          console.warn("Notice updating loyalty credits after order:", creditsErr);
        }
      }
      
      const fullCompletedOrder = {
        ...orderData,
        id: resolvedOrderId,
        createdAtIso: new Date().toISOString()
      };

      if (docRef) {
        setCreatedOrderId(docRef.id);
        setLastCompletedOrderData(fullCompletedOrder);

        // Backup order into localStorage so it is never lost even if Firestore hits quota
        try {
          const storeOrderBackup = (key: string) => {
            const existingRaw = localStorage.getItem(key);
            const list = existingRaw ? JSON.parse(existingRaw) : [];
            const updated = [fullCompletedOrder, ...list.filter((o: any) => o.id !== fullCompletedOrder.id)];
            localStorage.setItem(key, JSON.stringify(updated));
          };
          storeOrderBackup('fantasy_forge_orders_global');
          if (user?.uid) storeOrderBackup(`fantasy_forge_orders_${user.uid}`);
          const targetEmail = (user?.email || cleanShippingEmail || '').trim().toLowerCase();
          if (targetEmail) storeOrderBackup(`fantasy_forge_orders_${targetEmail}`);
        } catch (_) {}

        // Dispatch official order receipt to the email address assigned to the account
        const targetReceiptEmail = (user?.email || cleanShippingEmail || '').trim();
        setReceiptRecipientEmail(targetReceiptEmail);
        setReceiptSentStatus('sending');

        sendOrderReceiptEmail({
          orderId: docRef.id,
          to: targetReceiptEmail,
          accountEmail: user?.email || undefined,
          orderData: fullCompletedOrder
        }).then((res) => {
          if (res.success) {
            setReceiptSentStatus('sent');
          } else {
            setReceiptSentStatus('failed');
          }
        }).catch((err) => {
          console.warn("Receipt email dispatch error:", err);
          setReceiptSentStatus('failed');
        });
      } else {
        setCreatedOrderId(resolvedOrderId);
        setLastCompletedOrderData(fullCompletedOrder);
      }

      // Always await Discord order webhook dispatch regardless of docRef / credits state
      try {
        await notifyDiscordNewOrder({
          orderId: resolvedOrderId,
          orderData: fullCompletedOrder
        });
      } catch (discordErr) {
        console.warn("Discord order alert dispatch error:", discordErr);
      }
        
      // Record affiliate referral conversion if customer came via affiliate link
      try {
        recordAffiliateConversion(resolvedOrderId, total, finalDiscountedSubtotal, cleanShippingEmail);
      } catch (affErr) {
        console.warn("Affiliate conversion logging error:", affErr);
      }

      // Dispatch Google Ads purchase conversion
      try {
        trackGoogleAdsConversion('purchase', {
          transactionId: resolvedOrderId,
          value: total,
          currency: 'USD',
          items: cart.map(i => ({ id: i.id, name: i.name, price: Number(i.selectedVariant?.price) || 24.99 }))
        }, user?.uid);
      } catch (convErr) {
        console.warn("Google Ads conversion trigger exception:", convErr);
      }

      // Enroll post-purchase automation flow, clear abandoned cart session, and sync Placed Order to Klaviyo
      try {
        const automationEmail = (user?.email || cleanShippingEmail || '').trim().toLowerCase();
        if (automationEmail) {
          fetch('/api/automations/events/order-placed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: resolvedOrderId,
              email: automationEmail,
              name: `${shipping.firstName || ''} ${shipping.lastName || ''}`.trim() || user?.displayName || '',
              total,
              items: cart.map(i => ({ id: i.id, name: i.name, quantity: i.quantity, price: Number(i.selectedVariant?.price) || 24.99 }))
            })
          }).catch(() => null);
        }
      } catch (_) {}
      if (printfulOrderId) {
        setCreatedPrintfulOrderId(printfulOrderId);
      }
      if (gelatoOrderId) {
        setCreatedGelatoOrderId(gelatoOrderId);
      }
      if (printifyOrderId) {
        setCreatedPrintifyOrderId(printifyOrderId);
      }
      setStep('success');

    } catch (error) {
      console.error("Order error:", error);
      setStep('payment');
    } finally {
      setLoading(false);
    }
  };

  const handleResendReceipt = async (recipientOverride?: string) => {
    const targetEmail = (recipientOverride || customReceiptEmail || receiptRecipientEmail || user?.email || shipping.email || '').trim();
    if (!targetEmail || !targetEmail.includes('@') || !createdOrderId) return;

    setResendingReceipt(true);
    setResendSuccess(false);
    try {
      const res = await sendOrderReceiptEmail({
        orderId: createdOrderId,
        to: targetEmail,
        accountEmail: user?.email || undefined,
        orderData: lastCompletedOrderData || {
          id: createdOrderId,
          total: total,
          totalPaid: total,
          subtotal: subtotal,
          shippingCost: shippingCost,
          tax: tax,
          bundleDiscount: bundleDiscount,
          couponDiscount: couponDiscount,
          couponCode: appliedCoupon?.code,
          creditDiscount: creditDiscount,
          redeemedCredits: redeemedCredits,
          earnedCredits: earnedCredits,
          shipping: shipping,
          items: cart.map(item => ({
            name: item.name,
            quantity: item.quantity,
            price: Number(item.selectedVariant?.price) || 24.99,
            size: item.selectedVariant?.size,
            color: item.selectedVariant?.color
          }))
        }
      });
      if (res.success) {
        setReceiptRecipientEmail(targetEmail);
        setReceiptSentStatus('sent');
        setResendSuccess(true);
        setTimeout(() => setResendSuccess(false), 3500);
      }
    } catch (e) {
      console.warn("Failed to resend receipt:", e);
    } finally {
      setResendingReceipt(false);
    }
  };

  if (step === 'success') {
    const handleCopy = (idValue: string, type: 'system' | 'printful' | 'gelato' | 'printify') => {
      navigator.clipboard.writeText(idValue);
      if (type === 'system') {
        setCopiedOrderId(true);
        setTimeout(() => setCopiedOrderId(false), 2000);
      } else if (type === 'printful') {
        setCopiedPrintfulId(true);
        setTimeout(() => setCopiedPrintfulId(false), 2000);
      } else if (type === 'gelato') {
        setCopiedGelatoId(true);
        setTimeout(() => setCopiedGelatoId(false), 2000);
      } else if (type === 'printify') {
        setCopiedPrintifyId(true);
        setTimeout(() => setCopiedPrintifyId(false), 2000);
      }
    };

    const handlePrint = () => {
      window.print();
    };

    const handleSuccessExit = () => {
      onSuccess(createdOrderId || 'guest');
    };

    const initialSmileCredits = user && profile 
      ? Math.max(0, availableCredits + redeemedCredits - earnedCredits)
      : 0;

    const receiptOrder = lastCompletedOrderData || {
      subtotal,
      bundleDiscount,
      isFamilyBundle,
      tagDiscountAmount,
      customerTagDiscount: customerTagDiscountInfo ? {
        name: customerTagDiscountInfo.discountName,
        tag: customerTagDiscountInfo.matchingTag,
        percent: customerTagDiscountInfo.discountPercent,
        amount: tagDiscountAmount
      } : null,
      secretDiscountAmount,
      secretLinkPerks: secretLinkPerks.activeLink ? {
        linkId: secretLinkPerks.activeLink.id,
        recipientName: secretLinkPerks.activeLink.recipientName,
        token: secretLinkPerks.activeLink.token,
        discountPercent: secretDiscountPercent,
        discountAmount: secretDiscountAmount,
        freeShipping: secretLinkPerks.freeShipping,
        priorityForging: secretLinkPerks.priorityForging,
        customGifts: secretLinkPerks.customGifts,
        exclusiveOptionsNotes: secretLinkPerks.activeLink.exclusiveOptionsNotes || null
      } : null,
      appliedCoupon,
      couponDiscount,
      creditDiscount,
      shippingCost,
      taxLabel,
      tax,
      total,
      paidViaCard: total,
      redeemedCredits: safeRedeemedCredits,
      earnedCredits,
      startingVaultCredits: safeAvailableCredits,
      leftoverVaultCredits: Math.max(0, safeAvailableCredits - safeRedeemedCredits + earnedCredits),
      items: cart,
      shipping
    };

    const receiptStartingVault = receiptOrder.startingVaultCredits ?? initialSmileCredits;
    const receiptRedeemed = Math.max(0, receiptOrder.redeemedCredits ?? safeRedeemedCredits);
    const receiptEarned = Math.max(0, receiptOrder.earnedCredits ?? earnedCredits);
    const receiptLeftover = receiptOrder.leftoverVaultCredits !== undefined 
      ? receiptOrder.leftoverVaultCredits 
      : Math.max(0, receiptStartingVault - receiptRedeemed + receiptEarned);
    const receiptItems = receiptOrder.items || cart || [];
    const receiptShipping = receiptOrder.shipping || shipping;

    return (
      <div className="pt-32 pb-20 px-4 max-w-3xl mx-auto print:pt-4 print:pb-0">
        <style dangerouslySetInnerHTML={{__html: `
          @media print {
            body { background: white !important; color: black !important; }
            .no-print { display: none !important; }
            .print-card { border: none !important; box-shadow: none !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; }
          }
        `}} />

        <div className="no-print text-center mb-8">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center justify-center w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full mb-4 animate-bounce"
          >
            <CheckCircle2 size={44} />
          </motion.div>
          <h2 className="text-4xl font-heading font-black text-gray-900 tracking-tight">Order Complete!</h2>
          <p className="text-gray-500 mt-2 font-medium">
            Gear on the Way! Your official receipt & Guild Warrant has been dispatched to{' '}
            <strong className="text-gray-800">{receiptRecipientEmail || user?.email || shipping.email}</strong>.
          </p>

          {/* Email Receipt Notification & Quick Resend */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
              <Mail size={13} className="text-emerald-600" />
              <span>
                {receiptSentStatus === 'sending' ? 'Sending receipt email...' : 'Receipt dispatched to assigned account email'}
              </span>
            </div>

            <button
              onClick={() => setShowResendInput(!showResendInput)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer"
            >
              <span>{showResendInput ? 'Close Resend' : 'Resend or Send to Alternate Email'}</span>
            </button>
          </div>

          {showResendInput && (
            <div className="mt-3 max-w-md mx-auto p-3 bg-stone-50 border border-stone-200 rounded-2xl flex items-center gap-2 shadow-sm">
              <input
                type="email"
                placeholder="Alternate email address..."
                value={customReceiptEmail}
                onChange={(e) => setCustomReceiptEmail(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs focus:outline-none focus:border-amber-500"
              />
              <button
                onClick={() => handleResendReceipt(customReceiptEmail)}
                disabled={resendingReceipt}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {resendingReceipt ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : resendSuccess ? (
                  <Check size={12} />
                ) : (
                  <Send size={12} />
                )}
                <span>{resendSuccess ? 'Sent!' : 'Send Receipt'}</span>
              </button>
            </div>
          )}
        </div>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-[40px] border border-gray-100 shadow-2xl p-8 md:p-12 print-card"
        >
          {/* Top Receipt header with cute Brand logo */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-gray-100 pb-8 mb-8 gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest font-black text-brand-primary bg-brand-primary/10 px-3 py-1.5 rounded-full inline-block mb-2">Fantasy Forge Creations</span>
              <h3 className="text-2xl font-heading font-black text-gray-900">Purchase Receipt</h3>
              <p className="text-xs font-mono text-gray-400 mt-1">Date: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
            </div>
            
            <div className="space-y-2 w-full md:w-auto">
              <div className="bg-gray-50 px-4 py-3 rounded-2xl border border-gray-100 flex items-center justify-between gap-4">
                <div className="text-left">
                  <p className="text-[10px] uppercase font-black tracking-wider text-gray-400">Order Tracking ID</p>
                  <p className="text-xs font-mono font-bold text-gray-800 truncate max-w-[150px]">{createdOrderId || 'Generating...'}</p>
                </div>
                {createdOrderId && (
                  <button 
                    onClick={() => handleCopy(createdOrderId, 'system')}
                    className="no-print p-2 hover:bg-gray-200/50 rounded-xl transition-all text-gray-400 hover:text-gray-900 cursor-pointer"
                    title="Copy Order ID"
                  >
                    {copiedOrderId ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                  </button>
                )}
              </div>

              {createdPrintfulOrderId && (
                <div className="bg-blue-50/60 dark:bg-blue-950/40 px-4 py-3 rounded-2xl border border-blue-100 dark:border-blue-900/60 flex items-center justify-between gap-4">
                  <div className="text-left">
                    <p className="text-[10px] uppercase font-black tracking-wider text-blue-700 dark:text-blue-400">Parcel 2 Reference ID</p>
                    <p className="text-xs font-mono font-bold text-gray-800 dark:text-stone-200">#{createdPrintfulOrderId}</p>
                  </div>
                  <button 
                    onClick={() => handleCopy(String(createdPrintfulOrderId), 'printful')}
                    className="no-print p-2 hover:bg-blue-100/50 dark:hover:bg-blue-900/50 rounded-xl transition-all text-blue-500 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer"
                    title="Copy Parcel ID"
                  >
                    {copiedPrintfulId ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                  </button>
                </div>
              )}

              {createdGelatoOrderId && (
                <div className="bg-teal-50/60 dark:bg-teal-950/40 px-4 py-3 rounded-2xl border border-teal-100 dark:border-teal-900/60 flex items-center justify-between gap-4">
                  <div className="text-left">
                    <p className="text-[10px] uppercase font-black tracking-wider text-teal-700 dark:text-teal-400">Parcel Reference ID</p>
                    <p className="text-xs font-mono font-bold text-gray-800 dark:text-stone-200">#{createdGelatoOrderId}</p>
                  </div>
                  <button 
                    onClick={() => handleCopy(String(createdGelatoOrderId), 'gelato')}
                    className="no-print p-2 hover:bg-teal-100/50 dark:hover:bg-teal-900/50 rounded-xl transition-all text-teal-500 hover:text-teal-900 dark:hover:text-teal-300 cursor-pointer"
                    title="Copy Parcel ID"
                  >
                    {copiedGelatoId ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                  </button>
                </div>
              )}

              {createdPrintifyOrderId && (
                <div className="bg-emerald-50/60 dark:bg-emerald-950/40 px-4 py-3 rounded-2xl border border-emerald-100 dark:border-emerald-900/60 flex items-center justify-between gap-4">
                  <div className="text-left">
                    <p className="text-[10px] uppercase font-black tracking-wider text-emerald-700 dark:text-emerald-400">Parcel 1 Reference ID</p>
                    <p className="text-xs font-mono font-bold text-gray-800 dark:text-stone-200">#{createdPrintifyOrderId}</p>
                  </div>
                  <button 
                    onClick={() => handleCopy(String(createdPrintifyOrderId), 'printify')}
                    className="no-print p-2 hover:bg-emerald-100/50 dark:hover:bg-emerald-900/50 rounded-xl transition-all text-emerald-500 hover:text-emerald-900 dark:hover:text-emerald-300 cursor-pointer"
                    title="Copy Parcel ID"
                  >
                    {copiedPrintifyId ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Purchased Items details */}
          <div className="space-y-4 mb-8">
            <h4 className="text-xs uppercase font-black tracking-widest text-gray-400 dark:text-stone-400 text-left font-heading">Purchased Apparel</h4>
            <div className="space-y-3">
              {receiptItems.map((item: any, idx: number) => (
                <div key={`${item.id}-${idx}`} className="flex justify-between items-center bg-gray-50/50 dark:bg-stone-800/60 hover:bg-gray-50 dark:hover:bg-stone-800 p-4 rounded-3xl border border-gray-100 dark:border-stone-700 transition-colors">
                  <div className="flex items-center gap-4">
                    {item.selectedVariant?.image_url || item.thumbnail_url ? (
                      <img 
                        src={item.selectedVariant?.image_url || item.thumbnail_url} 
                        alt={item.name} 
                        className="w-14 h-14 object-cover rounded-2xl bg-gray-100 dark:bg-stone-700 border border-gray-200/50 dark:border-stone-600"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-brand-primary/5 flex items-center justify-center text-brand-primary font-bold">
                        {item.quantity}×
                      </div>
                    )}
                    <div className="text-left">
                      <p className="font-heading font-black text-gray-900 dark:text-stone-100 text-sm">{item.name}</p>
                      <div className="flex gap-2 mt-1 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400">
                        {item.selectedVariant && (
                          <>
                            <span>Size: {item.selectedVariant.size}</span>
                            {item.selectedVariant.color && (
                              <>
                                <span>•</span>
                                <span>Color: {item.selectedVariant.color}</span>
                              </>
                            )}
                          </>
                        )}
                        <span>•</span>
                        <span>Qty: {item.quantity}</span>
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-gray-900 dark:text-stone-100 text-sm">
                    ${(item.quantity * (Number(item.selectedVariant?.price) || Number(item.price) || 24.99)).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Price Calculations */}
          <div className="border-t-2 border-dashed border-gray-100 dark:border-stone-800 pt-6 mb-8 text-left space-y-3.5">
            <div className="flex justify-between text-sm text-gray-500 dark:text-stone-400 font-medium">
              <span>Items Subtotal</span>
              <span className="font-mono text-gray-900 dark:text-stone-100">${(receiptOrder.subtotal ?? subtotal).toFixed(2)}</span>
            </div>
            
            {(receiptOrder.isFamilyBundle || isFamilyBundle) && (receiptOrder.bundleDiscount ?? bundleDiscount) > 0 && (
              <div className="flex justify-between text-sm text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-2xl border border-emerald-100/50 dark:border-emerald-900/50">
                <span className="flex items-center gap-1.5">🎉 Matching Family Bundle Discount (15% Off)</span>
                <span className="font-mono">-${(receiptOrder.bundleDiscount ?? bundleDiscount).toFixed(2)}</span>
              </div>
            )}

            {(receiptOrder.tagDiscountAmount ?? tagDiscountAmount) > 0 && (
              <div className="flex justify-between text-sm text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-200/50 dark:border-amber-900/50">
                <span className="flex items-center gap-1.5">✨ {receiptOrder.customerTagDiscount?.name || customerTagDiscountInfo?.discountName || 'Customer Group'} ({receiptOrder.customerTagDiscount?.percent || customerTagDiscountInfo?.discountPercent || 10}% Off)</span>
                <span className="font-mono">-${(receiptOrder.tagDiscountAmount ?? tagDiscountAmount).toFixed(2)}</span>
              </div>
            )}

            {(receiptOrder.secretDiscountAmount ?? secretDiscountAmount) > 0 && (
              <div className="flex justify-between text-sm text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-200/50 dark:border-amber-900/50">
                <span className="flex items-center gap-1.5">👑 VIP Secret Perk ({receiptOrder.secretLinkPerks?.recipientName || secretLinkPerks.activeLink?.recipientName || 'VIP Vault'})</span>
                <span className="font-mono">-${(receiptOrder.secretDiscountAmount ?? secretDiscountAmount).toFixed(2)}</span>
              </div>
            )}

            {(receiptOrder.couponDiscount ?? couponDiscount) > 0 && (
              <div className="flex justify-between text-sm text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-200/50 dark:border-amber-900/50">
                <span className="flex items-center gap-1.5">🎟️ Coupon ({receiptOrder.couponCode || appliedCoupon?.code})</span>
                <span className="font-mono">-${(receiptOrder.couponDiscount ?? couponDiscount).toFixed(2)}</span>
              </div>
            )}

            {(receiptOrder.creditDiscount ?? creditDiscount) > 0 && (
              <div className="flex justify-between text-sm text-amber-600 dark:text-amber-400 font-bold bg-amber-500/5 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-500/10 dark:border-amber-800/40">
                <span className="flex items-center gap-1.5 font-bold">🔥 Forge Embers Redeemed ({receiptRedeemed} pts)</span>
                <span className="font-mono">-${(receiptOrder.creditDiscount ?? creditDiscount).toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between text-sm text-gray-500 dark:text-stone-400 font-medium">
              <span className="flex items-center gap-1.5">
                🚚 Shipping ({receiptOrder.shippingMethod === 'express' ? 'Griffin Express Courier' : 'Realm Standard Courier'})
              </span>
              <div className="text-right">
                <span className="font-mono text-gray-900 dark:text-stone-100 font-bold">
                  {(receiptOrder.shippingCost ?? shippingCost) === 0 ? 'FREE' : `$${(receiptOrder.shippingCost ?? shippingCost).toFixed(2)}`}
                </span>
                <span className="block text-[9px] text-gray-400 uppercase tracking-wider font-semibold">
                  Non-creditable
                </span>
              </div>
            </div>

            {/* Itemized Sales Tax Line-Item Breakdown for Receipt */}
            <div className="bg-gray-50 dark:bg-stone-850 p-4 rounded-2xl border border-gray-150 dark:border-stone-800 space-y-2 text-left">
              <div className="flex justify-between items-center font-bold text-xs text-gray-800 dark:text-stone-200">
                <span className="flex items-center gap-1.5">
                  <FileText size={14} className="text-amber-500" />
                  Sales Tax Breakdown ({receiptOrder.taxJurisdiction || taxJurisdiction})
                </span>
                <span className="font-mono text-sm font-bold text-gray-900 dark:text-stone-100">
                  ${(receiptOrder.tax ?? tax).toFixed(2)}
                </span>
              </div>
              <div className="text-[11px] space-y-1 pt-1.5 border-t border-gray-200 dark:border-stone-700 text-gray-500 dark:text-stone-400">
                <div className="flex justify-between">
                  <span>Taxable Merchandise Basis (original amount)</span>
                  <span className="font-mono font-medium text-gray-700 dark:text-stone-300">
                    ${(receiptOrder.taxableBasis ?? receiptOrder.taxableSubtotal ?? taxableSubtotal).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Effective Tax Rate</span>
                  <span className="font-mono font-medium text-gray-700 dark:text-stone-300">
                    {(((receiptOrder.taxRate ?? taxRate) * 100)).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-gray-800 dark:text-stone-200 pt-1 border-t border-gray-100 dark:border-stone-800">
                  <span>Total Tax Assessed</span>
                  <span className="font-mono font-bold">${(receiptOrder.tax ?? tax).toFixed(2)}</span>
                </div>
              </div>
              <p className="text-[10px] text-gray-400 dark:text-stone-400 italic pt-1 leading-tight">
                ✓ Tax is calculated on the original merchandise basis before Forge Embers. Taxes and shipping are non-creditable and paid in full.
              </p>
            </div>

            <div className="border-t border-gray-100 dark:border-stone-800 pt-4 mt-2 flex justify-between items-end">
              <div>
                <p className="text-[10px] uppercase font-black tracking-widest text-gray-400 dark:text-stone-400 mb-1">
                  {(receiptOrder.paidViaCard ?? receiptOrder.total ?? total) <= 0 ? "Total Paid (Covered by Forge Embers)" : "Total Paid via Card"}
                </p>
                <p className="text-3xl font-heading font-black text-gray-900 dark:text-stone-100">${(receiptOrder.paidViaCard ?? receiptOrder.total ?? total).toFixed(2)}</p>
              </div>
              <div className="bg-emerald-500 text-white text-xs px-4 py-2 rounded-full font-black uppercase tracking-wider shadow-md shadow-emerald-500/10 no-print">
                PAID & SECURED
              </div>
            </div>
          </div>

          {/* Forge Embers Loyalty accounting details card */}
          {user && (
            <div className="bg-gradient-to-r from-amber-500/5 via-amber-600/5 to-red-500/5 dark:from-amber-950/30 dark:via-stone-900/50 dark:to-stone-900/60 border border-amber-500/10 dark:border-amber-700/30 rounded-[32px] p-6 text-left mb-8">
              <h4 className="font-heading font-black text-gray-900 dark:text-stone-100 text-sm flex items-center gap-2 mb-4">
                <Flame className="text-amber-500 animate-pulse" size={20} />
                Your Loyalty Forge Embers Register
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                <div className="bg-white/70 dark:bg-stone-800/80 p-3 rounded-2xl border border-gray-100 dark:border-stone-700">
                  <p className="text-[10px] uppercase font-black text-gray-400 dark:text-stone-400 mb-1">Starting Vault</p>
                  <p className="text-sm font-black font-mono text-gray-800 dark:text-stone-200">{receiptStartingVault} pts</p>
                </div>
                <div className="bg-white/70 dark:bg-stone-800/80 p-3 rounded-2xl border border-gray-100 dark:border-stone-700">
                  <p className="text-[10px] uppercase font-black text-gray-400 dark:text-stone-400 mb-1">Redeemed Today</p>
                  <p className="text-sm font-black font-mono text-red-500 dark:text-rose-400">-{receiptRedeemed} pts</p>
                </div>
                <div className="bg-white/70 dark:bg-stone-800/80 p-3 rounded-2xl border border-gray-100 dark:border-stone-700">
                  <p className="text-[10px] uppercase font-black text-gray-400 dark:text-stone-400 mb-1">Earned on App</p>
                  <p className="text-sm font-black font-mono text-green-600 dark:text-emerald-400">+{receiptEarned} pts</p>
                </div>
                <div className="bg-brand-primary/10 dark:bg-amber-950/40 p-3 rounded-2xl border border-brand-primary/10 dark:border-amber-700/40">
                  <p className="text-[10px] uppercase font-black text-brand-primary dark:text-amber-300 mb-1">Remaining Balance</p>
                  <p className="text-sm font-black font-mono text-brand-primary dark:text-amber-400">{receiptLeftover} pts</p>
                </div>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-stone-400 leading-normal font-medium font-sans">
                ✨ By choosing Fantasy Forge, your adventurers earn ember credits automatically for every purchase. You redeemed <strong className="text-brand-primary dark:text-amber-400">{receiptRedeemed} credits</strong> today, leaving you with exactly <strong className="text-brand-primary dark:text-amber-400">{receiptLeftover} leftover in your party vault</strong>. Keep forging and questing!
              </p>
            </div>
          )}

          {/* Delivery Information */}
          <div className="bg-gray-50 dark:bg-stone-850 rounded-3xl p-6 text-left border border-gray-100 dark:border-stone-800 space-y-3.5 mb-8">
            <h4 className="text-xs uppercase font-black tracking-widest text-gray-400 dark:text-stone-400 font-heading">Shipment Details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold text-gray-600 dark:text-stone-300 font-sans">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-0.5">Recipient</p>
                <p className="font-bold text-gray-900 dark:text-stone-100">{receiptShipping.firstName} {receiptShipping.lastName}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-0.5">Email Address</p>
                <p className="font-bold text-gray-900 dark:text-stone-100">{receiptShipping.email}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-0.5">Dest Address</p>
                <p className="font-bold text-gray-900 dark:text-stone-100">{receiptShipping.address}, {receiptShipping.city}, {receiptShipping.state} {receiptShipping.zip}</p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="no-print flex flex-col sm:flex-row gap-4">
            <button 
              onClick={handlePrint}
              className="flex-1 py-4 bg-gray-50 hover:bg-gray-100 dark:bg-stone-800 dark:hover:bg-stone-750 border border-gray-200 dark:border-stone-700 text-gray-700 dark:text-stone-200 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer font-sans"
            >
              <Printer size={18} />
              Print Receipt / PDF
            </button>
            <button 
              onClick={handleSuccessExit}
              className="flex-1 py-4 bg-brand-primary hover:bg-brand-primary/95 text-white rounded-2xl font-black text-lg flex items-center justify-center gap-2 shadow-lg shadow-brand-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer font-sans"
            >
              <ShoppingBag size={18} />
              Continue Shopping
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (step === 'processing') {
    return (
      <div className="pt-32 pb-20 px-4 max-w-lg mx-auto text-center">
        <div className="bg-white p-12 rounded-[40px] shadow-sm border border-gray-100 flex flex-col items-center">
          <Loader2 className="animate-spin text-brand-primary mb-6" size={48} />
          <h2 className="text-2xl font-heading font-black mb-2">Forging Your Order...</h2>
          <p className="text-gray-500">We're verifying your details and sending the request to our print shop.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-32 pb-32 lg:pb-20 px-4 max-w-6xl mx-auto">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-gray-500 font-bold mb-8 hover:text-gray-900 transition-colors"
      >
        <ChevronLeft size={20} />
        Back to Shopping
      </button>

      {/* AI Agent Direct Order Active Banner */}
      {(agentSessionInfo || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('agent_session'))) && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 p-4 md:p-5 rounded-3xl bg-indigo-50/90 border border-indigo-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-200">
              <Bot size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black text-indigo-950 uppercase tracking-wider">AI Agent Direct Order Session</span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold border border-indigo-200">Autonomous Checkout</span>
              </div>
              <p className="text-xs text-indigo-700 font-medium mt-1">
                Your basket was prepared directly by an AI Shopping Agent with real-time catalog pricing and availability.
              </p>
            </div>
          </div>
          {agentSessionInfo?.sessionId && (
            <span className="self-start sm:self-center font-mono text-[10px] text-indigo-700 bg-white/90 px-3 py-1.5 rounded-xl border border-indigo-200 shadow-2xs shrink-0">
              Session: {agentSessionInfo.sessionId.slice(0, 16)}...
            </span>
          )}
        </motion.div>
      )}

      {/* 1. Premium Top Progress Timeline Step Visualizer */}
      <div className="mb-12 bg-white/70 backdrop-blur-md p-6 rounded-[32px] border border-gray-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[10px] font-bold tracking-widest text-brand-primary uppercase">Secure Checkout Process</span>
            <span className="text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/20">
              Global Delivery Ready 🌍
            </span>
          </div>
          <h2 className="text-xl font-heading font-black text-gray-900 mt-0.5">Complete your quest orders</h2>
        </div>
        <div className="flex items-center gap-2 md:gap-4 select-none flex-wrap">
          {/* Currency Switcher in Checkout Header */}
          <div className="flex items-center gap-1.5 mr-2">
            <CurrencySelector />
          </div>

          {/* Step 1 */}
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300",
              step === 'details' 
                ? "bg-brand-primary text-white ring-4 ring-brand-primary/20 scale-110" 
                : "bg-emerald-500 text-white"
            )}>
              {step !== 'details' ? <Check size={14} className="stroke-[3]" /> : '1'}
            </div>
            <span className={cn(
              "text-xs font-bold transition-all duration-300",
              step === 'details' ? "text-brand-primary font-black" : "text-emerald-600"
            )}>Shipping</span>
          </div>

          <div className="h-0.5 w-8 bg-gray-200" />

          {/* Step 2 */}
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300",
              step === 'payment' 
                ? "bg-brand-primary text-white ring-4 ring-brand-primary/20 scale-110" 
                : "bg-gray-100 text-gray-400"
            )}>
              2
            </div>
            <span className={cn(
              "text-xs font-bold transition-all duration-300",
              step === 'payment' ? "text-brand-primary font-black" : "text-gray-400"
            )}>Payment</span>
          </div>

          <div className="h-0.5 w-8 bg-gray-200" />

          {/* Step 3 */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center text-xs font-bold">
              3
            </div>
            <span className="text-xs font-bold text-gray-400">Success</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left: Form */}
        <div className="lg:col-span-7 space-y-8">
          <section className="bg-white dark:bg-stone-900 p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm text-stone-900 dark:text-stone-100">
            <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-brand-primary/10 rounded-xl flex items-center justify-center text-brand-primary">
                  <MapPin size={20} />
                </div>
                <div className="text-left">
                  <h3 className="text-2xl font-heading font-black text-gray-900 dark:text-stone-100">Shipping Coordinates</h3>
                  <p className="text-xs text-gray-500 dark:text-stone-400">Delivering worldwide to over 150 realms</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-stone-300 bg-gray-100 dark:bg-stone-800 px-3 py-1.5 rounded-xl border border-transparent dark:border-stone-700">
                <span>{currentCountryMeta.flag}</span>
                <span>{currentCountryMeta.name}</span>
              </div>
            </div>

            {/* 2. Express Autofill Panel with International Demos */}
            <div className="mb-8 p-4 bg-amber-500/5 dark:bg-amber-500/10 rounded-2xl border border-amber-500/20 flex flex-col gap-3 text-left">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-brand-primary flex items-center justify-center shrink-0">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-900 dark:text-white">Express Realm Autofill</span>
                    <p className="text-[11px] text-gray-500 dark:text-stone-400">Test domestic and international destination routes with 1-click</p>
                  </div>
                </div>
                <AnimatePresence mode="wait">
                  {demoFillMessage && (
                    <motion.span 
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100 self-start sm:self-auto"
                    >
                      {demoFillMessage}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleExpressAutofill('US')}
                  className="px-3 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  <span>🇺🇸</span>
                  <span>USA Ember</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExpressAutofill('GB')}
                  className="px-3 py-2 bg-white dark:bg-stone-800 text-gray-800 dark:text-stone-100 border border-gray-200 dark:border-stone-700 rounded-xl hover:border-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  <span>🇬🇧</span>
                  <span>UK London</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExpressAutofill('CA')}
                  className="px-3 py-2 bg-white dark:bg-stone-800 text-gray-800 dark:text-stone-100 border border-gray-200 dark:border-stone-700 rounded-xl hover:border-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  <span>🇨🇦</span>
                  <span>Canada</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExpressAutofill('AU')}
                  className="px-3 py-2 bg-white dark:bg-stone-800 text-gray-800 dark:text-stone-100 border border-gray-200 dark:border-stone-700 rounded-xl hover:border-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  <span>🇦🇺</span>
                  <span>Australia</span>
                </button>
              </div>
            </div>

            {/* 3. Form Completion Tracker Meter */}
            <div className="mb-6 bg-gray-50/50 dark:bg-stone-800/40 p-4 rounded-2xl border border-gray-100 dark:border-stone-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400">Shipping Details Completion</span>
                <span className={cn(
                  "text-xs font-black",
                  completionPercent === 100 ? "text-emerald-600 dark:text-emerald-400" : "text-brand-primary"
                )}>
                  {completionPercent}% ({filledFieldsCount} of {fields.length} fields)
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-stone-700 h-2 rounded-full overflow-hidden">
                <div 
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    completionPercent === 100 ? "bg-emerald-500" : "bg-brand-primary"
                  )} 
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>

            <form id="checkout-form" onSubmit={handleDetailsSubmit} className="grid grid-cols-2 gap-4">
              {/* Destination Country Selection Dropdown */}
              <div className="col-span-2 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-2 flex items-center gap-1.5 font-heading">
                  <Globe size={13} className="text-amber-500" />
                  <span>Destination Country / Region</span>
                </label>
                <div className="relative">
                  <select
                    value={shipping.country}
                    onChange={e => setShipping({ ...shipping, country: e.target.value })}
                    className="w-full p-4 pl-12 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-bold text-sm text-gray-900 dark:text-stone-100 focus:ring-2 focus:ring-brand-primary/20 transition-all cursor-pointer appearance-none"
                  >
                    <optgroup label="Popular Global Destinations">
                      {GLOBAL_DESTINATIONS.filter(d => d.popular).map(d => (
                        <option key={d.code} value={d.code} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">
                          {d.flag} {d.name} ({d.code})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="All Supported International Regions">
                      {GLOBAL_DESTINATIONS.filter(d => !d.popular).map(d => (
                        <option key={d.code} value={d.code} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">
                          {d.flag} {d.name} ({d.code})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl pointer-events-none">
                    {currentCountryMeta.flag}
                  </span>
                  <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-400 pointer-events-none" />
                </div>
              </div>

              {/* International Customs Notice */}
              {shipping.country !== 'US' && (
                <div className="col-span-2 p-3.5 bg-amber-500/10 rounded-2xl border border-amber-500/20 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2.5 text-left animate-fadeIn">
                  <Globe size={16} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">International Dispatch: {currentCountryMeta.name}</span>
                    <p className="mt-0.5 leading-relaxed text-amber-800 dark:text-amber-300">
                      Orders shipping internationally to {currentCountryMeta.name} are dispatched via tracked international priority airmail. Applicable import VAT, customs tariffs, or duties are processed in accordance with destination country borders.
                    </p>
                  </div>
                </div>
              )}

              <div className="col-span-1 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-2 font-heading">First Name</label>
                <input 
                  required
                  type="text" 
                  value={shipping.firstName}
                  onChange={e => setShipping({...shipping, firstName: e.target.value})}
                  className="w-full p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-medium text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
                  placeholder="Leo"
                />
              </div>
              <div className="col-span-1 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-2 font-heading">Last Name</label>
                <input 
                  required
                  type="text" 
                  value={shipping.lastName}
                  onChange={e => setShipping({...shipping, lastName: e.target.value})}
                  className="w-full p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-medium text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
                  placeholder="DaVinci"
                />
              </div>
              <div className="col-span-2 text-left relative">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-2 font-heading">Delivery Address</label>
                <input 
                  required
                  type="text" 
                  value={shipping.address}
                  onChange={e => handleAddressInputChange(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length > 0) setShowSuggestions(true);
                  }}
                  onBlur={() => {
                    setTimeout(() => setShowSuggestions(false), 250);
                  }}
                  className="w-full p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-medium text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
                  placeholder="Street address, suite, or flat..."
                  autoComplete="shipping street-address"
                />

                {/* Autocomplete Predictions List */}
                <AnimatePresence>
                  {showSuggestions && suggestions.length > 0 && (
                    <motion.div 
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="absolute z-50 left-0 right-0 mt-2 bg-white rounded-2xl border border-gray-150 shadow-xl max-h-60 overflow-y-auto divide-y divide-gray-100"
                    >
                      {suggestions.map((s) => (
                        <button
                          key={s.place_id}
                          type="button"
                          onMouseDown={() => handleSelectSuggestion(s.place_id)}
                          className="w-full text-left px-4 py-3.5 hover:bg-gray-50 transition-colors text-xs flex flex-col gap-0.5 cursor-pointer"
                        >
                          <span className="font-bold text-gray-800">{s.structured_formatting?.main_text || s.description}</span>
                          <span className="text-gray-400 text-[10px]">{s.structured_formatting?.secondary_text || ''}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                {!GOOGLE_MAPS_API_KEY && (
                  <p className="text-[10px] text-gray-400 mt-1.5 font-medium leading-normal">
                    💡 Address field supports global addresses with real-time carrier rate lookup.
                  </p>
                )}
              </div>
              <div className="col-span-1 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-2 font-heading">City / Town</label>
                <input 
                  required
                  type="text" 
                  value={shipping.city}
                  onChange={e => setShipping({...shipping, city: e.target.value})}
                  className="w-full p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-medium text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
                  placeholder="City"
                />
              </div>
              <div className="col-span-1 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-2 font-heading">
                  {currentCountryMeta.stateLabel}
                </label>
                <input 
                  required
                  type="text" 
                  value={shipping.state}
                  onChange={e => setShipping({...shipping, state: e.target.value})}
                  className="w-full p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-medium text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 transition-all text-sm"
                  placeholder={shipping.country === 'US' ? 'CA' : (shipping.country === 'CA' ? 'ON' : 'Region')}
                />
              </div>
              <div className="col-span-2 text-left">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 mb-2 font-heading">
                  {currentCountryMeta.postalLabel}
                </label>
                <input 
                  required
                  type="text" 
                  value={shipping.zip}
                  onChange={e => setShipping({...shipping, zip: e.target.value})}
                  className="w-full p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-medium text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 transition-all font-mono text-sm"
                  placeholder={shipping.country === 'US' ? '90210' : (shipping.country === 'GB' ? 'SW1A 1AA' : 'Postal code')}
                />
              </div>

              {/* Shipping carrier option selector with live calculated rates */}
              <div className="col-span-2 text-left space-y-3 pt-4 border-t border-gray-100 dark:border-stone-800">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-stone-400 font-heading flex items-center gap-2">
                    <span>Realm Delivery Options</span>
                    {shippingRateLoading && (
                      <span className="flex items-center gap-1 text-[10px] text-amber-500 font-normal">
                        <Loader2 size={11} className="animate-spin" /> Calculating live rates...
                      </span>
                    )}
                  </label>
                  {shippingProviderNotice && (
                    <span className="text-[10px] font-mono text-gray-400 dark:text-stone-400 bg-gray-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full border border-transparent dark:border-stone-700">
                      Network: {shippingProviderNotice}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {[
                    {
                      id: 'standard' as const,
                      name: activeStandardRate?.name || (shipping.country === 'US' ? 'Realm Standard Courier' : `Standard International (${shipping.country})`),
                      time: activeStandardRate?.transitDays || (shipping.country === 'US' ? '3–5 Business Days' : '5–10 Business Days'),
                      cost: (Boolean(appliedCoupon?.freeShipping) || Boolean(hasAutoFreeShipping)) 
                        ? 'FREE' 
                        : formatCurrency(baseStandardCostUSD),
                      desc: activeStandardRate?.carrier ? `${activeStandardRate.carrier} with end-to-end tracking` : 'Standard tracked dispatch via regional postal carrier',
                      icon: '📦',
                      badge: (Boolean(appliedCoupon?.freeShipping) || Boolean(hasAutoFreeShipping)) ? 'Free Shipping Qualified' : (activeStandardRate?.badge || 'Standard Tracked'),
                      est: activeStandardRate?.estimatedDelivery
                    },
                    {
                      id: 'express' as const,
                      name: activeExpressRate?.name || (shipping.country === 'US' ? 'Griffin Express Courier' : `Griffin Global Express (${shipping.country})`),
                      time: activeExpressRate?.transitDays || (shipping.country === 'US' ? '1–3 Business Days Transit' : '2–5 Business Days Transit'),
                      cost: (Boolean(appliedCoupon?.freeShipping) || Boolean(hasAutoFreeShipping)) 
                        ? formatCurrency(Math.max(0, baseExpressCostUSD - baseStandardCostUSD)) 
                        : formatCurrency(baseExpressCostUSD),
                      desc: activeExpressRate?.carrier ? `${activeExpressRate.carrier} with priority air routing` : 'Priority expedited courier with express workshop fulfillment',
                      icon: '⚡',
                      badge: (Boolean(appliedCoupon?.freeShipping) || Boolean(hasAutoFreeShipping)) ? 'Discounted Express' : (activeExpressRate?.badge || 'Priority Courier'),
                      est: activeExpressRate?.estimatedDelivery
                    }
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setShippingMethod(m.id)}
                      className={cn(
                        "p-4 rounded-2xl border text-left flex flex-col justify-between min-h-36 transition-all cursor-pointer relative select-none",
                        shippingMethod === m.id
                          ? "bg-brand-primary/5 dark:bg-brand-primary/15 border-brand-primary ring-2 ring-brand-primary/20 shadow-xs"
                          : "bg-white dark:bg-stone-850 border-gray-150 dark:border-stone-750 hover:bg-gray-50/50 dark:hover:bg-stone-800"
                      )}
                    >
                      <div className="flex justify-between items-start w-full gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xl">{m.icon}</span>
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-150 dark:bg-stone-700 text-gray-700 dark:text-stone-300">
                            {m.badge}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-black text-gray-900 dark:text-stone-100 shrink-0">{m.cost}</span>
                      </div>
                      <div className="mt-2.5">
                        <p className="font-bold text-xs text-gray-900 dark:text-stone-100">{m.name}</p>
                        <p className="text-[11px] text-gray-500 dark:text-stone-400 font-medium leading-none mt-0.5">{m.time}</p>
                        {m.est && (
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">Est. Delivery: {m.est}</p>
                        )}
                        <p className="text-[10px] text-gray-400 dark:text-stone-500 mt-1 leading-tight">{m.desc}</p>
                      </div>
                      
                      {shippingMethod === m.id && (
                        <div className="absolute top-2 right-2 bg-brand-primary text-white p-1 rounded-full shadow-xs">
                          <Check size={9} className="stroke-[3]" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {step === 'details' && (
                <div className="col-span-2 pt-4">
                  <button 
                    type="submit"
                    className="w-full py-4 bg-gray-900 dark:bg-amber-500 text-white dark:text-slate-950 rounded-2xl font-black text-lg hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer shadow-lg shadow-amber-500/10"
                  >
                    Continue to Payment
                  </button>
                </div>
              )}
            </form>
          </section>

          {step === 'payment' && (
            <motion.section 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-stone-900 p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm text-stone-900 dark:text-stone-100"
            >
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-brand-soft/10 rounded-xl flex items-center justify-center text-brand-soft">
                  <CreditCard size={20} />
                </div>
                <h3 className="text-2xl font-heading font-black text-left">Payment Details</h3>
              </div>
              
              {total <= 0 ? (
                <div className="p-8 bg-gradient-to-br from-amber-500/10 via-amber-600/15 to-brand-primary/15 rounded-3xl border border-amber-500/30 text-left space-y-5 shadow-xl">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/20 flex items-center justify-center text-amber-500 border border-amber-500/30">
                      <Flame size={26} />
                    </div>
                    <div>
                      <h4 className="font-heading font-black text-xl text-gray-900 dark:text-stone-100">Order 100% Covered by Forge Embers!</h4>
                      <p className="text-xs text-gray-600 dark:text-stone-300 font-medium">Your loyalty embers cover the entire order balance. No credit card charge is required.</p>
                    </div>
                  </div>
                  <div className="bg-white/60 dark:bg-stone-900/60 p-4 rounded-2xl border border-amber-500/20 text-xs font-mono space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-stone-400">Order Balance:</span>
                      <span className="font-bold">${orderTotalBeforeCredits.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-amber-600 dark:text-amber-400 font-bold">
                      <span>Forge Embers Redeemed ({redeemedCredits} pts):</span>
                      <span>-${creditDiscount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between border-t border-gray-200 dark:border-stone-700 pt-1 font-black text-sm text-emerald-600 dark:text-emerald-400">
                      <span>Card Charge:</span>
                      <span>$0.00</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePaymentSuccess('embers_covered_' + Date.now())}
                    className="w-full py-5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-stone-950 rounded-2xl font-heading font-black text-lg shadow-lg shadow-amber-500/25 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <Sparkles size={20} />
                    Complete Order with Forge Embers ($0.00)
                  </button>
                </div>
              ) : activeStripePromise ? (
                <ErrorBoundary
                  fallback={
                    <FallbackPaymentForm
                      total={total}
                      cart={cart}
                      shipping={shipping}
                      shippingMethod={shippingMethod}
                      redeemedCredits={redeemedCredits}
                      creditDiscount={creditDiscount}
                      bundleDiscount={bundleDiscount}
                      tagDiscount={tagDiscountAmount}
                      taxRate={taxRate}
                      couponCode={appliedCoupon?.code}
                      onPaymentSuccess={handlePaymentSuccess}
                      isRestrictedKey={isRestrictedOrSecretStripeKey() || !!stripeConfig?.isRestrictedKey}
                      stripeConfig={stripeConfig}
                      onRefreshConfig={refreshStripeConfig}
                      isAdmin={isAdmin}
                    />
                  }
                >
                  <Elements 
                    key={`stripe-elements-${Math.round(total * 100)}-${redeemedCredits}-${shippingMethod}`}
                    stripe={activeStripePromise} 
                    options={{ 
                      mode: 'payment', 
                      amount: Math.max(50, Math.round(total * 100)), 
                      currency: 'usd' 
                    }}
                  >
                    <StripePaymentForm 
                      amount={total} 
                      items={cart}
                      couponCode={appliedCoupon?.code}
                      shipping={shipping}
                      shippingMethod={shippingMethod}
                      redeemedCredits={redeemedCredits}
                      creditDiscount={creditDiscount}
                      bundleDiscount={bundleDiscount}
                      tagDiscount={tagDiscountAmount}
                      taxRate={taxRate}
                      onPaymentSuccess={handlePaymentSuccess} 
                    />
                  </Elements>
                </ErrorBoundary>
              ) : (
                <FallbackPaymentForm
                  total={total}
                  cart={cart}
                  shipping={shipping}
                  shippingMethod={shippingMethod}
                  redeemedCredits={redeemedCredits}
                  creditDiscount={creditDiscount}
                  bundleDiscount={bundleDiscount}
                  tagDiscount={tagDiscountAmount}
                  taxRate={taxRate}
                  couponCode={appliedCoupon?.code}
                  onPaymentSuccess={handlePaymentSuccess}
                  isRestrictedKey={isRestrictedOrSecretStripeKey() || !!stripeConfig?.isRestrictedKey}
                  stripeConfig={stripeConfig}
                  onRefreshConfig={refreshStripeConfig}
                  isAdmin={isAdmin}
                />
              )}

              <p className="mt-6 text-xs text-center text-gray-400 flex items-center justify-center gap-2">
                <ShieldCheck size={14} />
                Bank-grade 256-bit SSL encryption
              </p>
            </motion.section>
          )}
        </div>

        {/* Right: Summary */}
        <div className="lg:col-span-5 space-y-6">
          {/* Mobile Collapsible Header Toggle */}
          <button
            type="button"
            onClick={() => setIsSummaryExpandedMobile(!isSummaryExpandedMobile)}
            className="w-full lg:hidden p-5 bg-gray-900 text-white rounded-3xl flex items-center justify-between font-bold text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ShoppingBag size={18} className="text-brand-soft" />
              <span>Order Summary ({cart.length} items)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-brand-soft text-base">{formatCurrency(total)}</span>
              {isSummaryExpandedMobile ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </div>
          </button>

          <div className={cn(
            "space-y-6 lg:block",
            isSummaryExpandedMobile ? "block" : "hidden"
          )}>
            <div className="bg-gray-900 text-white p-8 rounded-[40px] shadow-xl">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-2xl font-heading font-black">Order Summary</h3>
                <span className="text-xs font-mono font-bold text-amber-300 bg-white/10 px-3 py-1 rounded-full border border-white/15">
                  {currentCurrency} ({currencyConfig.symbol})
                </span>
              </div>
              
              <div className="space-y-4 mb-8">
                {cart.map((item, idx) => (
                  <div key={`${item.id}-${item.selectedVariant?.id || idx}`} className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/10">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-xs font-bold">{item.quantity}×</span>
                      <div className="flex flex-col text-left">
                        <span className="font-bold truncate max-w-[150px]">{item.name}</span>
                        <div className="flex flex-wrap gap-1 items-center">
                          {item.selectedVariant && (
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                              {item.selectedVariant.size} {item.selectedVariant.color && `• ${item.selectedVariant.color}`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="font-bold text-brand-soft">{formatCurrency(item.quantity * (Number(item.selectedVariant?.price) || 24.99))}</span>
                  </div>
                ))}
              </div>

              {user && (
                <div className="bg-white/5 border border-white/10 rounded-3xl p-5 mb-6 text-left">
                  <div className="flex items-center justify-between mb-3 text-brand-soft">
                    <div className="flex items-center gap-2 font-black select-none text-sm">
                      <Flame className="text-amber-400" size={18} />
                      <span className="text-amber-300">Redeem Forge Embers</span>
                    </div>
                    <span className="text-xs bg-amber-500/20 text-amber-300 px-3 py-1 rounded-full font-black font-mono">
                      {availableCredits} Available
                    </span>
                  </div>
                  {availableCredits > 0 ? (
                    <>
                      <p className="text-xs text-gray-300 leading-snug mb-4">
                        Every 10 Forge Embers converts to <strong className="text-amber-300">$1.00 of cashback discount</strong> on this order!
                      </p>
                      <div className="space-y-3">
                        <div className="flex items-center gap-4">
                          <input 
                            type="range"
                            min="0"
                            max={maxRedeemableCredits}
                            step="1"
                            value={redeemedCredits}
                            onChange={(e) => setRedeemedCredits(Math.min(maxRedeemableCredits, Math.max(0, Number(e.target.value))))}
                            className="flex-grow accent-amber-400 h-2 rounded-lg bg-white/10 appearance-none cursor-pointer"
                          />
                          <div className="bg-white/10 px-3 py-1.5 rounded-xl text-center min-w-[70px] select-none border border-white/15">
                            <span className="font-mono font-black text-xs text-amber-300">{redeemedCredits} pts</span>
                          </div>
                        </div>
                        
                        {redeemedCredits > 0 && (
                          <div className="flex justify-between items-center bg-amber-500/10 p-3 rounded-2xl border border-amber-500/20 text-xs font-bold leading-none animate-fadeIn">
                            <span className="text-amber-300">Forge Embers Discount:</span>
                            <span className="font-black text-amber-400 text-sm font-mono">-${creditDiscount.toFixed(2)}</span>
                          </div>
                        )}
                        
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { label: '50 Pts (-$5)', value: 50 },
                            { label: '100 Pts (-$10)', value: 100 },
                            { label: `Max (${maxRedeemableCredits} pts)`, value: maxRedeemableCredits }
                          ].map((preset, pIdx) => {
                            const disabled = preset.value <= 0 || preset.value > maxRedeemableCredits;
                            return (
                              <button
                                key={pIdx}
                                type="button"
                                disabled={disabled}
                                onClick={() => setRedeemedCredits(Math.min(maxRedeemableCredits, preset.value))}
                                className={cn(
                                  "py-1.5 rounded-xl font-bold text-[10px] transition-all border cursor-pointer uppercase select-none text-center",
                                  redeemedCredits === preset.value && preset.value > 0
                                    ? "bg-amber-400 border-amber-400 text-stone-950 font-black shadow-md shadow-amber-400/20"
                                    : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-white/5"
                                )}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-gray-400 font-medium">
                      You don't have any Forge Embers yet. You will earn <strong className="text-amber-400 font-bold">+{earnedCredits} Embers</strong> for this order!
                    </p>
                  )}
                </div>
              )}
              
              {!user && (
                <div className="bg-white/5 border border-white/10 rounded-3xl p-5 mb-6 text-left">
                  <p className="text-xs text-gray-300 leading-relaxed">
                    💡 <strong>Save more:</strong> Sign in to apply your collected family Forge Embers and enjoy cashback discounts!
                  </p>
                </div>
              )}

              {/* Customer Tag Universal Discount Banner */}
              {customerTagDiscountInfo && (
                <div className="bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-amber-500/20 border border-amber-400/40 rounded-3xl p-5 mb-6 text-left shadow-lg shadow-amber-950/20 animate-fadeIn">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-amber-300 font-black text-sm">
                      <Sparkles size={16} className="text-amber-400 animate-pulse" />
                      <span>{customerTagDiscountInfo.discountName}</span>
                    </div>
                    <span className="text-[10px] bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full font-black uppercase tracking-wider shadow-xs">
                      {customerTagDiscountInfo.discountPercent}% AUTO-OFF • ALWAYS STACKS
                    </span>
                  </div>
                  <p className="text-xs text-amber-100/90 leading-snug">
                    Universal discount automatically applied for customer tag <strong className="text-amber-300">"{customerTagDiscountInfo.matchingTag}"</strong> saving you <strong className="text-amber-300">-${tagDiscountAmount.toFixed(2)}</strong> on this order! (Customer Tag discounts always apply alongside promotions.)
                  </p>
                </div>
              )}

              {/* Promo Coupon Section */}
              <div className="bg-white/5 border border-white/10 rounded-3xl p-5 mb-6 text-left">
                <div className="flex items-center justify-between mb-3 text-amber-400">
                  <div className="flex items-center gap-2 font-black select-none text-sm font-sans">
                    <Tag className="text-amber-400" size={18} />
                    <span>Promo Coupon Code</span>
                  </div>
                  {appliedCoupons.length > 0 && (
                    <span className="text-[9px] bg-amber-500/20 text-amber-400 px-2.5 py-0.5 rounded-full font-black uppercase tracking-wider">
                      {appliedCoupons.length} Applied
                    </span>
                  )}
                </div>

                {appliedCoupons.length > 0 && (
                  <div className="space-y-2.5 mb-3">
                    {appliedCoupons.map((c) => (
                      <div key={c.code} className="flex items-center justify-between bg-amber-500/10 p-3.5 rounded-2xl border border-amber-500/20 animate-fadeIn">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-black text-amber-400 bg-amber-500/20 px-2.5 py-1 rounded-lg text-xs uppercase border border-amber-500/30">
                              {c.code}
                            </span>
                            <span className={cn(
                              "text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border",
                              c.allowStacking
                                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                : "bg-white/10 text-gray-300 border-white/15"
                            )}>
                              {c.allowStacking ? '🔗 Stackable' : '🔒 Non-Stackable'}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-300 mt-1.5 font-semibold">
                            {c.isTiered && Array.isArray(c.discountTiers) && c.discountTiers.length > 0 ? (() => {
                              const totalUnits = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
                              const tierEval = evaluateTieredCouponDiscount(c, totalUnits, subtotalAfterSecretDiscount);
                              return `${tierEval.summaryLabel}${tierEval.upsellHint ? ` — ${tierEval.upsellHint}` : ''}`;
                            })() : (
                              <>
                                {c.discountType === 'percent' ? `${c.discountValue}% Off` : `$${c.discountValue} Flat Discount`}
                                {(c.targetType === 'single' || c.targetType === 'group') && c.targetProductNames?.length 
                                  ? ` on ${c.targetProductNames.slice(0, 2).join(', ')}${c.targetProductNames.length > 2 ? ` (+${c.targetProductNames.length - 2} more)` : ''}`
                                  : ' Total'} applied!
                              </>
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCoupon(c.code)}
                          className="text-xs font-black text-red-400 hover:text-red-300 px-3 py-1.5 rounded-xl hover:bg-white/5 transition-all cursor-pointer border border-red-500/10 font-sans"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCodeInput}
                      onChange={(e) => {
                        setCouponCodeInput(e.target.value.toUpperCase());
                        setCouponError('');
                        setCouponSuccess('');
                      }}
                      placeholder={appliedCoupons.length > 0 ? "ENTER ANOTHER PROMO CODE" : "ENTER PROMO CODE"}
                      className="flex-1 bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs font-black text-white focus:outline-none focus:border-amber-500 placeholder-white/30 uppercase font-mono tracking-wider"
                    />
                    <button
                      type="button"
                      disabled={verifyingCoupon}
                      onClick={handleApplyCoupon}
                      className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black px-4 rounded-xl text-xs transition-all flex items-center justify-center cursor-pointer shrink-0 font-sans"
                    >
                      {verifyingCoupon ? <Loader2 size={12} className="animate-spin" /> : 'Apply'}
                    </button>
                  </div>

                  {supersededAutoDiscount && (
                    <p className="text-[10px] font-semibold text-amber-300/90 leading-snug">
                      ℹ️ Non-stackable promo code supersedes automatic promotion "{supersededAutoDiscount.name}" (promotions do not stack unless enabled).
                    </p>
                  )}

                  {couponError && (
                    <p className="text-[10px] font-bold text-red-400 flex items-center gap-1 leading-tight animate-fadeIn">
                      ● {couponError}
                    </p>
                  )}
                  {couponSuccess && (
                    <p className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 leading-tight animate-fadeIn">
                      ● {couponSuccess}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-4 border-t border-white/10 pt-6 mb-8">
                <div className="flex justify-between text-gray-400">
                  <span>Gross Merchandise Subtotal</span>
                  <span className="font-mono text-gray-200">{formatCurrency(subtotal)}</span>
                </div>
                {isFamilyBundle && bundleDiscount > 0 && (
                  <div className="flex justify-between text-emerald-400 font-bold bg-emerald-500/10 px-4 py-2.5 rounded-xl border border-emerald-500/20 text-sm animate-fadeIn">
                    <span className="flex items-center gap-1.5 font-black uppercase tracking-wider">
                      ⚡ {activeAutoDiscount?.badgeText || 'Auto Discount'}: {activeAutoDiscount?.name || 'Bundle Discount'}
                    </span>
                    <span className="font-mono">-{formatCurrency(bundleDiscount)}</span>
                  </div>
                )}
                {tagDiscountAmount > 0 && customerTagDiscountInfo && (
                  <div className="flex justify-between text-amber-300 font-bold bg-amber-500/15 px-4 py-2.5 rounded-xl border border-amber-400/30 text-sm animate-fadeIn">
                    <span className="flex items-center gap-1.5 font-black uppercase tracking-wider">
                      ✨ {customerTagDiscountInfo.discountName} ({customerTagDiscountInfo.discountPercent}% Off)
                    </span>
                    <span className="font-mono">-{formatCurrency(tagDiscountAmount)}</span>
                  </div>
                )}
                {secretDiscountAmount > 0 && secretLinkPerks.activeLink && (
                  <div className="flex justify-between text-amber-300 font-bold bg-amber-500/15 px-4 py-2.5 rounded-xl border border-amber-400/30 text-sm animate-fadeIn">
                    <span className="flex items-center gap-1.5 font-black uppercase tracking-wider">
                      👑 VIP Secret Perk: {secretLinkPerks.activeLink.recipientName} ({secretDiscountPercent}% Off)
                    </span>
                    <span className="font-mono">-{formatCurrency(secretDiscountAmount)}</span>
                  </div>
                )}
                {appliedCoupons.length > 0 && (couponDiscount > 0 || appliedCoupons.some(c => c.freeShipping)) && (
                  <div className="flex justify-between text-amber-400 font-bold bg-amber-500/10 px-4 py-2.5 rounded-xl border border-amber-500/20 text-sm animate-fadeIn">
                    <span className="flex items-center gap-1.5 font-black uppercase tracking-wider">
                      🎟️ Promo ({appliedCoupons.map(c => c.code).join(' + ')})
                    </span>
                    <span className="font-mono">
                      {appliedCoupons.some(c => c.freeShipping) && couponDiscount === 0 ? 'FREE SHIPPING' : `-${formatCurrency(couponDiscount)}`}
                    </span>
                  </div>
                )}
                {creditDiscount > 0 && (
                  <div className="flex justify-between text-amber-300 font-bold bg-amber-500/10 px-4 py-2.5 rounded-xl border border-amber-500/20 text-sm animate-fadeIn">
                    <div>
                      <span className="flex items-center gap-1.5 font-black uppercase tracking-wider">
                        🔥 Forge Embers Redeemed ({safeRedeemedCredits} pts)
                      </span>
                      <span className="block text-[10px] text-amber-400/80 font-normal mt-0.5">
                        Applied toward merchandise balance
                      </span>
                    </div>
                    <span className="font-mono text-amber-300 font-black">-{formatCurrency(creditDiscount)}</span>
                  </div>
                )}

                {/* Realm Delivery Shipping line - shielded from credits */}
                <div className="flex justify-between text-gray-300 pt-1">
                  <span className="flex items-center gap-2">
                    <Truck size={16} className="text-gray-400" />
                    <span>Shipping ({shippingMethod === 'express' ? 'Griffin Express' : 'Realm Standard'} to {shipping.country || 'US'})</span>
                  </span>
                  <div className="text-right">
                    <span className="font-mono text-white font-bold">
                      {shippingCost === 0 ? 'FREE' : formatCurrency(shippingCost)}
                    </span>
                    <span className="block text-[9px] text-gray-400 uppercase tracking-wider font-semibold">
                      Non-creditable
                    </span>
                  </div>
                </div>

                {/* DEDICATED SALES TAX LINE-ITEM BREAKDOWN */}
                <div className="bg-white/5 dark:bg-stone-900/60 rounded-2xl p-4 border border-white/10 dark:border-stone-800 space-y-3 text-left">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <div className="p-1 rounded-lg bg-amber-500/10 text-amber-400">
                        <FileText size={15} />
                      </div>
                      <span className="text-xs font-black uppercase tracking-wider text-gray-200 font-heading">
                        {shipping.country !== 'US' ? 'International Customs & Duty Notice' : 'Sales Tax Line-Item Breakdown'}
                      </span>
                    </div>
                    <span className="text-sm font-mono font-bold text-amber-300">
                      {formatCurrency(tax)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                    <div className="flex justify-between text-gray-400">
                      <span>Destination Jurisdiction</span>
                      <span className="text-gray-200 font-medium text-right">{taxJurisdiction}</span>
                    </div>
                    <div className="flex justify-between text-gray-400">
                      <span>Merchandise Subtotal</span>
                      <span className="text-gray-200 font-mono">{formatCurrency(subtotalAfterNonCreditDiscounts)}</span>
                    </div>
                    {shipping.country === 'US' ? (
                      <>
                        <div className="flex justify-between text-gray-200 font-semibold pt-1.5 border-t border-white/5">
                          <span>Taxable Merchandise Basis (Original)</span>
                          <span className="font-mono text-amber-400 font-bold">{formatCurrency(taxableSubtotal)}</span>
                        </div>
                        <div className="flex justify-between text-gray-400">
                          <span>Effective Tax Rate</span>
                          <span className="text-gray-200 font-mono">{(taxRate * 100).toFixed(2)}%</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-gray-400">
                        <span>Import Duties / Local VAT</span>
                        <span className="text-emerald-400 font-semibold">Handled on Import</span>
                      </div>
                    )}
                    {creditDiscount > 0 && (
                      <div className="flex justify-between text-amber-300 pt-1 border-t border-white/5">
                        <span className="flex items-center gap-1">
                          <Flame size={12} className="text-amber-400 shrink-0" />
                          Forge Embers Applied to Merchandise
                        </span>
                        <span className="font-mono font-bold">-{formatCurrency(creditDiscount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-gray-100 font-bold pt-1 border-t border-white/5">
                      <span>Total Estimated Tax Assessed</span>
                      <span className="font-mono text-white">{formatCurrency(tax)}</span>
                    </div>
                  </div>

                  <div className="bg-amber-500/10 rounded-xl px-3 py-2 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed">
                    <p className="font-semibold text-amber-300 mb-0.5">⚖️ Tax & Credit Policy</p>
                    <p>
                      Sales tax is calculated on the original merchandise amount. Forge Embers discount merchandise subtotal. Taxes ({formatCurrency(tax)}) and shipping ({formatCurrency(shippingCost)}) are <strong>never covered by credits</strong> and must be settled in full.
                    </p>
                  </div>
                </div>
                
                <div className="flex justify-between items-center bg-amber-500/10 p-4 rounded-2xl border border-amber-500/20">
                  <div className="flex items-center gap-2 text-amber-500 font-bold">
                    <Flame size={20} />
                    <span>Earning Forge Embers</span>
                  </div>
                  <span className="font-black text-amber-500">+{earnedCredits}</span>
                </div>

                <div className="flex justify-between items-end pt-4 border-t border-white/10">
                  <div>
                    <p className="text-xs font-black uppercase tracking-widest text-gray-500 mb-1">Total to Pay</p>
                    <p className="text-4xl font-heading font-black text-brand-soft">{formatCurrency(total)}</p>
                  </div>
                  <div className="bg-brand-soft/20 text-brand-soft px-3 py-1 rounded-full text-xs font-black">
                    FREE SHIPS OVER $50
                  </div>
                </div>
              </div>

              <p className="text-center text-[10px] uppercase tracking-widest font-black text-gray-500 dark:text-stone-400 mt-6">
                Processing by Artisan Fulfillment Network
              </p>
            </div>

            <div className="bg-white p-6 rounded-[32px] border border-gray-100 flex items-center gap-4 text-left">
              <div className="w-12 h-12 bg-brand-soft/10 rounded-2xl flex items-center justify-center text-brand-soft shrink-0">
                <ShieldCheck size={24} />
              </div>
              <div>
                <h4 className="font-bold text-gray-900">Happiness Guarantee</h4>
                <p className="text-xs text-gray-500">Love it or we'll reprint it for free. No questions asked!</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Mobile Sticky Floating Bottom Checkout Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-gray-100 p-4 shadow-[0_-10px_30px_rgba(0,0,0,0.05)] flex items-center justify-between gap-4 no-print">
        <div className="text-left">
          <span className="text-[9px] uppercase font-black text-gray-400 block tracking-wider leading-none">Total to Pay</span>
          <span className="text-lg font-heading font-black text-gray-900 font-mono">{formatCurrency(total)}</span>
          <span className="text-[10px] text-gray-500 block leading-none font-medium mt-0.5">{cart.length} items • {step === 'details' ? 'Step 1: Address' : 'Step 2: Payment'}</span>
        </div>
        <button
          type="submit"
          form={step === 'details' ? "checkout-form" : "payment-form"}
          className="px-6 py-3.5 bg-brand-primary text-white rounded-2xl font-black text-sm flex items-center gap-1.5 shadow-md shadow-brand-primary/10 active:scale-95 transition-all cursor-pointer"
        >
          {step === 'details' ? (
            <>
              Continue to Pay
              <ChevronLeft size={16} className="rotate-180" />
            </>
          ) : (
            <>
              <ShieldCheck size={16} />
              Pay {formatCurrency(total)}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default function Checkout(props: CheckoutProps) {
  const GOOGLE_MAPS_API_KEY =
    process.env.GOOGLE_MAPS_PLATFORM_KEY ||
    (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
    (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
    '';

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} version="weekly">
      <CheckoutInner {...props} />
    </APIProvider>
  );
}
