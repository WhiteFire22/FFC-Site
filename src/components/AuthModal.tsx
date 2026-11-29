import React, { useState } from 'react';
import { useFirebase } from './FirebaseProvider';
import { motion } from 'motion/react';
import { Mail, Lock, User, ArrowLeft, Loader2, Smile, Flame } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface AuthModalProps {
  onClose: () => void;
  initialMode?: 'login' | 'signup';
}

export default function AuthModal({ onClose, initialMode = 'login' }: AuthModalProps) {
  const { signIn, signUpEmail, signInEmail } = useFirebase();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const formatError = (err: any): string => {
    const code = err?.code || '';
    const msg = err?.message || '';
    if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
      return 'An account with this email already exists. Switch to Log In below.';
    }
    if (code === 'auth/weak-password' || msg.includes('weak-password')) {
      return 'Password is too weak. Please use at least 6 characters.';
    }
    if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential' || msg.includes('invalid-credential')) {
      return 'Invalid email or password. Please try again.';
    }
    if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
      return 'Sign-in window closed before completing.';
    }
    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      return 'Email/Password sign-in has not been enabled yet in the Firebase Console. Please use 1-Click Google Sign-In above, or enable Email/Password in your Firebase Console (Authentication > Sign-in method).';
    }
    return msg || 'Authentication failed';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'signup') {
        if (!name.trim()) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        await signUpEmail(email.trim(), password, name.trim());
      } else {
        await signInEmail(email.trim(), password);
      }
      onClose();
    } catch (err: any) {
      setError(formatError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-stone-900 w-full max-w-md rounded-[40px] shadow-2xl overflow-hidden relative max-h-[90vh] flex flex-col border border-gray-150 dark:border-stone-800"
      >
        <button 
          onClick={onClose}
          className="absolute top-6 left-6 p-2 hover:bg-gray-100 dark:hover:bg-stone-800 rounded-full transition-colors z-10 bg-white/80 dark:bg-stone-800/80 backdrop-blur-sm text-gray-700 dark:text-stone-200"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="p-8 pt-16 overflow-y-auto">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-amber-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4 text-amber-600 dark:text-amber-400">
              <Flame size={32} className="animate-pulse" />
            </div>
            <h2 className="text-3xl font-heading font-black text-gray-900 dark:text-stone-100">
              {mode === 'login' ? 'Welcome Back!' : 'Forge Your Account'}
            </h2>
            <p className="text-gray-500 dark:text-stone-400 text-sm mt-1">Join our guild for exclusive creations and Forge Embers</p>
          </div>

          <div className="flex flex-col gap-3 mb-8">
            <button 
              onClick={async () => {
                try {
                  setError('');
                  await signIn();
                  onClose();
                } catch (err: any) {
                  setError(err.message || 'Google sign-in failed');
                }
              }}
              className="w-full flex items-center justify-center gap-3 py-3 border-2 border-gray-200 dark:border-stone-750 rounded-2xl hover:bg-gray-50 dark:hover:bg-stone-800 transition-all font-bold text-sm text-gray-700 dark:text-stone-200 bg-white dark:bg-stone-850 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
              </svg>
              Sign in with Google
            </button>
          </div>

          <div className="relative mb-8 text-center">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200 dark:border-stone-800"></div></div>
            <span className="relative px-4 bg-white dark:bg-stone-900 text-gray-400 dark:text-stone-500 text-xs font-bold uppercase tracking-widest">or use email</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" size={18} />
                <input 
                  type="text" 
                  placeholder="Full Name" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all font-medium text-sm"
                />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" size={18} />
              <input 
                type="email" 
                placeholder="Email Address" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all font-medium text-sm"
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" size={18} />
              <input 
                type="password" 
                placeholder="Password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full pl-12 pr-4 py-3.5 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-stone-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all font-medium text-sm"
              />
            </div>

            {error && <p className="text-red-500 text-xs font-bold text-center px-4">{error}</p>}

            <button 
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-brand-primary text-white rounded-2xl font-bold text-lg shadow-lg shadow-brand-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : (mode === 'login' ? 'Sign In' : 'Create Account')}
            </button>
          </form>

          <p className="mt-8 text-center text-gray-500 dark:text-stone-400 text-sm">
            {mode === 'login' ? "Don't have an account? " : "Already a member? "}
            <button 
              onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
              className="text-brand-primary font-bold hover:underline cursor-pointer ml-1"
            >
              {mode === 'login' ? 'Sign Up' : 'Log In'}
            </button>
          </p>

          <div className="mt-8 pt-6 border-t border-gray-100 dark:border-stone-800 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-500">
            <Lock size={12} className="text-brand-primary" />
            <span>AES-256 Bit Secured Session</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
