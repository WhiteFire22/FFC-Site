import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldCheck, 
  Lock, 
  KeyRound, 
  AlertCircle, 
  ArrowRight, 
  LogOut, 
  Loader2, 
  Sparkles, 
  CheckCircle2, 
  Fingerprint,
  Smartphone
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';

interface MfaChallengeModalProps {
  isOpen: boolean;
}

export default function MfaChallengeModal({ isOpen }: MfaChallengeModalProps) {
  const { user, profile, verifyMfaSession, verifyPasskeySession, logout } = useFirebase();
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [backupCodeInput, setBackupCodeInput] = useState('');
  const [useBackupMode, setUseBackupMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const hasPasskeys = Boolean(profile?.passkeys && profile.passkeys.length > 0);

  useEffect(() => {
    if (isOpen && !useBackupMode) {
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 150);
    }
  }, [isOpen, useBackupMode]);

  // If user has a registered passkey, automatically trigger the biometric prompt on sign-in
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isOpen && hasPasskeys && !useBackupMode && !success && !passkeyLoading) {
      timer = setTimeout(() => {
        handlePasskeyAuth();
      }, 350);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isOpen, hasPasskeys]);

  if (!isOpen) return null;

  const handlePasskeyAuth = async () => {
    setError(null);
    setPasskeyLoading(true);
    try {
      const res = await verifyPasskeySession();
      if (res.success) {
        setSuccess(true);
      } else {
        setError(res.error || 'Passkey verification cancelled or failed.');
      }
    } catch (err: any) {
      setError(err?.message || 'Passkey verification failed.');
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handleDigitChange = (index: number, val: string) => {
    const clean = val.replace(/\D/g, '');
    if (!clean) {
      const newDigits = [...digits];
      newDigits[index] = '';
      setDigits(newDigits);
      return;
    }

    // Handle multi-character paste
    if (clean.length > 1) {
      const pasteDigits = clean.slice(0, 6).split('');
      const newDigits = [...digits];
      pasteDigits.forEach((d, i) => {
        if (i < 6) newDigits[i] = d;
      });
      setDigits(newDigits);
      const focusIndex = Math.min(pasteDigits.length, 5);
      inputRefs.current[focusIndex]?.focus();
      if (pasteDigits.length === 6) {
        attemptVerify(newDigits.join(''));
      }
      return;
    }

    const newDigits = [...digits];
    newDigits[index] = clean;
    setDigits(newDigits);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else {
      const fullCode = newDigits.join('');
      if (fullCode.length === 6) {
        attemptVerify(fullCode);
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const attemptVerify = async (code: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await verifyMfaSession(code);
      if (res.success) {
        setSuccess(true);
      } else {
        setError(res.error || 'Invalid code. Please verify your LastPass / Authenticator app and try again.');
        setDigits(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
      }
    } catch (err: any) {
      setError(err?.message || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBackupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupCodeInput.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await verifyMfaSession(backupCodeInput.trim());
      if (res.success) {
        setSuccess(true);
      } else {
        setError(res.error || 'Invalid emergency backup code. Please check your spelling.');
      }
    } catch (err: any) {
      setError(err?.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden text-slate-100"
      >
        {/* Glow ambient background */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        <div className="relative z-10">
          {/* Header Badge */}
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/30 border border-amber-300/40">
            <ShieldCheck size={28} className="text-slate-950 stroke-[2.5]" />
          </div>

          <div className="text-center mb-5">
            <h3 className="font-heading font-black text-2xl text-amber-400 tracking-tight flex items-center justify-center gap-2">
              Identity Verification
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed max-w-xs mx-auto">
              Account security active for <strong className="text-slate-200">{user?.email}</strong>.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start gap-3 text-rose-300 text-xs">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 size={48} className="text-emerald-400 mx-auto animate-bounce" />
              <p className="text-base font-bold text-emerald-300">Authentication Verified!</p>
              <p className="text-xs text-slate-400">Entering your adventurer dashboard...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Option 1: Passkey Biometrics Instant Unlock (if registered) */}
              {hasPasskeys && (
                <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-teal-500/40 space-y-2">
                  <button
                    type="button"
                    onClick={handlePasskeyAuth}
                    disabled={passkeyLoading || loading}
                    className="w-full py-3 px-4 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-teal-600/30 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {passkeyLoading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Prompting Passkey...</span>
                      </>
                    ) : (
                      <>
                        <Fingerprint size={16} className="text-teal-200" />
                        <span>Unlock with Passkey / Touch ID / Face ID</span>
                      </>
                    )}
                  </button>
                  <p className="text-[10px] text-center text-teal-300/80">
                    ✨ Fast 1-click biometric sign-in with your registered hardware/passkey
                  </p>
                </div>
              )}

              {hasPasskeys && (
                <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-wider justify-center">
                  <div className="h-px bg-slate-800 flex-1" />
                  <span>or use 6-digit code</span>
                  <div className="h-px bg-slate-800 flex-1" />
                </div>
              )}

              {!useBackupMode ? (
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-amber-300/80 mb-2.5 text-center">
                    6-Digit LastPass / Authenticator Code
                  </label>

                  {/* 6 Digit Input Group */}
                  <div className="flex justify-center gap-2 sm:gap-2.5 mb-5">
                    {digits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={el => { inputRefs.current[idx] = el; }}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={digit}
                        onChange={e => handleDigitChange(idx, e.target.value)}
                        onKeyDown={e => handleKeyDown(idx, e)}
                        disabled={loading || passkeyLoading}
                        className="w-11 h-13 sm:w-12 sm:h-14 text-center text-2xl font-black rounded-2xl bg-slate-800/90 border-2 border-slate-700 focus:border-amber-400 focus:bg-slate-800 text-amber-300 outline-none transition-all shadow-inner"
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => attemptVerify(digits.join(''))}
                    disabled={loading || passkeyLoading || digits.join('').length !== 6}
                    className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Verifying Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify Code</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>

                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setUseBackupMode(true);
                        setError(null);
                      }}
                      className="text-[11px] text-amber-400/90 hover:text-amber-300 underline font-medium cursor-pointer transition-colors"
                    >
                      Lost your authenticator? Use an Emergency Backup Code
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBackupSubmit} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-amber-300/80 mb-1.5">
                      Emergency Recovery Backup Code
                    </label>
                    <div className="relative">
                      <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="e.g. A3F8-99K2"
                        value={backupCodeInput}
                        onChange={e => setBackupCodeInput(e.target.value.toUpperCase())}
                        className="w-full pl-10 pr-4 py-3 bg-slate-800/90 border border-slate-700 rounded-2xl text-amber-300 placeholder-slate-500 font-mono text-xs tracking-wider outline-none focus:border-amber-400"
                        disabled={loading}
                        autoFocus
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                      Enter one of the emergency recovery codes saved during setup.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !backupCodeInput.trim()}
                    className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Validating Backup Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify with Backup Code</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setUseBackupMode(false);
                        setError(null);
                      }}
                      className="text-xs text-slate-400 hover:text-slate-200 underline cursor-pointer"
                    >
                      ← Return to 6-digit Authenticator Code
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Footer Sign Out Option */}
          <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Wrong account?</span>
            <button
              onClick={() => logout()}
              className="flex items-center gap-1.5 text-rose-400 hover:text-rose-300 font-semibold cursor-pointer transition-colors"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
