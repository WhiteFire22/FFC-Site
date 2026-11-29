/**
 * Copyright 2026 Google LLC
 * Lead Capture Automatic Promo Code & Welcome Email System
 */

import { db, getAuthHeaders } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { issueOneTimeSignupCode } from './oneTimeDiscountCodes';

export interface LeadCaptureAutomationSettings {
  enabled: boolean;
  promoCode: string;
  useOneTimeCodeCampaign?: boolean; // Opt-in: generate a unique single-use code instead of static promoCode
  oneTimeCampaignId?: string;
  discountDisplay: string;
  discountPercent: number;
  subject: string;
  preheader: string;
  eyebrow: string;
  headline: string;
  messageBody: string;
  rewardCallout: string;
  termsNote: string;
  ctaText: string;
  ctaTarget: string; // e.g. 'catalog' or 'shop'
  fromName: string;
  replyToEmail?: string;
  bannerImageUrl?: string;
  notifyAdminOnCapture?: boolean;
  engineTitle?: string;
  engineDescription?: string;
  engineLabel?: string;
}

export const DEFAULT_LEAD_CAPTURE_SETTINGS: LeadCaptureAutomationSettings = {
  enabled: true,
  promoCode: 'FORGE10',
  useOneTimeCodeCampaign: false,
  oneTimeCampaignId: 'camp-landing-welcome-15',
  discountDisplay: '10% OFF STOREWIDE',
  discountPercent: 10,
  subject: '⚔️ Welcome to the Guild! Your 10% Off Code: {code}',
  preheader: 'Open to claim your official welcome promotion scroll & store credits.',
  eyebrow: '⚔️ OFFICIAL GUILDMASTER DISPATCH',
  headline: 'Hail, {name}!',
  messageBody: 'Welcome to the Fantasy Forge Adventurer Dispatch. Your official welcome promotion perk has been forged and unlocked. Use this scroll to equip your party with custom-forged apparel, party adventure kits, and heirloom tavern relics!',
  rewardCallout: '🔥 Adventurer Bonus: +100 Forge Embers ($10 Store Credit) credited upon profile creation!',
  termsNote: 'Valid for 10% off tees, heavy hoodies, party bundles, and heirloom tavern mugs. No expiration date!',
  ctaText: 'Claim 10% Off & Shop Now →',
  ctaTarget: 'catalog',
  fromName: 'Fantasy Forge Guild',
  replyToEmail: '',
  bannerImageUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop&q=80',
  notifyAdminOnCapture: false,
  engineTitle: 'Automatic Promo Code Email on Signup',
  engineDescription: 'Whenever a visitor enters their email into any lead capture modal, exit-intent popup, floating perk pill, or inline newsletter box, this engine automatically delivers a personalized guild scroll containing their active promotion code and a 1-click discount shop button.',
  engineLabel: 'Automation Engine'
};

const LOCAL_STORAGE_KEY = 'fantasyforge_lead_capture_automation_settings';

export function getLocalLeadCaptureSettings(): LeadCaptureAutomationSettings {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_LEAD_CAPTURE_SETTINGS, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.warn("Could not read local lead capture settings:", e);
  }
  return { ...DEFAULT_LEAD_CAPTURE_SETTINGS };
}

export function setLocalLeadCaptureSettings(settings: LeadCaptureAutomationSettings) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('fantasyforge_lead_capture_settings_updated', { detail: settings }));
  } catch (e) {
    console.warn("Could not write local lead capture settings:", e);
  }
}

export async function fetchLeadCaptureSettings(): Promise<LeadCaptureAutomationSettings> {
  try {
    // 1. Try reading from Firestore
    const snap = await getDoc(doc(db, 'settings', 'lead_capture_automation'));
    if (snap.exists()) {
      const data = snap.data() as Partial<LeadCaptureAutomationSettings>;
      const merged = { ...DEFAULT_LEAD_CAPTURE_SETTINGS, ...data };
      setLocalLeadCaptureSettings(merged);
      return merged;
    }
  } catch (err) {
    console.warn("[Lead Capture Settings] Firestore fetch error, using local fallback:", err);
  }

  // Fallback to local
  return getLocalLeadCaptureSettings();
}

export async function saveLeadCaptureSettings(settings: LeadCaptureAutomationSettings): Promise<boolean> {
  // Update local storage first
  setLocalLeadCaptureSettings(settings);

  try {
    // Save to Firestore
    await setDoc(doc(db, 'settings', 'lead_capture_automation'), {
      ...settings,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    // Also notify server backend
    const authHeaders = await getAuthHeaders();
    await fetch('/api/lead-capture-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(settings)
    }).catch(() => {});

    return true;
  } catch (err) {
    console.warn("[Lead Capture Settings] Could not save to Firestore:", err);
    return false;
  }
}

export interface CaptureEmailResult {
  success: boolean;
  offerCode: string;
  emailSent: boolean;
  alreadyIssued?: boolean;
  message?: string;
  error?: string;
  simulated?: boolean;
}

/**
 * Dispatches an automated email to a new captured lead containing their promo code
 */
export async function dispatchLeadCaptureEmail(payload: {
  email: string;
  name?: string;
  source?: string;
  offerCode?: string;
  interests?: string[];
}): Promise<CaptureEmailResult> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const currentSettings = getLocalLeadCaptureSettings();

  if (currentSettings.useOneTimeCodeCampaign) {
    const otResult = await issueOneTimeSignupCode({
      email: cleanEmail,
      name: payload.name || 'Adventurer',
      campaignId: currentSettings.oneTimeCampaignId || 'camp-landing-welcome-15',
      source: payload.source || 'Lead Capture Popup',
    });
    return {
      success: otResult.success,
      offerCode: otResult.codeRecord?.code || '',
      emailSent: otResult.success,
      alreadyIssued: otResult.alreadyIssued,
      message: otResult.message,
      error: otResult.success ? undefined : otResult.message,
    };
  }

  const codeToSend = (payload.offerCode || currentSettings.promoCode || 'FORGE10').toUpperCase().trim();

  try {
    const res = await fetch('/api/capture-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        name: payload.name || 'Adventurer',
        source: payload.source || 'Website Lead Capture',
        offerCode: codeToSend,
        interests: payload.interests || []
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        success: false,
        offerCode: codeToSend,
        emailSent: false,
        error: `Server responded with ${res.status}: ${errText}`
      };
    }

    const data = await res.json();
    return {
      success: true,
      offerCode: data.offerCode || codeToSend,
      emailSent: Boolean(data.emailSent),
      simulated: Boolean(data.simulated),
      message: data.message
    };
  } catch (err: any) {
    console.warn("[Lead Capture] Could not reach /api/capture-email:", err);
    return {
      success: false,
      offerCode: codeToSend,
      emailSent: false,
      error: err.message || 'Network error'
    };
  }
}

/**
 * Helper to build responsive HTML email for preview or sending
 */
export function buildWelcomeEmailHtml(options: {
  settings: LeadCaptureAutomationSettings;
  recipientName: string;
  promoCode: string;
  shopUrl: string;
  unsubUrl: string;
}): string {
  const { settings, recipientName, promoCode, shopUrl, unsubUrl } = options;
  const name = recipientName || 'Adventurer';
  const headline = (settings.headline || 'Hail, {name}!').replace(/\{name\}/gi, name);
  const discountText = settings.discountDisplay || `${settings.discountPercent || 15}% OFF STOREWIDE`;
  const banner = settings.bannerImageUrl || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop&q=80';

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #141210; color: #f5f5f4; border-radius: 24px; border: 1px solid rgba(245, 158, 11, 0.4); box-shadow: 0 20px 45px rgba(0,0,0,0.7); overflow: hidden;">
      ${banner ? `
      <div style="width: 100%; height: 180px; overflow: hidden; background: #1c1917; position: relative;">
        <img src="${banner}" alt="Fantasy Forge Guild" style="width: 100%; height: 100%; object-fit: cover; display: block;" />
      </div>
      ` : ''}

      <div style="padding: 36px 32px;">
        <div style="text-align: center; margin-bottom: 26px;">
          <div style="display: inline-block; padding: 6px 18px; background: rgba(245, 158, 11, 0.2); border: 1px solid rgba(245, 158, 11, 0.5); border-radius: 9999px; color: #fbbf24; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 14px;">
            ${settings.eyebrow || '⚔️ Official Guildmaster Dispatch'}
          </div>
          <h1 style="color: #fef3c7; font-size: 28px; font-weight: 900; margin: 0 0 10px; letter-spacing: -0.5px;">${headline}</h1>
          <p style="color: #d6d3d1; font-size: 15px; line-height: 1.6; margin: 0 auto; max-width: 500px;">
            ${settings.messageBody || 'Welcome to the Fantasy Forge Adventurer Dispatch. Your official welcome promotion perk has been forged and unlocked.'}
          </p>
        </div>

        <!-- Promo Code Highlight Box -->
        <div style="background: linear-gradient(180deg, #26201b 0%, #1a1613 100%); border: 2px dashed #f59e0b; border-radius: 20px; padding: 26px 20px; text-align: center; margin: 26px 0; box-shadow: inset 0 2px 10px rgba(0,0,0,0.6);">
          <span style="display: block; font-size: 11px; color: #fbbf24; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 6px;">
            ${discountText}
          </span>
          <span style="display: inline-block; font-size: 34px; font-weight: 900; color: #ffffff; letter-spacing: 6px; margin: 8px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; background: rgba(0,0,0,0.5); padding: 10px 28px; border-radius: 14px; border: 1px solid rgba(245,158,11,0.4); text-shadow: 0 2px 8px rgba(0,0,0,0.8);">
            ${promoCode}
          </span>
          <span style="display: block; font-size: 13px; color: #d6d3d1; font-weight: 500; margin-top: 8px; line-height: 1.5;">
            ${settings.termsNote || 'Valid on all custom matching apparel, party kits, and tavern relics!'}
          </span>
        </div>

        ${settings.rewardCallout ? `
        <!-- Bonus Store Credits Callout -->
        <div style="background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.28); border-radius: 16px; padding: 14px 18px; margin-bottom: 26px; text-align: center;">
          <span style="color: #fde68a; font-size: 13px; font-weight: bold; display: block; line-height: 1.5;">
            ${settings.rewardCallout}
          </span>
        </div>
        ` : ''}

        <!-- 1-Click Shop Button -->
        <div style="text-align: center; margin-bottom: 26px;">
          <a href="${shopUrl}" style="display: inline-block; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #0c0a09; font-weight: 900; font-size: 15px; padding: 16px 36px; border-radius: 14px; text-decoration: none; text-transform: uppercase; letter-spacing: 1px; box-shadow: 0 8px 24px rgba(245, 158, 11, 0.4);">
            ${settings.ctaText || 'Claim Discount & Shop Now →'}
          </a>
          <p style="color: #a8a29e; font-size: 11px; margin-top: 10px; font-family: monospace;">
            Promo code <strong>${promoCode}</strong> applies automatically when clicking the button.
          </p>
        </div>

        <!-- Footer & Unsubscribe -->
        <div style="border-top: 1px solid #292524; margin-top: 32px; padding-top: 20px; text-align: center; font-size: 11px; color: #78716c; line-height: 1.6;">
          <strong>${settings.fromName || 'Fantasy Forge Creations'}</strong> &bull; Master Blacksmith Guild Dispatch<br/>
          You received this scroll because you joined our guild lead capture.<br/>
          <a href="${unsubUrl}" style="color: #fbbf24; text-decoration: underline;">Unsubscribe in 1-click</a> anytime.
        </div>
      </div>
    </div>
  `;
}
