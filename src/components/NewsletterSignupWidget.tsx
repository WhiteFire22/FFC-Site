import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Mail, Sparkles, CheckCircle2, ShieldCheck, Gift } from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, doc, setDoc, updateDoc, getDocs, query, where, addDoc, serverTimestamp } from 'firebase/firestore';
import { User as AuthUser } from 'firebase/auth';
import { useFirebase } from './FirebaseProvider';
import { dispatchLeadCaptureEmail } from '../lib/leadCaptureAutomation';
import { issueOneTimeSignupCode, OneTimeGeneratedCode } from '../lib/oneTimeDiscountCodes';

export interface NewsletterBulletPoint {
  id?: string;
  title?: string;
  text: string;
  icon?: string;
}

interface Widget {
  id: string;
  type: string;
  title?: string;
  subtitle?: string;
  buttonText?: string;
  secondaryButtonText?: string;
  secondaryButtonLink?: string;
  backgroundColor?: string;
  textColor?: string;
  bonusPoints?: number;
  emailPlaceholder?: string;
  namePlaceholder?: string;
  showNameField?: boolean;
  bulletPoints?: NewsletterBulletPoint[];
  disclaimerText?: string;
  rewardBadgeText?: string;
  termsNote?: string;
  showDollarDiscount?: boolean;
  dollarDiscountText?: string;
  showEmbersExplainer?: boolean;
  embersExplainerText?: string;
  issueOneTimeCode?: boolean;
  oneTimeCampaignId?: string;
}

interface NewsletterSignupWidgetProps {
  key?: React.Key;
  widget: Widget;
  user: AuthUser | null;
  addCredits?: (amount: number) => Promise<void>;
  brandPrimaryColor?: string;
  brandSecondaryColor?: string;
  onNavigate?: (view: string) => void;
}

export default function NewsletterSignupWidget({
  widget,
  user,
  addCredits,
  brandPrimaryColor = '#254152',
  brandSecondaryColor = '#F17E65',
  onNavigate
}: NewsletterSignupWidgetProps) {
  const { profile, claimNewsletterSubscriptionBonus } = useFirebase();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [bonusEarned, setBonusEarned] = useState<number | null>(null);
  const [bonusAlreadyClaimed, setBonusAlreadyClaimed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oneTimeCodeResult, setOneTimeCodeResult] = useState<{
    success: boolean;
    alreadyIssued?: boolean;
    codeRecord?: OneTimeGeneratedCode;
    message: string;
  } | null>(null);

  const bonusPoints = widget.bonusPoints || 50;
  const isDollarDiscount = widget.showDollarDiscount ?? true;
  const dollarAmountText = widget.dollarDiscountText || "$5.00 Instant Store Credit";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Please provide a valid email address.');
      return;
    }
    if (!agreed) {
      setError('Please check the box to agree to receive guild email updates.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const localBonusKey = `fantasy_forge_newsletter_bonus_${cleanEmail}`;

      // ANTI-ABUSE SAFEGUARD:
      // Verify whether this adventurer account or email has EVER claimed the subscription bonus.
      // Unsubscribing and resubscribing will NEVER allow gaining extra embers.
      let alreadyClaimed = Boolean(
        profile?.newsletterBonusGranted ||
        profile?.newsletterBonusClaimed ||
        (typeof window !== 'undefined' && localStorage.getItem(localBonusKey) === 'claimed')
      );

      // Check local backup list for previous claim
      try {
        const raw = localStorage.getItem('fantasy_forge_newsletter_leads_backup');
        const list = raw ? JSON.parse(raw) : [];
        const existingEntry = list.find((l: any) => l.email?.toLowerCase() === cleanEmail);
        if (existingEntry && (existingEntry.bonusClaimed || existingEntry.bonusEarned || existingEntry.status)) {
          alreadyClaimed = true;
        }
      } catch (_) {}

      // Query Firestore newsletter_subscribers to see if email was already registered
      if (!alreadyClaimed) {
        try {
          const q = query(collection(db, 'newsletter_subscribers'), where('email', '==', cleanEmail));
          const snap = await getDocs(q);
          if (!snap.empty) {
            alreadyClaimed = true;
          }
        } catch (_) {}
      }

      if (user) {
        // Logged-in user: update user doc
        const userRef = doc(db, 'users', user.uid);
        const updatePayload: any = {
          email: cleanEmail,
          displayName: name.trim() || user.displayName || 'Adventurer',
          emailOptIn: true,
          marketingConsent: 'opted_in',
          acceptedMarketingTerms: true,
          newsletterSubscribedAt: profile?.newsletterSubscribedAt || serverTimestamp(),
          newsletterUnsubscribedAt: null
        };

        if (!alreadyClaimed) {
          // Strictly award bonus only if NEVER claimed before
          let awarded = false;
          if (claimNewsletterSubscriptionBonus) {
            const res = await claimNewsletterSubscriptionBonus(bonusPoints);
            awarded = res.awarded;
          } else if (addCredits) {
            await addCredits(bonusPoints);
            updatePayload.smileCredits = (profile?.smileCredits || 0) + bonusPoints;
            updatePayload.newsletterBonusGranted = true;
            updatePayload.newsletterBonusClaimed = true;
            updatePayload.newsletterBonusClaimedAt = serverTimestamp();
            awarded = true;
          }

          if (awarded) {
            setBonusEarned(bonusPoints);
            setBonusAlreadyClaimed(false);
          } else {
            setBonusEarned(null);
            setBonusAlreadyClaimed(true);
          }
          await updateDoc(userRef, updatePayload).catch(async () => {
            await setDoc(userRef, updatePayload, { merge: true });
          });
        } else {
          // Safeguard in effect: preserve existing bonus flag, re-subscribe without extra embers
          if (profile?.newsletterBonusGranted) {
            updatePayload.newsletterBonusGranted = true;
          }
          await updateDoc(userRef, updatePayload).catch(async () => {
            await setDoc(userRef, updatePayload, { merge: true });
          });
          setBonusEarned(null);
          setBonusAlreadyClaimed(true);
        }
      } else {
        // Visitor: save to separate newsletter_subscribers collection
        try {
          const subQuery = query(collection(db, 'newsletter_subscribers'), where('email', '==', cleanEmail));
          const subSnap = await getDocs(subQuery);

          if (!subSnap.empty) {
            alreadyClaimed = true;
            const existingDocRef = subSnap.docs[0].ref;
            await updateDoc(existingDocRef, {
              status: 'opted_in',
              emailOptIn: true,
              resubscribedAt: serverTimestamp()
            });
            setBonusEarned(null);
            setBonusAlreadyClaimed(true);
          } else {
            await addDoc(collection(db, 'newsletter_subscribers'), {
              email: cleanEmail,
              displayName: name.trim() || 'Guild Member',
              source: 'Inline Newsletter Widget',
              offerCode: 'FORGE15',
              emailOptIn: true,
              marketingConsent: 'opted_in',
              acceptedMarketingTerms: true,
              status: 'opted_in',
              bonusClaimed: true,
              createdAt: serverTimestamp()
            });
            setBonusEarned(bonusPoints);
            setBonusAlreadyClaimed(false);
          }
        } catch (subErr) {
          console.warn("Could not save to newsletter_subscribers:", subErr);
          if (alreadyClaimed) {
            setBonusEarned(null);
            setBonusAlreadyClaimed(true);
          } else {
            setBonusEarned(bonusPoints);
            setBonusAlreadyClaimed(false);
          }
        }
      }

      // Store local backup lead with bonusClaimed status
      try {
        localStorage.setItem(localBonusKey, 'claimed');
        localStorage.setItem('fantasy_forge_active_coupon', 'FORGE15');

        const raw = localStorage.getItem('fantasy_forge_newsletter_leads_backup');
        const list = raw ? JSON.parse(raw) : [];
        const existingIdx = list.findIndex((l: any) => l.email?.toLowerCase() === cleanEmail);
        const backupData = {
          email: cleanEmail,
          name: name.trim() || 'Guild Member',
          source: 'Inline Newsletter Widget',
          offerCode: 'FORGE15',
          status: 'opted_in',
          bonusClaimed: true,
          timestamp: Date.now()
        };
        if (existingIdx >= 0) {
          list[existingIdx] = { ...list[existingIdx], ...backupData };
        } else {
          list.unshift(backupData);
        }
        localStorage.setItem('fantasy_forge_newsletter_leads_backup', JSON.stringify(list));
      } catch (e) {}

      // If opt-in One-Time Signup Code is enabled on this newsletter widget, generate & email the bound code
      if (widget.issueOneTimeCode) {
        try {
          const otRes = await issueOneTimeSignupCode({
            email: cleanEmail,
            name: name.trim() || 'Guild Member',
            campaignId: widget.oneTimeCampaignId || 'camp-newsletter-20',
            source: widget.title || 'Newsletter Signup Widget',
          });
          setOneTimeCodeResult(otRes);
          if (otRes.success && otRes.codeRecord?.code) {
            localStorage.setItem('fantasy_forge_active_coupon', otRes.codeRecord.code);
          }
        } catch (otErr) {
          console.warn("Could not issue one-time signup code:", otErr);
        }
      } else {
        // Dispatch automated welcome email with static promotion code via server API
        try {
          const leadRes = await dispatchLeadCaptureEmail({
            email: cleanEmail,
            name: name.trim() || 'Guild Member',
            source: 'Inline Newsletter Widget'
          });
          if (leadRes.offerCode) {
            localStorage.setItem('fantasy_forge_active_coupon', leadRes.offerCode);
          }
        } catch (mailErr) {
          console.warn("Could not send automated welcome email:", mailErr);
        }
      }

      setSubscribed(true);
    } catch (err: any) {
      console.error("Newsletter signup error:", err);
      // Fallback display if offline/rules
      setSubscribed(true);
    } finally {
      setLoading(false);
    }
  };

  const bgColor = widget.backgroundColor || brandPrimaryColor;
  const textColor = widget.textColor || '#FFFFFF';

  return (
    <div className="py-16 px-4">
      <div 
        className="max-w-4xl mx-auto p-8 sm:p-12 rounded-[36px] shadow-xl relative overflow-hidden transition-all border border-white/10"
        style={{ backgroundColor: bgColor, color: textColor }}
      >
        {/* Background glow accents */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-rose-400/10 rounded-full blur-3xl pointer-events-none" />

        {subscribed ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-4 py-6"
          >
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 size={36} />
            </div>

            <h3 className="text-2xl sm:text-3xl font-heading font-black tracking-tight">
              🎉 Welcome to the Guild!
            </h3>

            <p className="opacity-90 max-w-md mx-auto text-sm sm:text-base font-medium leading-relaxed">
              You are officially subscribed to our newsletter updates, loot drops, and exclusive guild discounts. An automated scroll with your welcome promotion code has been dispatched to your inbox!
            </p>

            {oneTimeCodeResult && (
              <div
                className={`max-w-md mx-auto p-4 rounded-2xl border text-left space-y-2 ${
                  oneTimeCodeResult.success
                    ? 'bg-amber-500/20 border-amber-300/40 text-amber-100'
                    : 'bg-rose-500/20 border-rose-300/40 text-rose-100'
                }`}
              >
                {oneTimeCodeResult.success && oneTimeCodeResult.codeRecord ? (
                  <>
                    <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                      🎁 Your Single-Use Signup Discount Code
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-slate-950/90 text-amber-300 font-mono font-black text-base px-3.5 py-2 rounded-xl border border-amber-400/40">
                      <span>{oneTimeCodeResult.codeRecord.code}</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(oneTimeCodeResult.codeRecord!.code)}
                        className="text-[10px] uppercase tracking-wider px-2 py-1 rounded bg-amber-400 text-slate-950 font-black"
                      >
                        Copy
                      </button>
                    </div>
                    <p className="text-xs opacity-90">
                      Emailed to <strong className="font-mono">{oneTimeCodeResult.codeRecord.recipientEmail}</strong>. Locked to this email for single use at checkout.
                    </p>
                  </>
                ) : (
                  <p className="text-xs font-semibold">{oneTimeCodeResult.message}</p>
                )}
              </div>
            )}

            {bonusEarned ? (
              <div className="inline-flex items-center gap-2 bg-amber-400/20 border border-amber-300/30 px-4 py-2 rounded-2xl text-amber-200 text-xs font-bold font-mono">
                <Gift size={16} className="text-amber-300 animate-bounce" />
                <span>
                  {isDollarDiscount 
                    ? `+$5.00 Store Credit (${bonusEarned} Forge Embers) Credited to Profile!` 
                    : `+${bonusEarned} Forge Embers Credited to Profile!`}
                </span>
              </div>
            ) : bonusAlreadyClaimed ? (
              <div className="inline-flex items-center gap-2 bg-stone-900/60 border border-amber-500/30 px-4 py-2.5 rounded-2xl text-amber-200/90 text-xs font-medium max-w-md mx-auto">
                <ShieldCheck size={16} className="text-amber-400 shrink-0" />
                <span>
                  Subscription active! ({isDollarDiscount 
                    ? `One-time welcome perk of $5.00 Store Credit (${bonusPoints} Forge Embers) was already credited to your profile.` 
                    : `One-time welcome perk of ${bonusPoints} Forge Embers was already credited to your adventurer vault.`})
                </span>
              </div>
            ) : null}

            <div className="pt-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] opacity-75 font-mono">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span>CAN-SPAM & GDPR Compliant • You may unsubscribe anytime</span>
              </span>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-6 text-center max-w-2xl mx-auto relative z-10">
            {widget.rewardBadgeText ? (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-black uppercase tracking-wider font-mono">
                <Sparkles size={14} className="text-amber-300" />
                <span>{widget.rewardBadgeText}</span>
              </div>
            ) : null}

            <h2 className="text-2xl sm:text-4xl font-heading font-black tracking-tight leading-tight">
              {widget.title || "Join the Adventurer Guild"}
            </h2>

            <p className="opacity-90 max-w-lg mx-auto text-sm sm:text-base leading-relaxed font-medium">
              {widget.subtitle || (isDollarDiscount 
                ? `Subscribe to our newsletter for first-look gear drops, secret promotions, and an instant $5.00 Store Credit ($5 off)!`
                : `Subscribe to our official newsletter to receive loot drop updates, custom armor design codes, and earn ${bonusPoints} Forge Embers!`)}
            </p>

            {/* Bullet Points with Icons & Text */}
            {widget.bulletPoints && widget.bulletPoints.length > 0 && (
              <div className="space-y-2 max-w-lg mx-auto text-left py-2">
                {widget.bulletPoints.map((bp, idx) => (
                  <div 
                    key={bp.id || idx} 
                    className="flex items-start gap-3 bg-black/20 backdrop-blur-xs p-3 rounded-2xl border border-white/10 shadow-xs"
                  >
                    <div className="w-5 h-5 rounded-full bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5 border border-amber-300/30">
                      <CheckCircle2 size={13} className="text-amber-300" />
                    </div>
                    <div className="text-xs leading-relaxed">
                      {bp.title && <strong className="font-bold text-white mr-1.5 font-heading tracking-wide">{bp.title}</strong>}
                      <span className="opacity-90 text-stone-200">{bp.text}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Loyalty Embers Quick Explanation Box */}
            {widget.showEmbersExplainer !== false && (
              <div className="max-w-lg mx-auto p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-left text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold font-mono text-amber-300">
                  <Sparkles size={13} className="text-amber-400" />
                  <span>💡 How Loyalty Embers Work:</span>
                </div>
                <p className="opacity-90 text-[11px] text-amber-100/90 leading-relaxed font-sans">
                  {widget.embersExplainerText || "Every 10 Forge Embers = $1.00 USD store credit at checkout. Your 50 Embers give you an instant $5.00 off your order! You can keep earning Embers with every purchase to unlock bigger discounts."}
                </p>
              </div>
            )}

            {error && (
              <div className="bg-rose-500/20 border border-rose-400/40 text-rose-100 text-xs px-4 py-2.5 rounded-xl font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 max-w-md mx-auto text-left">
              <div className="space-y-3">
                {(!user || widget.showNameField) && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider opacity-80 mb-1 font-mono">
                      Your Name (Optional)
                    </label>
                    <input 
                      type="text" 
                      placeholder={widget.namePlaceholder || "Your Name"} 
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-white/10 placeholder-white/40 border border-white/20 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider opacity-80 mb-1 font-mono">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                    <input 
                      type="email" 
                      required
                      placeholder={widget.emailPlaceholder || "Your Email"} 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-white/10 placeholder-white/40 border border-white/20 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-white/40"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-1">
                  <input 
                    type="checkbox"
                    id={`optin-check-${widget.id}`}
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 rounded border-white/30 text-amber-500 focus:ring-amber-400 bg-white/10 cursor-pointer"
                  />
                  <label htmlFor={`optin-check-${widget.id}`} className="text-xs opacity-85 leading-snug cursor-pointer select-none">
                    I agree to receive promotional email newsletters, guild updates, and loot code drops. I can opt-out at any time.
                  </label>
                </div>
              </div>

              {/* Action Buttons (Primary & Optional Secondary) */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button 
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-3.5 px-6 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-lg hover:scale-[1.01] active:scale-98 flex items-center justify-center gap-2"
                  style={{ backgroundColor: brandSecondaryColor, color: '#FFFFFF' }}
                >
                  {loading ? (
                    <span>Securing VIP Pass...</span>
                  ) : (
                    <>
                      <Gift size={16} />
                      <span>
                        {widget.buttonText || (profile?.newsletterBonusGranted 
                          ? 'Subscribe / Update Preferences' 
                          : (isDollarDiscount ? 'Claim $5.00 Off & Subscribe' : `Subscribe & Claim ${bonusPoints} Embers`))}
                      </span>
                    </>
                  )}
                </button>

                {widget.secondaryButtonText && (
                  <button
                    type="button"
                    onClick={() => {
                      const link = widget.secondaryButtonLink || 'catalog';
                      if (onNavigate) {
                        onNavigate(link);
                      } else if (typeof window !== 'undefined') {
                        if (link.startsWith('http://') || link.startsWith('https://')) {
                          window.open(link, '_blank', 'noopener,noreferrer');
                        } else {
                          window.location.hash = link;
                        }
                      }
                    }}
                    className="py-3.5 px-5 rounded-xl font-bold text-xs uppercase tracking-wider bg-white/10 hover:bg-white/20 text-white transition-all border border-white/20 cursor-pointer text-center"
                  >
                    {widget.secondaryButtonText}
                  </button>
                )}
              </div>

              <p className="text-[10px] opacity-70 text-center font-mono flex items-center justify-center gap-1.5 pt-1">
                <ShieldCheck size={12} className="text-emerald-400 shrink-0" />
                <span>
                  {widget.termsNote || (isDollarDiscount
                    ? "One-time welcome perk: $5.00 store credit (50 Forge Embers) is limited to 1 claim per customer."
                    : "One-time welcome perk: bonus embers are limited to 1 claim per adventurer account.")}
                </span>
              </p>
            </form>

            <p className="text-[10px] opacity-65 font-mono pt-1">
              {widget.disclaimerText || "🔒 Privacy First. We respect your inbox. Unsubscribe in 1-click anytime."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
