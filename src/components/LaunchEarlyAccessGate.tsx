import React, { useState, useEffect } from 'react';
import { 
  Flame, 
  Lock, 
  Unlock, 
  Sparkles, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  ShieldCheck, 
  Gift, 
  Mail, 
  User as UserIcon,
  Zap,
  Award,
  ChevronRight,
  AlertCircle
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { 
  claimLaunchEarlyAccess, 
  recordEarlyAccessUnlock, 
  hasClaimedLaunchReward 
} from '../lib/launchEarlyAccess';

interface LaunchEarlyAccessGateProps {
  pageId: string;
  pageTitle?: string;
  headline?: string;
  subtitle?: string;
  launchDate?: string;
  embersReward?: number;
  partnerBadge?: string;
  onUnlocked: () => void;
  isAdminPreview?: boolean;
}

export default function LaunchEarlyAccessGate({
  pageId,
  pageTitle = 'Exclusive Guild Founder Launch',
  headline,
  subtitle,
  launchDate = '2026-11-25T18:00:00Z',
  embersReward = 50,
  partnerBadge = 'Exclusive Guild Collaborative Launch',
  onUnlocked,
  isAdminPreview = false
}: LaunchEarlyAccessGateProps) {
  const { user, profile, addCredits, updateNewsletterSubscription } = useFirebase();

  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => (user?.email || profile?.email || ''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ embers: number; message: string } | null>(null);
  const [showAlreadySubscribed, setShowAlreadySubscribed] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState('');

  // Live countdown timer state
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isPast: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const targetTime = new Date(launchDate).getTime();
      const now = new Date().getTime();
      const difference = targetTime - now;

      if (isNaN(targetTime) || difference <= 0) {
        // Fallback default: 5 days from now if past or invalid
        const fallbackTarget = now + (5 * 24 * 60 * 60 * 1000) + (14 * 60 * 60 * 1000);
        const diffFallback = fallbackTarget - now;
        setTimeLeft({
          days: Math.floor(diffFallback / (1000 * 60 * 60 * 24)),
          hours: Math.floor((diffFallback / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((diffFallback / 1000 / 60) % 60),
          seconds: Math.floor((diffFallback / 1000) % 60),
          isPast: false
        });
        return;
      }

      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
        isPast: false
      });
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [launchDate]);

  // Handle subscriber submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setError('Please provide a valid email address to unlock early access.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await claimLaunchEarlyAccess({
        email: cleanEmail,
        name,
        pageId,
        pageTitle,
        embersReward,
        user,
        profile,
        addCredits,
        updateNewsletterSubscription
      });

      if (!result.success) {
        setError(result.message || 'Failed to claim early access. Please try again.');
        setLoading(false);
        return;
      }

      // Show celebratory confirmation
      setSuccessInfo({
        embers: result.awardedEmbers,
        message: result.message
      });

      // Brief moment for animation celebration, then trigger unlock
      setTimeout(() => {
        onUnlocked();
      }, 1600);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  // Handle returning subscriber fast unlock
  const handleVerifyExistingSubscriber = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = verifyEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setError('Please enter the email address you previously subscribed with.');
      return;
    }

    recordEarlyAccessUnlock(pageId, cleanEmail);
    setSuccessInfo({
      embers: 0,
      message: 'VIP email verified! Welcome back to early access.'
    });
    setTimeout(() => {
      onUnlocked();
    }, 1000);
  };

  const displayHeadline = headline || "Unlock Early Access: The Limited Founder's Armory";
  const displaySubtitle = subtitle || "Subscribe to our VIP email list to gain immediate early access to our limited founder run before the general public, plus claim a one-time reward of 50 Forge Embers ($5 in store credits) automatically.";

  return (
    <div className="relative min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950 text-stone-100">
      {/* Ambient background glow & particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-amber-500/10 blur-[140px] rounded-full" />
        <div className="absolute bottom-10 left-10 w-96 h-96 bg-rose-600/10 blur-[120px] rounded-full" />
        <div className="absolute top-10 right-10 w-80 h-80 bg-amber-600/10 blur-[120px] rounded-full" />
        {/* Subtle grid pattern */}
        <div 
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
            backgroundSize: '32px 32px'
          }}
        />
      </div>

      <div className="relative z-10 max-w-4xl w-full mx-auto">
        {/* Admin preview notice if active */}
        {isAdminPreview && (
          <div className="mb-6 p-3 rounded-2xl bg-indigo-950/80 border border-indigo-700/60 text-indigo-200 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2 font-mono">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
              <strong>Admin Mode:</strong> You are currently viewing the Early Access Gate as a visitor would see it before unlocking.
            </span>
            <button
              onClick={onUnlocked}
              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg transition-colors cursor-pointer text-xs"
            >
              Skip Gate (Preview Full Page) →
            </button>
          </div>
        )}

        {/* Main Gate Card */}
        <div className="bg-stone-900/90 backdrop-blur-xl border border-stone-800 rounded-3xl sm:rounded-[2.5rem] shadow-2xl p-6 sm:p-10 lg:p-12 text-center relative overflow-hidden">
          {/* Top Edge Ember Accent */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500" />

          {/* Partner & Launch Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-mono font-bold tracking-wide">
              <Zap size={13} className="text-amber-400 fill-amber-400" />
              <span>{partnerBadge}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-mono font-bold tracking-wide">
              <Lock size={12} className="text-rose-400" />
              <span>VIP Early Access Window Active</span>
            </div>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black font-heading text-white tracking-tight leading-tight max-w-3xl mx-auto mb-4">
            {displayHeadline}
          </h1>

          {/* Subtitle */}
          <p className="text-stone-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed mb-8">
            {displaySubtitle}
          </p>

          {/* Prominent Dollar Discount Bounty Card */}
          <div className="mb-4 max-w-xl mx-auto p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-950/70 via-stone-900 to-amber-950/70 border border-amber-500/40 shadow-lg relative overflow-hidden group">
            <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-amber-500/10 rounded-full blur-xl pointer-events-none" />
            <div className="flex items-center gap-4 text-left">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-amber-900/40">
                <Flame size={28} className="fill-white animate-pulse" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-black uppercase tracking-wider text-amber-400">One-Time Founder Reward</span>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-500/30 font-mono">100% Free</span>
                </div>
                <h3 className="text-lg sm:text-2xl font-black text-white font-heading tracking-tight">
                  $5.00 Instant Store Credit
                </h3>
                <p className="text-xs text-stone-300 leading-snug">
                  Secured to your email upon subscribing. Automatically applied at checkout as a $5.00 discount off your order.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Explanation: What are Loyalty Embers? */}
          <div className="mb-8 max-w-xl mx-auto p-3.5 sm:p-4 rounded-2xl bg-stone-950/80 border border-amber-500/30 text-left">
            <div className="flex items-center gap-2 mb-1.5 text-amber-300 font-mono text-xs font-bold">
              <Sparkles size={14} className="text-amber-400 shrink-0" />
              <span>What are Loyalty Embers? (Quick Guide)</span>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed font-sans">
              Our loyalty system is simple: <strong>Every 10 Forge Embers = $1.00 USD store credit</strong>. When you subscribe today, <strong>50 Embers ($5.00 value)</strong> are automatically added to your wallet. You will also earn more Embers with every purchase to stack even bigger discounts on future gear!
            </p>
          </div>

          {/* Live Countdown Timer */}
          <div className="mb-8 max-w-lg mx-auto">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-stone-400 mb-3 flex items-center justify-center gap-1.5">
              <Clock size={13} className="text-amber-500" />
              <span>Public Launch Drops In</span>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:gap-4 text-center">
              {[
                { label: 'Days', val: timeLeft.days },
                { label: 'Hours', val: timeLeft.hours },
                { label: 'Minutes', val: timeLeft.minutes },
                { label: 'Seconds', val: timeLeft.seconds }
              ].map((item, idx) => (
                <div key={idx} className="bg-stone-950/90 border border-stone-800 rounded-2xl p-2.5 sm:p-3 shadow-inner">
                  <span className="block text-2xl sm:text-3xl font-black text-amber-400 font-mono">
                    {String(item.val).padStart(2, '0')}
                  </span>
                  <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-stone-400">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Unlock Celebration Banner if successful */}
          {successInfo ? (
            <div className="max-w-md mx-auto p-6 rounded-2xl bg-gradient-to-r from-emerald-950/80 to-amber-950/80 border border-emerald-500/50 text-center animate-fadeIn">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-3">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-xl font-black font-heading text-white mb-1">
                Access Granted!
              </h3>
              <p className="text-xs text-stone-300 mb-3">
                {successInfo.message}
              </p>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold">
                <Sparkles size={13} />
                <span>Opening Launch Vault...</span>
              </div>
            </div>
          ) : (
            <>
              {/* Email Capture Form */}
              <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-3 mb-6">
                {error && (
                  <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-center gap-2 text-left">
                    <AlertCircle size={15} className="shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="relative">
                  <UserIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name (Optional)"
                    className="w-full bg-stone-950/80 border border-stone-800 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-sans"
                  />
                </div>

                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your Email"
                    className="w-full bg-stone-950/80 border border-stone-800 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all font-sans"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white font-black text-sm font-heading tracking-wide uppercase shadow-lg shadow-amber-900/30 hover:shadow-amber-900/50 hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Forging VIP Pass & Crediting $5.00 Store Credit...</span>
                    </>
                  ) : (
                    <>
                      <span>Claim $5.00 Store Credit & Unlock Early Access</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>

              {/* Already Subscribed fast unlock */}
              <div className="text-center mb-8">
                {!showAlreadySubscribed ? (
                  <button
                    type="button"
                    onClick={() => setShowAlreadySubscribed(true)}
                    className="text-xs font-mono text-stone-400 hover:text-amber-400 underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    Already on the VIP email list? Click to verify & unlock →
                  </button>
                ) : (
                  <form onSubmit={handleVerifyExistingSubscriber} className="max-w-sm mx-auto p-4 rounded-2xl bg-stone-950/60 border border-stone-800 mt-2 space-y-2">
                    <p className="text-xs text-stone-300">Enter your subscribed email to verify your early access status:</p>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        required
                        value={verifyEmail}
                        onChange={(e) => setVerifyEmail(e.target.value)}
                        placeholder="Your Email"
                        className="flex-1 bg-stone-900 border border-stone-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-amber-400 text-xs font-bold rounded-lg transition-colors cursor-pointer font-mono"
                      >
                        Unlock
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}

          {/* 4 Pillars of Early Access Value */}
          <div className="pt-8 border-t border-stone-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
            {[
              {
                icon: Zap,
                title: "Skip The Line",
                desc: "Instant access to limited launch inventory before general public release."
              },
              {
                icon: Flame,
                title: "$5.00 Instant Credit",
                desc: "Automatic $5.00 discount (50 Forge Embers) applied right away. (10 Embers = $1.00 credit)."
              },
              {
                icon: Award,
                title: "VIP Launch Pricing",
                desc: "Special founder-only bundle rates and early bird promo discount code."
              },
              {
                icon: ShieldCheck,
                title: "Guaranteed First Run",
                desc: "Priority direct-to-garment print queue with tracked courier teleport delivery."
              }
            ].map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <div key={idx} className="p-3.5 rounded-xl bg-stone-950/50 border border-stone-800/80 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white font-heading">{pillar.title}</h4>
                    <p className="text-[11px] text-stone-400 leading-snug mt-0.5">{pillar.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Privacy & Anti-Spam Guarantee */}
          <p className="text-[10px] text-stone-500 font-mono mt-6 text-center">
            🔒 Ironclad Privacy Guarantee: No spam, unsubscribe anytime in 1-click. Strictly 1 $5.00 credit claim per customer.
          </p>
        </div>
      </div>
    </div>
  );
}
