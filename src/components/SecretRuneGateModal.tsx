import React, { useState } from 'react';
import { 
  Key, 
  Lock, 
  Unlock, 
  X, 
  Sparkles, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight,
  ShieldAlert
} from 'lucide-react';
import { SecretLink } from '../types';
import { validateSecretToken, saveUnlockedSessionToken, recordSecretLinkUsage, getLocalSecretLinks } from '../lib/secretLinks';

interface SecretRuneGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  allLinks: SecretLink[];
  onUnlockSuccess: (link: SecretLink) => void;
  isFullPageGate?: boolean;
  targetName?: string;
}

export default function SecretRuneGateModal({
  isOpen,
  onClose,
  allLinks,
  onUnlockSuccess,
  isFullPageGate = false,
  targetName
}: SecretRuneGateModalProps) {
  const [candidateCode, setCandidateCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successLink, setSuccessLink] = useState<SecretLink | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  if (!isOpen && !isFullPageGate) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateCode.trim()) {
      setErrorMsg('Please enter a secret rune code or link token');
      return;
    }

    setIsVerifying(true);
    setErrorMsg('');

    try {
      // Validate with fallback to local archive if allLinks is not yet populated
      const pool = (allLinks && allLinks.length > 0) ? allLinks : getLocalSecretLinks();
      const result = validateSecretToken(candidateCode.trim(), pool);
      if (!result.valid || !result.link) {
        setErrorMsg(result.error || 'The secret rune was not recognized in the archives.');
        setIsVerifying(false);
        return;
      }

      // Valid! Save session and record usage
      const link = result.link;
      if (link.token) saveUnlockedSessionToken(link.token);
      if (link.passcode) saveUnlockedSessionToken(link.passcode);
      if (link.id) saveUnlockedSessionToken(link.id);
      await recordSecretLinkUsage(link.id);

      setSuccessLink(link);
      setTimeout(() => {
        onUnlockSuccess(link);
        if (!isFullPageGate) onClose();
      }, 1200);
    } catch (err) {
      setErrorMsg('An error occurred while verifying the secret key.');
    } finally {
      setIsVerifying(false);
    }
  };

  const content = (
    <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full p-6 text-center space-y-6 shadow-2xl border border-stone-200 dark:border-stone-800 relative">
      {!isFullPageGate && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl cursor-pointer"
        >
          <X size={18} />
        </button>
      )}

      {/* Rune Gate Icon */}
      <div className="w-16 h-16 rounded-3xl bg-amber-500/20 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/30 shadow-inner">
        {successLink ? <Unlock size={32} className="text-emerald-500 animate-bounce" /> : <Lock size={32} />}
      </div>

      <div>
        <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
          Citadel Vault Gate
        </span>
        <h3 className="text-xl font-black font-heading text-stone-900 dark:text-stone-100 mt-1">
          {targetName ? `Restricted Realm: ${targetName}` : 'Enter Secret Rune Passcode'}
        </h3>
        <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto mt-1">
          {targetName 
            ? 'This special listing or page is protected by a Secret Link. Enter your passcode or token below to unlock it.' 
            : 'If a Guild Master or administrator shared a secret link or passcode with you, enter it below to reveal your exclusive options.'}
        </p>
      </div>

      {successLink ? (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 space-y-2 animate-fade-in">
          <CheckCircle2 size={24} className="mx-auto text-emerald-500" />
          <h4 className="text-sm font-black">
            Access Granted: {successLink.recipientName}!
          </h4>
          <p className="text-xs">
            Unlocking exclusive armory options and tailored specifications...
          </p>
        </div>
      ) : (
        <form onSubmit={handleVerify} className="space-y-4">
          <div className="space-y-1 text-left">
            <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
              Secret Passcode or URL Token
            </label>
            <div className="relative">
              <Key size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                autoFocus
                placeholder="e.g. EMERALD2026 or guild-vip-preview"
                value={candidateCode}
                onChange={(e) => {
                  setCandidateCode(e.target.value);
                  setErrorMsg('');
                }}
                className="w-full pl-10 pr-4 py-3 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-2xl text-sm font-mono font-bold text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs text-left border border-rose-500/20">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-2 pt-2">
            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{isVerifying ? 'Verifying Cipher...' : 'Unlock Exclusive Access'}</span>
              <ArrowRight size={15} />
            </button>

            {!isFullPageGate && (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 text-xs font-bold text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* Presets Hint */}
      <div className="pt-2 text-[11px] text-stone-400">
        Try sample codes: <code className="bg-stone-100 dark:bg-stone-800 px-1 py-0.5 rounded text-amber-600">EMERALD2026</code> or <code className="bg-stone-100 dark:bg-stone-800 px-1 py-0.5 rounded text-amber-600">VANCE77</code>
      </div>
    </div>
  );

  if (isFullPageGate) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        {content}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      {content}
    </div>
  );
}
