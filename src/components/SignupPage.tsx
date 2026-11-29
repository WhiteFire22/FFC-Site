import React, { useState, useEffect } from 'react';
import { useFirebase } from './FirebaseProvider';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Flame, 
  Shield, 
  Check, 
  Eye, 
  EyeOff, 
  Mail, 
  Lock, 
  User, 
  Sparkles, 
  ArrowRight, 
  Loader2, 
  Gift, 
  LogIn, 
  CheckCircle2, 
  AlertCircle,
  Truck,
  Heart,
  Tag
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import PlayfulLogo from './PlayfulLogo';
import LogoImage from './LogoImage';

interface SignupPageProps {
  initialMode?: 'signup' | 'login';
  onNavigate: (view: string) => void;
  onSuccess?: () => void;
}

export default function SignupPage({ initialMode = 'signup', onNavigate, onSuccess }: SignupPageProps) {
  const { user, profile, signIn, signUpEmail, signInEmail, logout, brandSettings } = useFirebase();
  
  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newsletterOptIn, setNewsletterOptIn] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(true);

  // Synchronize when initialMode changes
  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode]);

  // Translate Firebase errors into helpful, user-friendly guidance
  const formatAuthError = (err: any): string => {
    const code = err?.code || '';
    const msg = err?.message || '';

    if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
      return 'An account with this email already exists. Please switch to Sign In below.';
    }
    if (code === 'auth/weak-password' || msg.includes('weak-password')) {
      return 'Your password is too weak. Please use at least 6 characters with letters and numbers.';
    }
    if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential' || msg.includes('invalid-credential')) {
      return 'Invalid email or password. Please verify your credentials or create a new account.';
    }
    if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
      return 'Sign-in popup was closed before completion. Please try again.';
    }
    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      return 'Email/Password sign-in has not been enabled yet in the Firebase Console. You can sign up instantly with 1-Click Google Sign-In above, or toggle Email/Password ON in your Firebase Console (Authentication > Sign-in method).';
    }
    if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
      return 'Too many attempts detected. Please wait a moment or sign in with Google.';
    }
    if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
      return 'Network connection problem. Please check your internet connection and try again.';
    }
    return msg || 'Authentication could not be completed. Please try again.';
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    try {
      await signIn();
      setSuccessMessage('Welcome to the Guild! 100 Forge Embers have been added to your vault.');
      setTimeout(() => {
        if (onSuccess) onSuccess();
        else onNavigate('account');
      }, 1200);
    } catch (err: any) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Form Validations
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'signup') {
      const trimmedName = name.trim();
      if (!trimmedName) {
        setError('Please enter your full name so we know how to address you in the guild.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please verify your confirm password field.');
        return;
      }
      if (!termsAccepted) {
        setError('Please agree to the Terms of Service and Privacy Policy to create your account.');
        return;
      }
    } else {
      if (!password) {
        setError('Please enter your account password.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        await signUpEmail(trimmedEmail, password, name.trim(), newsletterOptIn);
        setSuccessMessage('🎉 Account created successfully! 100 Forge Embers have been credited to your account.');
      } else {
        await signInEmail(trimmedEmail, password);
        setSuccessMessage('Welcome back to your Vault!');
      }

      setTimeout(() => {
        if (onSuccess) onSuccess();
        else onNavigate('account');
      }, 1200);
    } catch (err: any) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // If user is already authenticated
  if (user && !successMessage) {
    const currentCredits = Number(profile?.smileCredits ?? (profile as any)?.embers ?? 0);
    return (
      <div className="min-h-screen pt-28 pb-16 px-4 flex items-center justify-center bg-brand-bg dark:bg-stone-950 transition-colors">
        <motion.div 
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-3xl p-8 border border-gray-150 dark:border-stone-800 shadow-xl text-center space-y-6"
        >
          <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 size={36} />
          </div>
          <div>
            <h2 className="text-2xl font-heading font-black text-gray-900 dark:text-stone-100">
              Already Signed In
            </h2>
            <p className="text-sm text-gray-500 dark:text-stone-400 mt-1">
              You are currently authenticated as <strong className="text-gray-900 dark:text-stone-200">{user.displayName || user.email}</strong>.
            </p>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-200 dark:border-amber-800/40 text-left flex items-center justify-between">
            <div>
              <p className="text-xs uppercase font-black tracking-wider text-amber-700 dark:text-amber-300">Vault Balance</p>
              <p className="text-xl font-mono font-black text-amber-900 dark:text-amber-200">{currentCredits} Forge Embers</p>
            </div>
            <Flame size={28} className="text-amber-500" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => onNavigate('account')}
              className="w-full py-3.5 px-4 bg-brand-primary text-white rounded-xl font-bold text-sm shadow-md hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <User size={16} />
              <span>Go to Account Vault</span>
            </button>
            <button
              onClick={() => onNavigate('catalog')}
              className="w-full py-3.5 px-4 bg-gray-100 dark:bg-stone-800 text-gray-800 dark:text-stone-200 rounded-xl font-bold text-sm hover:bg-gray-200 dark:hover:bg-stone-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Explore Catalog</span>
              <ArrowRight size={16} />
            </button>
          </div>

          <div className="pt-4 border-t border-gray-100 dark:border-stone-800">
            <button
              onClick={() => logout()}
              className="text-xs text-red-500 hover:text-red-600 font-bold hover:underline cursor-pointer"
            >
              Sign out from this account
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-20 px-4 bg-brand-bg dark:bg-stone-950 transition-colors flex items-center justify-center">
      <div className="w-full max-w-4xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          
          {/* Left Column: Guild Value Proposition & Welcome Perks */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
            className="lg:col-span-5 bg-gradient-to-br from-stone-900 via-stone-850 to-stone-900 text-white p-8 md:p-10 rounded-3xl border border-stone-800 flex flex-col justify-between shadow-2xl relative overflow-hidden"
          >
            {/* Subtle decorative glow */}
            <div className="absolute -top-24 -right-24 w-60 h-60 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-60 h-60 bg-brand-primary/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-8 cursor-pointer" onClick={() => onNavigate('home')}>
                {brandSettings?.logoUrl ? (
                  <LogoImage 
                    src={brandSettings.logoUrl} 
                    alt={brandSettings.companyName || 'Fantasy Forge'} 
                    className="h-9 object-contain"
                  />
                ) : (
                  <PlayfulLogo mode="horizontal" size={48} dark={true} />
                )}
              </div>

              <div className="inline-flex items-center gap-2 bg-amber-500/20 text-amber-300 px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider mb-4 border border-amber-500/30">
                <Gift size={14} className="animate-bounce" />
                <span>Instant 100 Forge Embers</span>
              </div>

              <h1 className="text-3xl md:text-4xl font-heading font-black tracking-tight leading-tight text-white mb-4">
                Forge Your Legend With Us
              </h1>

              <p className="text-stone-300 text-sm leading-relaxed mb-8">
                Join our community of adventurers, collectors, and artisans. An account opens access to instant store credit, saved sizing presets, and exclusive gear drops.
              </p>

              {/* Perks List */}
              <div className="space-y-4">
                {[
                  {
                    icon: <Flame size={18} className="text-amber-400 shrink-0" />,
                    title: '100 Free Forge Embers',
                    desc: 'Instantly credited upon registration for real checkout discounts.'
                  },
                  {
                    icon: <Tag size={18} className="text-emerald-400 shrink-0" />,
                    title: 'Guild Member Pricing',
                    desc: 'Unlock exclusive tag promotions, bundle pricing, and private sales.'
                  },
                  {
                    icon: <Truck size={18} className="text-sky-400 shrink-0" />,
                    title: 'Real-Time Parcel Tracking',
                    desc: 'Real-time production stages and direct carrier delivery updates.'
                  },
                  {
                    icon: <Heart size={18} className="text-rose-400 shrink-0" />,
                    title: 'Persistent Wishlists',
                    desc: 'Save your custom apparel and gear across all your devices.'
                  }
                ].map((perk, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-2xl bg-white/5 border border-white/10">
                    <div className="mt-0.5 p-1.5 bg-white/10 rounded-xl">
                      {perk.icon}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider font-heading">{perk.title}</h4>
                      <p className="text-[11px] text-stone-400 leading-snug mt-0.5">{perk.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative z-10 pt-8 mt-8 border-t border-white/10 flex items-center justify-between text-xs text-stone-400">
              <span className="flex items-center gap-1.5 font-medium">
                <Shield size={14} className="text-amber-400" />
                Zero Spam Guarantee
              </span>
              <span>AES-256 Encrypted</span>
            </div>
          </motion.div>

          {/* Right Column: Interactive Sign Up / Sign In Form */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
            className="lg:col-span-7 bg-white dark:bg-stone-900 p-8 md:p-10 rounded-3xl border border-gray-150 dark:border-stone-800 shadow-xl flex flex-col justify-between"
          >
            <div>
              {/* Mode Toggle Header */}
              <div className="flex items-center justify-between border-b border-gray-150 dark:border-stone-800 pb-4 mb-6">
                <div>
                  <h2 className="text-2xl font-heading font-black text-gray-900 dark:text-stone-100">
                    {mode === 'signup' ? 'Create Guild Account' : 'Sign In to Your Vault'}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
                    {mode === 'signup' 
                      ? 'Takes less than 30 seconds. Claim 100 Forge Embers on signup!' 
                      : 'Access your order history, credits, and custom sizing.'}
                  </p>
                </div>

                {/* Tab Switcher */}
                <div className="flex items-center bg-gray-100 dark:bg-stone-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => { setMode('signup'); setError(null); }}
                    className={cn(
                      "px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer",
                      mode === 'signup' 
                        ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-xs" 
                        : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
                    )}
                  >
                    Sign Up
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('login'); setError(null); }}
                    className={cn(
                      "px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer",
                      mode === 'login' 
                        ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-xs" 
                        : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200"
                    )}
                  >
                    Sign In
                  </button>
                </div>
              </div>

              {/* Success Notification Banner */}
              <AnimatePresence>
                {successMessage && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-6 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-emerald-800 dark:text-emerald-300 text-xs font-bold"
                  >
                    <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
                    <span>{successMessage}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Error Notification Banner */}
              <AnimatePresence>
                {error && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-6 p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs space-y-2"
                  >
                    <div className="flex items-start gap-2.5 font-bold">
                      <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                    {error.includes('switch to Sign In') && (
                      <button
                        type="button"
                        onClick={() => { setMode('login'); setError(null); }}
                        className="text-xs font-black text-red-800 dark:text-red-200 underline ml-6 cursor-pointer"
                      >
                        → Click here to switch to Sign In
                      </button>
                    )}
                    {error.includes('Firebase Console') && (
                      <div className="pt-2 pl-6 space-y-2">
                        <button
                          type="button"
                          onClick={handleGoogleAuth}
                          className="px-3.5 py-1.5 bg-brand-primary text-white font-bold rounded-xl text-xs flex items-center gap-2 hover:opacity-90 transition-all cursor-pointer shadow-xs"
                        >
                          <svg className="w-3.5 h-3.5 shrink-0 fill-current" viewBox="0 0 24 24">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
                          </svg>
                          <span>Sign Up with Google Now (Instant)</span>
                        </button>
                        <p className="text-[11px] text-stone-600 dark:text-stone-300">
                          Or enable <strong>Email/Password</strong> in your Firebase Console under <strong>Authentication &gt; Sign-in method</strong>.
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 1-Click Fast Social Auth */}
              <div className="mb-6">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleAuth}
                  className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-white dark:bg-stone-800 hover:bg-gray-50 dark:hover:bg-stone-750 text-gray-800 dark:text-stone-100 font-bold text-sm rounded-2xl border border-gray-200 dark:border-stone-700 shadow-xs hover:shadow-md transition-all active:scale-[0.99] cursor-pointer"
                >
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
                  </svg>
                  <span>{mode === 'signup' ? '1-Click Sign Up with Google' : 'Sign In with Google'}</span>
                  {mode === 'signup' && (
                    <span className="ml-auto text-[10px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-full">
                      +100 Embers
                    </span>
                  )}
                </button>
              </div>

              {/* Divider */}
              <div className="relative my-6 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200 dark:border-stone-800" />
                </div>
                <span className="relative px-4 bg-white dark:bg-stone-900 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-stone-500">
                  Or register with email
                </span>
              </div>

              {/* Standard Email & Password Form */}
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5 font-heading">
                      Full Name
                    </label>
                    <div className="relative">
                      <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="e.g. Rowena Raven or John Smith"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required={mode === 'signup'}
                        className="w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-sm text-gray-900 dark:text-stone-100 placeholder-gray-400 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all font-medium"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5 font-heading">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="email"
                      placeholder="adventurer@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full pl-11 pr-4 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-sm text-gray-900 dark:text-stone-100 placeholder-gray-400 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all font-medium"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 font-heading">
                      Password
                    </label>
                    {mode === 'login' && (
                      <span className="text-[11px] text-brand-primary font-bold hover:underline cursor-pointer">
                        Forgot Password?
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      className="w-full pl-11 pr-12 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-sm text-gray-900 dark:text-stone-100 placeholder-gray-400 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-stone-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1.5 font-heading">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Re-type password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        className="w-full pl-11 pr-11 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-sm text-gray-900 dark:text-stone-100 placeholder-gray-400 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all font-medium"
                      />
                      {confirmPassword && (
                        <div className="absolute right-4 top-1/2 -translate-y-1/2">
                          {confirmPassword === password ? (
                            <Check size={18} className="text-emerald-500 stroke-[3]" />
                          ) : (
                            <span className="text-[10px] text-red-500 font-bold">mismatch</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Checkboxes for Sign Up */}
                {mode === 'signup' && (
                  <div className="space-y-3 pt-2">
                    <label className="flex items-start gap-3 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newsletterOptIn}
                        onChange={(e) => setNewsletterOptIn(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/20 border-gray-300 dark:border-stone-700"
                      />
                      <span className="text-xs text-gray-600 dark:text-stone-400 leading-normal">
                        Receive exclusive guild discounts, secret seasonal gear drops, and announcements (<strong className="text-amber-600 dark:text-amber-400">+25 bonus Embers</strong>).
                      </span>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded text-brand-primary focus:ring-brand-primary/20 border-gray-300 dark:border-stone-700"
                      />
                      <span className="text-xs text-gray-600 dark:text-stone-400 leading-normal">
                        I accept the{' '}
                        <button 
                          type="button" 
                          onClick={() => onNavigate('terms')} 
                          className="text-brand-primary font-bold underline hover:opacity-80"
                        >
                          Terms of Service
                        </button>{' '}
                        and acknowledge the{' '}
                        <button 
                          type="button" 
                          onClick={() => onNavigate('privacy')} 
                          className="text-brand-primary font-bold underline hover:opacity-80"
                        >
                          Privacy Policy
                        </button>.
                      </span>
                    </label>
                  </div>
                )}

                {/* Primary Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 px-6 mt-4 bg-brand-primary text-white rounded-2xl font-heading font-black text-base shadow-lg shadow-brand-primary/20 hover:scale-[1.01] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      <span>{mode === 'signup' ? 'Forging Account...' : 'Signing In...'}</span>
                    </>
                  ) : (
                    <>
                      {mode === 'signup' ? (
                        <>
                          <Sparkles size={18} />
                          <span>Create Guild Account & Claim 100 Embers</span>
                        </>
                      ) : (
                        <>
                          <LogIn size={18} />
                          <span>Sign In to Vault</span>
                        </>
                      )}
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Bottom Footer Switcher */}
            <div className="pt-6 mt-6 border-t border-gray-150 dark:border-stone-800 text-center">
              <p className="text-sm text-gray-600 dark:text-stone-400">
                {mode === 'signup' ? 'Already have an account?' : "Don't have an account yet?"}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'signup' ? 'login' : 'signup');
                    setError(null);
                  }}
                  className="text-brand-primary font-black hover:underline ml-1 cursor-pointer"
                >
                  {mode === 'signup' ? 'Sign In here' : 'Sign Up for 100 Embers'}
                </button>
              </p>
            </div>
          </motion.div>

        </div>
      </div>
    </div>
  );
}
