import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mail, 
  Tag, 
  X, 
  CheckCircle2, 
  Copy, 
  ArrowRight, 
  ShieldCheck, 
  Flame, 
  Zap, 
  Check,
  Percent,
  Clock,
  Compass
} from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, addDoc, getDocs, query, where, updateDoc, serverTimestamp } from 'firebase/firestore';
import { useFirebase } from './FirebaseProvider';
import { 
  fetchLeadCaptureSettings, 
  getLocalLeadCaptureSettings, 
  LeadCaptureAutomationSettings, 
  DEFAULT_LEAD_CAPTURE_SETTINGS 
} from '../lib/leadCaptureAutomation';

interface EmailCaptureSystemProps {
  onApplyCoupon?: (code: string) => void;
  primaryColor?: string;
  secondaryColor?: string;
  suppressed?: boolean;
}

const STORAGE_SUBSCRIBED_KEY = 'fantasy_forge_captured_lead_email';
const STORAGE_DISMISSED_KEY = 'fantasy_forge_capture_dismissed_until';
const LOCAL_LEADS_BACKUP_KEY = 'fantasy_forge_newsletter_leads_backup';
const WELCOME_COUPON_CODE = 'FORGE10';

export function getLocalLeadsBackup(): any[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADS_BACKUP_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveLocalLeadBackup(lead: { email: string; name?: string; source?: string; offerCode?: string; timestamp?: number }) {
  try {
    const current = getLocalLeadsBackup();
    const cleanEmail = lead.email.trim().toLowerCase();
    const existingIdx = current.findIndex((item: any) => item.email?.toLowerCase() === cleanEmail);
    const newEntry = {
      ...lead,
      email: cleanEmail,
      timestamp: lead.timestamp || Date.now(),
      status: 'opted_in',
      offerCode: lead.offerCode || WELCOME_COUPON_CODE
    };
    if (existingIdx >= 0) {
      current[existingIdx] = { ...current[existingIdx], ...newEntry };
    } else {
      current.unshift(newEntry);
    }
    localStorage.setItem(LOCAL_LEADS_BACKUP_KEY, JSON.stringify(current));
  } catch (e) {
    console.warn("Could not write to local leads backup:", e);
  }
}

export default function EmailCaptureSystem({
  onApplyCoupon,
  primaryColor = '#254152',
  secondaryColor = '#F17E65',
  suppressed = false
}: EmailCaptureSystemProps) {
  let firebaseContext: ReturnType<typeof useFirebase> | null = null;
  try {
    firebaseContext = useFirebase();
  } catch {
    firebaseContext = null;
  }
  const user = firebaseContext?.user || null;
  const profile = firebaseContext?.profile || null;
  const updateNewsletterSubscription = firebaseContext?.updateNewsletterSubscription;
  const claimNewsletterSubscriptionBonus = firebaseContext?.claimNewsletterSubscriptionBonus;

  // Check if a signed-in user has already subscribed or already stated that they didn't want the newsletter based on their profile
  const isProfileNewsletterDecisionRecorded = Boolean(
    user && profile && (
      profile.emailOptIn === true ||
      profile.marketingConsent === 'opted_in' ||
      profile.marketingConsent === 'all' ||
      Boolean(profile.newsletterSubscribedAt) ||
      profile.newsletterBonusGranted === true ||
      profile.newsletterBonusClaimed === true ||
      Boolean(profile.newsletterUnsubscribedAt) ||
      profile.marketingConsent === 'none' ||
      profile.marketingConsent === 'opted_out' ||
      profile.emailOptIn === false ||
      profile.declinedNewsletter === true ||
      profile.newsletterOptOut === true ||
      profile.hasStatedNoNewsletter === true ||
      profile.acceptedMarketingTerms === false
    )
  );

  const shouldSuppress = Boolean(suppressed || isProfileNewsletterDecisionRecorded);

  const [isOpen, setIsOpen] = useState(false);
  const [hasSubscribed, setHasSubscribed] = useState<boolean>(() => {
    try {
      return Boolean(typeof window !== 'undefined' && localStorage.getItem(STORAGE_SUBSCRIBED_KEY));
    } catch {
      return false;
    }
  });
  const [subscribedEmail, setSubscribedEmail] = useState<string>(() => {
    try {
      return (typeof window !== 'undefined' && localStorage.getItem(STORAGE_SUBSCRIBED_KEY)) || '';
    } catch {
      return '';
    }
  });
  const [isResubscription, setIsResubscription] = useState(false);
  
  // Form State
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['Tees & Hoodies']);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [autoSettings, setAutoSettings] = useState<LeadCaptureAutomationSettings>(getLocalLeadCaptureSettings);

  useEffect(() => {
    fetchLeadCaptureSettings().then(s => {
      if (s) setAutoSettings(s);
    });

    const handleSettingsUpdate = (e: any) => {
      if (e.detail) setAutoSettings(e.detail);
    };
    window.addEventListener('fantasyforge_lead_capture_settings_updated', handleSettingsUpdate);
    return () => window.removeEventListener('fantasyforge_lead_capture_settings_updated', handleSettingsUpdate);
  }, []);

  const activePromoCode = autoSettings.promoCode || WELCOME_COUPON_CODE;
  
  // Pre-fill user email/name if authenticated
  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
    if ((profile?.displayName || user?.displayName) && !name) {
      setName(profile?.displayName || user?.displayName || '');
    }
  }, [user, profile]);

  // Post-submission coupon copy state
  const [copiedCode, setCopiedCode] = useState(false);
  const [triggerSource, setTriggerSource] = useState<'timed' | 'exit_intent' | 'badge_click' | 'floating_pill'>('timed');

  const exitIntentTriggered = useRef(false);

  // Set up timed popup and exit-intent triggers if visitor hasn't subscribed or snoozed, or hasn't recorded preference
  useEffect(() => {
    if (hasSubscribed || shouldSuppress) {
      setIsOpen(false);
      return;
    }

    try {
      const dismissedUntil = localStorage.getItem(STORAGE_DISMISSED_KEY);
      const isDismissedGlobal = localStorage.getItem('fantasy-forge-popup-dismissed') === 'true';
      if (isDismissedGlobal || (dismissedUntil && parseInt(dismissedUntil, 10) > Date.now())) {
        return;
      }
    } catch {}

    // 1. Timed trigger (after 6 seconds of browsing)
    const timer = setTimeout(() => {
      if (!exitIntentTriggered.current) {
        setTriggerSource('timed');
        setIsOpen(true);
      }
    }, 6000);

    // 2. Exit-intent trigger on desktop
    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 12 && !exitIntentTriggered.current) {
        exitIntentTriggered.current = true;
        setTriggerSource('exit_intent');
        setIsOpen(true);
      }
    };

    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [hasSubscribed, shouldSuppress]);

  const handleDismiss = async () => {
    setIsOpen(false);
    // Snooze for 30 days so we don't nag the visitor
    const snoozeTime = Date.now() + 30 * 24 * 60 * 60 * 1000;
    try {
      localStorage.setItem(STORAGE_DISMISSED_KEY, snoozeTime.toString());
      localStorage.setItem('fantasy-forge-popup-dismissed', 'true');
    } catch {}

    // If signed-in user dismisses the newsletter popup, record decision in their profile
    if (user && profile && updateNewsletterSubscription) {
      try {
        await updateNewsletterSubscription(false);
      } catch (e) {
        console.warn("Could not save newsletter decline in profile:", e);
      }
    }
  };

  const toggleInterest = (item: string) => {
    setSelectedInterests(prev => 
      prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setError('Please provide a valid adventurer email address.');
      return;
    }
    if (!agreeTerms) {
      setError('Please confirm your consent to receive guild dispatches.');
      return;
    }

    setLoading(true);
    setError(null);

    const localBonusKey = `fantasy_forge_newsletter_bonus_${cleanEmail}`;
    const previousBonusClaimed = Boolean(
      (typeof window !== 'undefined' && localStorage.getItem(localBonusKey) === 'claimed') ||
      getLocalLeadsBackup().some((item: any) => item.email?.toLowerCase() === cleanEmail)
    );
    setIsResubscription(previousBonusClaimed);

    const promoCodeToUse = activePromoCode;

    const leadData = {
      email: cleanEmail,
      displayName: name.trim() || 'Fellow Adventurer',
      source: triggerSource === 'exit_intent' ? 'Exit-Intent Modal' : 
              triggerSource === 'badge_click' ? 'Guild Perk Tab' : 'Welcome Modal',
      offerCode: promoCodeToUse,
      interests: selectedInterests,
      emailOptIn: true,
      marketingConsent: 'opted_in',
      acceptedMarketingTerms: true,
      status: 'opted_in',
      bonusClaimed: true,
      createdAt: serverTimestamp()
    };

    try {
      // 1. ALWAYS write to or update the dedicated SEPARATE 'newsletter_subscribers' collection in Firestore
      // Strictly prevent duplicate reward creation on multiple subscribe/unsubscribe cycles
      try {
        const subQuery = query(collection(db, 'newsletter_subscribers'), where('email', '==', cleanEmail));
        const subSnap = await getDocs(subQuery);
        if (!subSnap.empty) {
          setIsResubscription(true);
          await updateDoc(subSnap.docs[0].ref, {
            status: 'opted_in',
            emailOptIn: true,
            resubscribedAt: serverTimestamp(),
            offerCode: promoCodeToUse
          });
        } else {
          await addDoc(collection(db, 'newsletter_subscribers'), leadData);
        }
      } catch (firestoreErr) {
        console.warn("[Email Capture] Firestore direct write notice:", firestoreErr);
      }

      // 2. Save to resilient local storage leads backup
      saveLocalLeadBackup({
        email: cleanEmail,
        name: name.trim() || 'Fellow Adventurer',
        source: leadData.source,
        offerCode: promoCodeToUse,
        timestamp: Date.now()
      });

      // 3. Mark persistent anti-abuse token in localStorage
      try {
        localStorage.setItem(localBonusKey, 'claimed');
      } catch (_) {}

      // 4. Dispatch automated welcome email via server with promotion code
      try {
        await fetch('/api/capture-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            name: name.trim() || 'Fellow Adventurer',
            source: leadData.source,
            offerCode: promoCodeToUse,
            interests: selectedInterests
          })
        });
      } catch (apiErr) {
        console.warn("[Email Capture] Server API notice:", apiErr);
      }

      // If user is signed in, synchronize preferences to user profile in Firestore
      if (user) {
        if (updateNewsletterSubscription) {
          try {
            await updateNewsletterSubscription(true, selectedInterests);
          } catch (profileErr) {
            console.warn("Could not sync newsletter subscription to user profile:", profileErr);
          }
        }
        if (!profile?.newsletterBonusGranted && !profile?.newsletterBonusClaimed && claimNewsletterSubscriptionBonus) {
          try {
            await claimNewsletterSubscriptionBonus(100);
          } catch (bonusErr) {
            console.warn("Could not claim newsletter bonus points:", bonusErr);
          }
        }
      }

      // 5. Mark as captured in localStorage & unlock immediate coupon
      localStorage.setItem(STORAGE_SUBSCRIBED_KEY, cleanEmail);
      localStorage.setItem('fantasy_forge_active_coupon', promoCodeToUse);
      if (onApplyCoupon) {
        onApplyCoupon(promoCodeToUse);
      }

      setHasSubscribed(true);
      setSubscribedEmail(cleanEmail);
      setLoading(false);
    } catch (err: any) {
      console.error("[Email Capture Error]:", err);
      // Fallback: still treat as success locally so user gets coupon
      saveLocalLeadBackup({
        email: cleanEmail,
        name: name.trim() || 'Fellow Adventurer',
        source: 'Welcome Modal (Offline Mode)',
        offerCode: promoCodeToUse,
        timestamp: Date.now()
      });
      localStorage.setItem(STORAGE_SUBSCRIBED_KEY, cleanEmail);
      localStorage.setItem('fantasy_forge_active_coupon', promoCodeToUse);
      if (onApplyCoupon) {
        onApplyCoupon(promoCodeToUse);
      }
      try { localStorage.setItem(localBonusKey, 'claimed'); } catch (_) {}
      setHasSubscribed(true);
      setSubscribedEmail(cleanEmail);
      setLoading(false);
    }
  };

  const handleCopyCoupon = () => {
    navigator.clipboard.writeText(activePromoCode);
    setCopiedCode(true);
    if (onApplyCoupon) {
      onApplyCoupon(activePromoCode);
    }
    setTimeout(() => setCopiedCode(false), 2500);
  };

  if (shouldSuppress && !isOpen) {
    return null;
  }

  return (
    <>
      {/* 1. Persistent Floating Pill Trigger in bottom corner */}
      <div className="fixed bottom-6 left-6 z-40 hidden sm:block">
        <motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            setTriggerSource('badge_click');
            setIsOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full shadow-xl border border-amber-400/40 bg-stone-900/90 text-amber-300 backdrop-blur-md hover:bg-stone-900 hover:text-amber-200 transition-all cursor-pointer group"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
          </span>
          <Flame size={16} className="text-amber-400 group-hover:rotate-12 transition-transform" />
          <span className="text-xs font-black tracking-wide font-sans">
            {hasSubscribed ? `Guild Code: ${activePromoCode}` : (autoSettings.discountDisplay || 'Claim 10% Off')}
          </span>
          <Percent size={13} className="text-amber-400/80" />
        </motion.button>
      </div>

      {/* 2. Interactive Lead Capture Modal */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleDismiss}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />

            {/* Modal Dialog Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: "spring", duration: 0.5, bounce: 0.2 }}
              className="relative w-full max-w-lg bg-stone-900 border-2 border-amber-500/40 rounded-3xl shadow-2xl overflow-hidden z-10 text-stone-100"
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={handleDismiss}
                className="absolute top-4 right-4 p-2 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-white transition-colors cursor-pointer z-20"
                aria-label="Close lead capture dialog"
              >
                <X size={18} />
              </button>

              {/* Decorative Forge Glow Banner */}
              <div className="relative h-16 bg-gradient-to-r from-amber-700 via-stone-800 to-amber-900 px-6 flex flex-col justify-end overflow-hidden">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#f59e0b_1px,transparent_1px)] [background-size:16px_16px]" />
              </div>

              {/* Modal Content Body */}
              <div className="p-6 sm:p-8 space-y-5">
                {!hasSubscribed ? (
                  <>
                    <div className="space-y-2">
                      <h3 className="text-2xl sm:text-3xl font-heading font-black text-amber-100 tracking-tight leading-tight">
                        Unlock {autoSettings.discountPercent || 10}% Off Your First Quest
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-sans">
                        Join our adventurer dispatch for secret loot drops, campaign apparel releases, and <strong className="text-amber-400">{autoSettings.discountDisplay || '10% off your entire party\'s first order'}</strong> + 100 bonus Forge Embers.
                      </p>
                    </div>

                    {error && (
                      <div className="p-3 bg-red-950/60 border border-red-500/40 rounded-xl text-red-200 text-xs font-semibold flex items-center gap-2">
                        <X size={14} className="text-red-400 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                      {/* Email Input */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-300/90 mb-1.5">
                          Adventurer Email Address <span className="text-amber-400">*</span>
                        </label>
                        <div className="relative">
                          <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="e.g. dungeonmaster@guild.com"
                            className="w-full pl-10 pr-4 py-3 bg-stone-800/90 border border-stone-700 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                          />
                        </div>
                      </div>

                      {/* Name / Gamer Tag Input (Optional) */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-300 mb-1.5">
                          Hero Handle / Name <span className="text-stone-500 font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Sarah the Spellcaster"
                          className="w-full px-4 py-2.5 bg-stone-800/90 border border-stone-700 rounded-xl text-sm text-white placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                        />
                      </div>

                      {/* Interests Selector Pills */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-300 mb-2">
                          What gear does your party love?
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {[
                            'Tees & Hoodies',
                            'Party Adventure Kits',
                            'Tavern Mugs',
                            'Bags of Holding'
                          ].map(item => {
                            const isSelected = selectedInterests.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleInterest(item)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                                    : 'bg-stone-800 text-stone-400 hover:text-stone-200 border border-stone-700'
                                }`}
                              >
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Agreement Checkbox */}
                      <div className="flex items-start gap-2.5 pt-1">
                        <input
                          type="checkbox"
                          id="lead-capture-terms"
                          checked={agreeTerms}
                          onChange={(e) => setAgreeTerms(e.target.checked)}
                          className="mt-0.5 rounded bg-stone-800 border-stone-600 text-amber-500 focus:ring-amber-500 cursor-pointer"
                        />
                        <label htmlFor="lead-capture-terms" className="text-[11px] text-stone-400 leading-normal cursor-pointer">
                          Send me secret loot coupons and guild updates. Unsubscribe in 1-click anytime.
                        </label>
                      </div>

                      {/* Submit Button */}
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-sm tracking-wide rounded-xl shadow-lg shadow-amber-500/20 hover:shadow-amber-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {loading ? (
                          <div className="flex items-center gap-2">
                            <span className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                            <span>Dispatching Welcome Scroll...</span>
                          </div>
                        ) : (
                          <>
                            <Zap size={16} className="fill-stone-950" />
                            <span>Claim My 10% Off & Guild Perks</span>
                            <ArrowRight size={16} />
                          </>
                        )}
                      </button>

                      <p className="text-[10px] text-stone-500 text-center flex items-center justify-center gap-1.5 pt-1">
                        <ShieldCheck size={12} className="text-emerald-400" />
                        <span>Saved to your private guild dispatch. We never sell your data.</span>
                      </p>
                    </form>
                  </>
                ) : (
                  /* Post-Submission Success / Coupon Reveal State */
                  <div className="space-y-6 text-center py-2">
                    <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 text-amber-400 mx-auto flex items-center justify-center shadow-lg shadow-amber-500/10">
                      <CheckCircle2 size={32} />
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-2xl font-heading font-black text-amber-300">
                        {isResubscription ? '⚔️ Welcome Back to the Guild!' : '🎉 Welcome to the Adventurer Guild!'}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-sans max-w-sm mx-auto">
                        {isResubscription ? (
                          <>
                            Your guild dispatch preferences have been updated for <strong className="text-white">{subscribedEmail || email}</strong>.
                            <span className="block mt-1.5 text-[11px] text-amber-300/90 font-mono">
                              🛡️ Note: Welcome bonus Forge Embers are limited to 1 claim per adventurer and were credited on your initial enrollment.
                            </span>
                          </>
                        ) : (
                          <>
                            Your welcome scroll and 100 bonus Forge Embers have been dispatched to <strong className="text-white">{subscribedEmail || email}</strong>.
                          </>
                        )}
                      </p>
                    </div>

                    {/* Reveal Promo Code Card */}
                    <div className="bg-stone-800/90 border-2 border-dashed border-amber-400/60 rounded-2xl p-4.5 flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="text-left">
                        <span className="block text-[10px] uppercase tracking-wider text-amber-400/80 font-mono font-black">
                          {autoSettings.discountDisplay || 'Your 10% Off Welcome Code'}
                        </span>
                        <span className="text-2xl font-mono font-black text-white tracking-widest">
                          {activePromoCode}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyCoupon}
                        className={`w-full sm:w-auto px-5 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
                          copiedCode
                            ? 'bg-emerald-500 text-stone-950'
                            : 'bg-amber-500 hover:bg-amber-400 text-stone-950 hover:scale-105'
                        }`}
                      >
                        {copiedCode ? (
                          <>
                            <Check size={16} />
                            <span>Copied to Clipboard!</span>
                          </>
                        ) : (
                          <>
                            <Copy size={16} />
                            <span>Copy & Apply Code</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Automatic Email Notification Badge */}
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200 flex items-center justify-center gap-2 font-sans">
                      <Mail size={15} className="text-amber-400 shrink-0" />
                      <span>An automated scroll with code <strong className="text-white font-mono">{activePromoCode}</strong> has also been sent to <strong className="text-white">{subscribedEmail || email}</strong>!</span>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleDismiss}
                        className="w-full py-3 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-xl transition-all cursor-pointer"
                      >
                        Start Exploring Realm Gear
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
