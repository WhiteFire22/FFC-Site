/**
 * Copyright 2026 Google LLC
 * Admin Lead Capture Automatic Promo Code & Email Management Dashboard
 */

import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Send, 
  Tag, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  Copy, 
  Check, 
  RefreshCw, 
  Eye, 
  Monitor, 
  Smartphone, 
  ShieldCheck, 
  Zap, 
  Settings, 
  Gift, 
  ArrowRight, 
  Sliders, 
  ExternalLink,
  Flame,
  CheckCheck,
  Percent,
  Clock,
  RotateCcw
} from 'lucide-react';
import { 
  LeadCaptureAutomationSettings, 
  DEFAULT_LEAD_CAPTURE_SETTINGS, 
  fetchLeadCaptureSettings, 
  saveLeadCaptureSettings,
  buildWelcomeEmailHtml
} from '../lib/leadCaptureAutomation';
import { DEFAULT_FORGE_COUPONS } from '../data/defaultCoupons';
import { DEFAULT_ONE_TIME_CAMPAIGNS, loadOneTimeCampaignsFromFirestore, OneTimeCodeCampaign } from '../lib/oneTimeDiscountCodes';
import { db, getAuthHeaders } from '../lib/firebase';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';

interface AdminLeadCaptureAutomationProps {
  onNavigateToCoupons?: () => void;
  adminEmail?: string;
}

export default function AdminLeadCaptureAutomation({
  onNavigateToCoupons,
  adminEmail = 'master@fantasyforge.com'
}: AdminLeadCaptureAutomationProps) {
  const [settings, setSettings] = useState<LeadCaptureAutomationSettings>(DEFAULT_LEAD_CAPTURE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // SMTP Status
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);
  const [smtpUser, setSmtpUser] = useState<string | null>(null);

  // Test Email State
  const [testEmailAddress, setTestEmailAddress] = useState(adminEmail);
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ success: boolean; message: string } | null>(null);

  // Preview Mode
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [copiedCode, setCopiedCode] = useState(false);

  // Dispatches History
  const [dispatches, setDispatches] = useState<any[]>([]);
  const [loadingDispatches, setLoadingDispatches] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  // Available Store Coupons
  const [storeCoupons, setStoreCoupons] = useState<string[]>(['FORGE15', 'FORGE10', 'COZYWELCOME', 'GUILDEMBER15']);
  const [isCouponActiveInStore, setIsCouponActiveInStore] = useState<boolean>(true);
  const [oneTimeCampaigns, setOneTimeCampaigns] = useState<OneTimeCodeCampaign[]>(DEFAULT_ONE_TIME_CAMPAIGNS);

  // Load Settings & SMTP info on mount
  useEffect(() => {
    loadSettings();
    loadDispatches();
    checkStoreCoupons();
    loadOneTimeCampaignsFromFirestore().then(setOneTimeCampaigns).catch(() => {});
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      // 1. Try server endpoint
      const res = await fetch('/api/lead-capture-settings');
      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setSettings({ ...DEFAULT_LEAD_CAPTURE_SETTINGS, ...data.settings });
        }
        setSmtpConfigured(Boolean(data.smtpConfigured));
        setSmtpUser(data.smtpUser || null);
      } else {
        // Fallback to Firestore / Local
        const local = await fetchLeadCaptureSettings();
        setSettings(local);
      }
    } catch {
      const local = await fetchLeadCaptureSettings();
      setSettings(local);
    } finally {
      setLoading(false);
    }
  };

  const loadDispatches = async () => {
    setLoadingDispatches(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/lead-capture-dispatches', { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.dispatches)) {
          setDispatches(data.dispatches);
          setLoadingDispatches(false);
          return;
        }
      }

      // Fallback: Query Firestore newsletter_subscribers directly
      const snap = await getDocs(collection(db, 'newsletter_subscribers'));
      const list = snap.docs.map(d => {
        const data = d.data();
        let ts = Date.now();
        if (data.createdAt?.seconds) ts = data.createdAt.seconds * 1000;
        return {
          id: d.id,
          email: data.email,
          displayName: data.displayName || 'Adventurer',
          source: data.source || 'Website Lead Capture',
          offerCode: data.offerCode || 'FORGE15',
          welcomeEmailSent: Boolean(data.welcomeEmailSent),
          welcomeEmailSentAt: data.welcomeEmailSentAt ? new Date(data.welcomeEmailSentAt.seconds * 1000).toISOString() : null,
          simulated: Boolean(data.welcomeEmailSimulated),
          messageId: data.welcomeEmailMessageId || null,
          timestamp: ts
        };
      }).sort((a, b) => b.timestamp - a.timestamp).slice(0, 30);
      setDispatches(list);
    } catch (e) {
      console.warn("Could not load dispatches:", e);
    } finally {
      setLoadingDispatches(false);
    }
  };

  const checkStoreCoupons = async () => {
    try {
      const codes = new Set<string>();
      DEFAULT_FORGE_COUPONS.forEach(c => codes.add(c.code.toUpperCase()));

      // Read Firestore custom coupons
      try {
        const snap = await getDocs(collection(db, 'coupons'));
        snap.docs.forEach(d => {
          const c = d.data();
          if (c.code) codes.add(c.code.toUpperCase());
        });
      } catch {}

      setStoreCoupons(Array.from(codes));
    } catch {}
  };

  // Check if current promo code is active in coupons
  useEffect(() => {
    const code = (settings.promoCode || '').trim().toUpperCase();
    setIsCouponActiveInStore(storeCoupons.includes(code));
  }, [settings.promoCode, storeCoupons]);

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const success = await saveLeadCaptureSettings(settings);
      if (success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      } else {
        setSaveError('Failed to synchronize with server.');
      }
    } catch (err: any) {
      setSaveError(err.message || 'Error saving settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailAddress || !testEmailAddress.includes('@')) {
      setTestFeedback({
        success: false,
        message: 'Please enter a valid email address for testing.'
      });
      return;
    }
    setSendingTest(true);
    setTestFeedback(null);

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/test-lead-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          testEmail: testEmailAddress.trim().toLowerCase(),
          promoCode: settings.promoCode,
          name: 'Guild Admin'
        })
      });

      const data = await res.json();
      if (data.success) {
        setTestFeedback({
          success: true,
          message: data.message || `Test email successfully dispatched to ${testEmailAddress}!`
        });
        loadDispatches();
      } else {
        setTestFeedback({
          success: false,
          message: data.error || 'Failed to dispatch test email.'
        });
      }
    } catch (err: any) {
      setTestFeedback({
        success: false,
        message: err.message || 'Network error attempting to send test email.'
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleResendToLead = async (leadEmail: string, leadName: string, offerCode: string) => {
    setResendingId(leadEmail);
    try {
      const res = await fetch('/api/capture-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: leadEmail,
          name: leadName,
          source: 'Admin Manual Resend',
          offerCode: offerCode || settings.promoCode
        })
      });
      const data = await res.json();
      if (data.success) {
        alert(`Welcome promotion email with code ${offerCode || settings.promoCode} re-sent to ${leadEmail}!`);
        loadDispatches();
      } else {
        alert(`Failed to resend: ${data.error || 'Unknown error'}`);
      }
    } catch (e: any) {
      alert(`Error resending email: ${e.message}`);
    } finally {
      setResendingId(null);
    }
  };

  const handleQuickActivateCoupon = async () => {
    const code = (settings.promoCode || 'FORGE10').trim().toUpperCase();
    try {
      await setDoc(doc(db, 'coupons', code), {
        id: code,
        code: code,
        discountType: 'percent',
        discountValue: settings.discountPercent || 10,
        minOrderSubtotal: 0,
        minItemCount: 1,
        requiredCategory: 'all',
        requireGuildMember: false,
        description: `Lead Capture Welcome Coupon (${settings.discountDisplay || '10% Off'})`,
        isActive: true,
        createdAt: new Date().toISOString()
      }, { merge: true });

      setStoreCoupons(prev => Array.from(new Set([...prev, code])));
      setIsCouponActiveInStore(true);
      alert(`Promo code '${code}' has been activated in store coupons!`);
    } catch (err: any) {
      alert(`Failed to activate coupon: ${err.message}`);
    }
  };

  const insertVariable = (variable: string) => {
    setSettings(prev => ({
      ...prev,
      subject: prev.subject + ` ${variable}`
    }));
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* 1. Header Banner & Status Overview */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-xl text-stone-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-black uppercase font-mono tracking-wider">
              <Zap size={14} className="text-amber-400" />
              <span>{settings.engineLabel || 'Automation Engine'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black text-amber-100 tracking-tight">
              {settings.engineTitle || 'Automatic Promo Code Email on Signup'}
            </h2>
            <p className="text-sm text-stone-300 leading-relaxed font-sans">
              {settings.engineDescription || 'Whenever a visitor enters their email into any lead capture modal, exit-intent popup, floating perk pill, or inline newsletter box, this engine automatically delivers a personalized guild scroll containing their active promotion code and a 1-click discount shop button.'}
            </p>
          </div>

          {/* Master Switch & Delivery Mode Badge */}
          <div className="bg-stone-950/80 border border-amber-500/30 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 min-w-[280px]">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-black uppercase font-mono tracking-wider text-amber-400">
                {settings.engineLabel || 'Automation Engine'}:
              </span>
              <button
                type="button"
                onClick={() => setSettings(prev => ({ ...prev, enabled: !prev.enabled }))}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  settings.enabled ? 'bg-emerald-500' : 'bg-stone-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    settings.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="pt-2 border-t border-stone-800 flex items-center justify-between gap-2 text-xs">
              <span className="text-stone-400 font-sans">Delivery Channel:</span>
              {smtpConfigured ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold font-mono">
                  <CheckCheck size={12} className="text-emerald-400" />
                  SMTP Live ({smtpUser || 'Active'})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold font-mono" title="Dispatches are securely simulated & logged. Add GMAIL_USER and GMAIL_APP_PASSWORD to .env for real external delivery.">
                  <ShieldCheck size={12} className="text-amber-400" />
                  Simulation &amp; DB Logging
                </span>
              )}
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-stone-400 font-sans">Active Code:</span>
              <span className="font-mono font-black text-amber-400 text-sm tracking-widest bg-stone-900 px-2.5 py-0.5 rounded-lg border border-amber-500/20">
                {settings.promoCode || 'FORGE10'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main 2-Column Work Area: Controls on Left, Live Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Configuration Controls */}
        <div className="lg:col-span-7 space-y-6">
          {/* Section 0: Automation Engine Information Controls */}
          <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-3 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Zap size={18} className="text-amber-600 dark:text-amber-400" />
                <h3 className="text-base font-bold text-gray-900 dark:text-stone-100">
                  Automation Engine Information &amp; Branding
                </h3>
              </div>
              <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800">
                Editable Information
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  Automation Engine Label Name
                </label>
                <input
                  type="text"
                  value={settings.engineLabel || ''}
                  onChange={(e) => setSettings(prev => ({ ...prev, engineLabel: e.target.value }))}
                  placeholder="Automation Engine"
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  Engine Feature Title
                </label>
                <input
                  type="text"
                  value={settings.engineTitle || ''}
                  onChange={(e) => setSettings(prev => ({ ...prev, engineTitle: e.target.value }))}
                  placeholder="Automatic Promo Code Email on Signup"
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                Engine System Overview / Description
              </label>
              <textarea
                rows={2}
                value={settings.engineDescription || ''}
                onChange={(e) => setSettings(prev => ({ ...prev, engineDescription: e.target.value }))}
                placeholder="Whenever a visitor enters their email into any lead capture modal..."
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y"
              />
            </div>
          </div>

          {/* Section A: Promotion Code & Value */}
          <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-3 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Tag size={18} className="text-amber-600 dark:text-amber-400" />
                <h3 className="text-base font-bold text-gray-900 dark:text-stone-100">
                  Promotion Code &amp; Discount Configuration
                </h3>
              </div>
              
              {isCouponActiveInStore ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold font-mono">
                  <CheckCircle2 size={12} />
                  Active in Store Coupons
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleQuickActivateCoupon}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[11px] font-bold font-mono transition-colors cursor-pointer"
                  title="Click to automatically create this coupon in your store catalog"
                >
                  <AlertCircle size={12} className="text-amber-500" />
                  <span>Activate Code in Store</span>
                </button>
              )}
            </div>

            {/* Opt-In One-Time Generated Signup Code Campaign Toggle */}
            <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                    <Gift size={14} className="text-indigo-500" />
                    <span>Generate Unique One-Time Code on Popup Signup (Opt-In)</span>
                  </span>
                  <p className="text-[11px] text-gray-600 dark:text-stone-400 mt-0.5">
                    When enabled, popup signups generate a collision-free single-use code locked to the subscriber&apos;s email (limit 1 code per email per promotion) and email the bound template.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settings.useOneTimeCodeCampaign)}
                  onChange={(e) =>
                    setSettings(prev => ({
                      ...prev,
                      useOneTimeCodeCampaign: e.target.checked,
                      oneTimeCampaignId: prev.oneTimeCampaignId || oneTimeCampaigns[0]?.id || 'camp-landing-welcome-15',
                    }))
                  }
                  className="rounded border-indigo-400 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                />
              </label>

              {settings.useOneTimeCodeCampaign && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-300 mb-1 font-mono">
                    Active One-Time Promotion Campaign
                  </label>
                  <select
                    value={settings.oneTimeCampaignId || oneTimeCampaigns[0]?.id || ''}
                    onChange={(e) => setSettings(prev => ({ ...prev, oneTimeCampaignId: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white dark:bg-stone-900 border border-indigo-300 dark:border-indigo-700 rounded-xl text-xs font-bold text-gray-900 dark:text-stone-100"
                  >
                    {oneTimeCampaigns.map(camp => (
                      <option key={camp.id} value={camp.id}>
                        {camp.name} ({camp.codePrefix}-XXXXXX · {camp.discountType === 'percent' ? `${camp.discountValue}%` : `$${camp.discountValue}`} OFF)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  Promotion Code Sent to Leads <span className="text-amber-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={settings.promoCode}
                    onChange={(e) => setSettings(prev => ({ ...prev, promoCode: e.target.value.toUpperCase().replace(/\s+/g, '') }))}
                    placeholder="e.g. FORGE10"
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm font-mono font-black text-gray-900 dark:text-stone-100 tracking-wider focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <select
                      onChange={(e) => {
                        if (e.target.value) {
                          setSettings(prev => ({ ...prev, promoCode: e.target.value }));
                        }
                      }}
                      className="text-[10px] bg-transparent text-gray-500 hover:text-gray-900 dark:text-stone-400 font-mono font-bold cursor-pointer"
                      title="Select existing store coupon"
                    >
                      <option value="">Choose...</option>
                      {storeCoupons.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-gray-500 dark:text-stone-400 mt-1 font-sans">
                  This exact code is shown on screen and sent in the welcome email scroll.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  Discount Percentage / Value
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative w-28 shrink-0">
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={settings.discountPercent}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10) || 10;
                        setSettings(prev => ({
                          ...prev,
                          discountPercent: val,
                          discountDisplay: `${val}% OFF STOREWIDE`
                        }));
                      }}
                      className="w-full px-3 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm font-bold text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 pr-7"
                    />
                    <Percent size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  </div>

                  <input
                    type="text"
                    value={settings.discountDisplay}
                    onChange={(e) => setSettings(prev => ({ ...prev, discountDisplay: e.target.value }))}
                    placeholder="10% OFF STOREWIDE"
                    className="flex-1 px-3 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm font-bold text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <p className="text-[11px] text-gray-500 dark:text-stone-400 mt-1 font-sans">
                  Badge label displayed inside the welcome email header.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                Offer Terms / Expiration Note
              </label>
              <input
                type="text"
                value={settings.termsNote}
                onChange={(e) => setSettings(prev => ({ ...prev, termsNote: e.target.value }))}
                placeholder="Valid for 10% off tees, heavy hoodies, party bundles, and heirloom tavern mugs!"
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Section B: Email Template Copy & Variables */}
          <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-3 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Mail size={18} className="text-amber-600 dark:text-amber-400" />
                <h3 className="text-base font-bold text-gray-900 dark:text-stone-100">
                  Welcome Email Message &amp; Content
                </h3>
              </div>

              {/* Dynamic Tokens Chips */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[11px] text-gray-500 font-mono">Tokens:</span>
                <button
                  type="button"
                  onClick={() => insertVariable('{code}')}
                  className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold hover:bg-amber-200 cursor-pointer"
                  title="Inserts {code}"
                >
                  +{'{code}'}
                </button>
                <button
                  type="button"
                  onClick={() => insertVariable('{name}')}
                  className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold hover:bg-amber-200 cursor-pointer"
                  title="Inserts {name}"
                >
                  +{'{name}'}
                </button>
              </div>
            </div>

            {/* Subject Line */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                Email Subject Line <span className="text-amber-500">*</span>
              </label>
              <input
                type="text"
                value={settings.subject}
                onChange={(e) => setSettings(prev => ({ ...prev, subject: e.target.value }))}
                placeholder="⚔️ Welcome to the Guild! Your 15% Off Code: {code}"
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  Eyebrow Badge Text
                </label>
                <input
                  type="text"
                  value={settings.eyebrow}
                  onChange={(e) => setSettings(prev => ({ ...prev, eyebrow: e.target.value }))}
                  placeholder="⚔️ OFFICIAL GUILDMASTER DISPATCH"
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  Greeting Headline
                </label>
                <input
                  type="text"
                  value={settings.headline}
                  onChange={(e) => setSettings(prev => ({ ...prev, headline: e.target.value }))}
                  placeholder="Hail, {name}!"
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Message Body */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                Welcome Message Paragraph
              </label>
              <textarea
                rows={3}
                value={settings.messageBody}
                onChange={(e) => setSettings(prev => ({ ...prev, messageBody: e.target.value }))}
                placeholder="Welcome to the Fantasy Forge Adventurer Dispatch..."
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y"
              />
            </div>

            {/* Reward Bonus Callout */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                Store Credits / Adventurer Perk Callout
              </label>
              <input
                type="text"
                value={settings.rewardCallout}
                onChange={(e) => setSettings(prev => ({ ...prev, rewardCallout: e.target.value }))}
                placeholder="🔥 Adventurer Bonus: +100 Forge Embers ($10 Store Credit) credited upon profile creation!"
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  CTA Button Label
                </label>
                <input
                  type="text"
                  value={settings.ctaText}
                  onChange={(e) => setSettings(prev => ({ ...prev, ctaText: e.target.value }))}
                  placeholder="Claim 15% Off & Shop Now →"
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-stone-300 mb-1.5 font-mono">
                  Sender Display Name
                </label>
                <input
                  type="text"
                  value={settings.fromName}
                  onChange={(e) => setSettings(prev => ({ ...prev, fromName: e.target.value }))}
                  placeholder="Fantasy Forge Guild"
                  className="w-full px-4 py-2.5 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Save Buttons */}
            <div className="pt-3 border-t border-gray-100 dark:border-stone-800 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setSettings(DEFAULT_LEAD_CAPTURE_SETTINGS)}
                className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-800 dark:text-stone-400 dark:hover:text-stone-200 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Reset to Defaults</span>
              </button>

              <div className="flex items-center gap-3">
                {saveSuccess && (
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 size={14} />
                    Settings Saved!
                  </span>
                )}
                {saveError && (
                  <span className="text-xs font-bold text-red-600 dark:text-red-400">
                    {saveError}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check size={14} />
                      <span>Save Automation Settings</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Section C: Live Instant Test Dispatch */}
          <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send size={18} className="text-amber-600 dark:text-amber-400" />
                <h3 className="text-base font-bold text-gray-900 dark:text-stone-100">
                  Send Test Welcome Email
                </h3>
              </div>
              <span className="text-xs text-amber-800 dark:text-amber-300 font-mono font-bold">
                1-Click Verification
              </span>
            </div>

            <p className="text-xs text-gray-600 dark:text-stone-300 leading-relaxed font-sans">
              Enter an email address to immediately send the live welcome scroll template. This confirms formatting, coupon code display, and inbox rendering.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="email"
                  value={testEmailAddress}
                  onChange={(e) => setTestEmailAddress(e.target.value)}
                  placeholder="Enter email to receive test scroll..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-stone-900 border border-gray-300 dark:border-stone-700 rounded-xl text-sm text-gray-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
              </div>

              <button
                type="button"
                onClick={handleSendTestEmail}
                disabled={sendingTest}
                className="px-6 py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-amber-400 dark:text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 shrink-0 flex items-center justify-center gap-2"
              >
                {sendingTest ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-amber-400 dark:border-white border-t-transparent rounded-full animate-spin" />
                    <span>Dispatching...</span>
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    <span>Send Test Email</span>
                  </>
                )}
              </button>
            </div>

            {testFeedback && (
              <div className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                testFeedback.success 
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200' 
                  : 'bg-red-100 dark:bg-red-950/60 border border-red-300 dark:border-red-700 text-red-800 dark:text-red-200'
              }`}>
                {testFeedback.success ? <CheckCircle2 size={16} className="shrink-0 text-emerald-600" /> : <AlertCircle size={16} className="shrink-0 text-red-600" />}
                <span>{testFeedback.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Interactive Preview */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-6 shadow-md sticky top-6">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-3 mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Eye size={18} className="text-amber-600 dark:text-amber-400" />
                <h3 className="text-base font-bold text-gray-900 dark:text-stone-100">
                  Live Dispatch Preview
                </h3>
              </div>

              {/* Device Selector */}
              <div className="flex items-center gap-1 bg-gray-100 dark:bg-stone-800 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    previewDevice === 'desktop'
                      ? 'bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-xs'
                      : 'text-gray-500 hover:text-gray-800 dark:text-stone-400'
                  }`}
                  title="Desktop View"
                >
                  <Monitor size={14} />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    previewDevice === 'mobile'
                      ? 'bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-xs'
                      : 'text-gray-500 hover:text-gray-800 dark:text-stone-400'
                  }`}
                  title="Mobile View"
                >
                  <Smartphone size={14} />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            {/* Subject Line Pill */}
            <div className="mb-4 bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700/60 rounded-xl p-3 text-xs space-y-1">
              <div className="flex items-center justify-between text-gray-500 dark:text-stone-400 font-mono text-[10px]">
                <span>SUBJECT:</span>
                <span>From: {settings.fromName || 'Fantasy Forge'}</span>
              </div>
              <div className="font-bold text-gray-900 dark:text-stone-100 truncate">
                {(settings.subject || '⚔️ Welcome to the Guild! Your 10% Off Code: {code}')
                  .replace(/\{code\}/gi, settings.promoCode || 'FORGE10')
                  .replace(/\{name\}/gi, 'Valued Adventurer')
                  .replace(/\{discount\}/gi, settings.discountDisplay || '10% OFF')}
              </div>
            </div>

            {/* Simulated Email Envelope */}
            <div className={`mx-auto bg-stone-950 text-stone-100 rounded-2xl border border-amber-500/40 shadow-xl overflow-hidden transition-all ${
              previewDevice === 'mobile' ? 'max-w-[340px]' : 'w-full'
            }`}>
              <div className="p-6 text-center space-y-4">
                <div className="inline-block px-3 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full text-amber-300 font-mono text-[10px] font-black uppercase tracking-wider">
                  {settings.eyebrow || '⚔️ Official Guildmaster Dispatch'}
                </div>

                <h4 className="text-xl font-heading font-black text-amber-100">
                  {(settings.headline || 'Hail, {name}!').replace(/\{name\}/gi, 'Adventurer')}
                </h4>

                <p className="text-xs text-stone-300 leading-relaxed font-sans">
                  {settings.messageBody || 'Welcome to the Fantasy Forge Adventurer Dispatch. Your official welcome promotion perk has been forged and unlocked.'}
                </p>

                {/* Promo Code Highlight Box in Preview */}
                <div className="bg-gradient-to-b from-stone-900 to-stone-950 border-2 border-dashed border-amber-500 rounded-2xl p-4 text-center my-3 shadow-inner">
                  <span className="block text-[10px] uppercase tracking-wider text-amber-400 font-mono font-black mb-1">
                    {settings.discountDisplay || '10% OFF STOREWIDE'}
                  </span>
                  <span className="inline-block text-2xl font-mono font-black text-white tracking-widest bg-black/60 px-4 py-1.5 rounded-lg border border-amber-500/40 my-1">
                    {settings.promoCode || 'FORGE10'}
                  </span>
                  <span className="block text-[11px] text-stone-400 mt-1 font-sans">
                    {settings.termsNote || 'Valid on all custom matching apparel, party kits, and tavern relics!'}
                  </span>
                </div>

                {settings.rewardCallout && (
                  <div className="bg-amber-500/15 border border-amber-500/30 rounded-xl p-2.5 text-[11px] font-bold text-amber-200">
                    {settings.rewardCallout}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(settings.promoCode || 'FORGE10');
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    }}
                    className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide"
                  >
                    {copiedCode ? <Check size={14} /> : <Zap size={14} />}
                    <span>{settings.ctaText || 'Claim 10% Off & Shop Now →'}</span>
                  </button>
                  <p className="text-[10px] text-stone-500 mt-2 font-mono">
                    1-Click link auto-applies code <strong>{settings.promoCode || 'FORGE10'}</strong> at checkout
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Recent Automated Dispatches Roster */}
      <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Clock size={18} className="text-amber-600 dark:text-amber-400" />
            <h3 className="text-base font-bold text-gray-900 dark:text-stone-100">
              Recent Automated Lead Dispatches ({dispatches.length})
            </h3>
          </div>

          <button
            type="button"
            onClick={loadDispatches}
            disabled={loadingDispatches}
            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-gray-700 dark:text-stone-300 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={loadingDispatches ? 'animate-spin' : ''} />
            <span>Refresh Dispatches</span>
          </button>
        </div>

        {dispatches.length === 0 ? (
          <div className="py-12 text-center text-gray-400 dark:text-stone-500 text-xs font-medium">
            <Mail size={32} className="mx-auto mb-2 opacity-40" />
            <p>No captured leads recorded yet. New leads from exit-intent, timed popups, or widgets will appear here instantly!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-stone-800/60 text-gray-500 dark:text-stone-400 font-mono text-[10px] uppercase">
                <tr>
                  <th className="py-3 px-4 rounded-l-xl">Recipient</th>
                  <th className="py-3 px-4">Capture Source</th>
                  <th className="py-3 px-4">Promo Code</th>
                  <th className="py-3 px-4">Delivery Status</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-stone-800">
                {dispatches.map((lead) => (
                  <tr key={lead.id || lead.email} className="hover:bg-gray-50/50 dark:hover:bg-stone-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-gray-900 dark:text-stone-100">
                      <div className="font-bold">{lead.email}</div>
                      <div className="text-[11px] text-gray-500 dark:text-stone-400">{lead.displayName || 'Adventurer'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600 dark:text-stone-300">
                      {lead.source}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 rounded-md font-mono font-bold text-[11px]">
                        {lead.offerCode || 'FORGE15'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {lead.welcomeEmailSent ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                          <CheckCircle2 size={13} />
                          {lead.simulated ? 'Logged & Queued' : 'Delivered'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold text-[11px]">
                          <Clock size={13} />
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 dark:text-stone-400 font-mono text-[11px]">
                      {lead.timestamp ? new Date(lead.timestamp).toLocaleDateString() : 'Recent'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleResendToLead(lead.email, lead.displayName, lead.offerCode)}
                        disabled={resendingId === lead.email}
                        className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-gray-700 dark:text-stone-300 text-[11px] font-bold rounded-lg transition-all cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                      >
                        <Send size={11} />
                        <span>{resendingId === lead.email ? 'Resending...' : 'Resend'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
