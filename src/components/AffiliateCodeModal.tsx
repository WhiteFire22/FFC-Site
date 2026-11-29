import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { ShieldCheck, Sparkles, X, ArrowRight, AlertCircle, CheckCircle2, Search, Award } from 'lucide-react';
import { cn } from '../lib/utils';

interface AffiliateCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyCode: (code: string, affiliateName?: string) => void;
  currentCode?: string | null;
}

export default function AffiliateCodeModal({
  isOpen,
  onClose,
  onApplyCode,
  currentCode
}: AffiliateCodeModalProps) {
  const [inputCode, setInputCode] = useState(currentCode || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successAffiliate, setSuccessAffiliate] = useState<{ name: string; code: string } | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = inputCode.trim().toUpperCase();
    if (!cleanCode) {
      setError('Please enter a valid guild or promoter code.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const q = query(collection(db, 'affiliates'), where('code', '==', cleanCode));
      const snap = await getDocs(q);

      if (snap.empty) {
        setError(`No active guild or promoter found for code "${cleanCode}". Please verify spelling.`);
        setLoading(false);
        return;
      }

      const affData = snap.docs[0].data();
      if (affData.status === 'suspended') {
        setError(`The promoter code "${cleanCode}" is currently inactive.`);
        setLoading(false);
        return;
      }

      const promoterName = affData.userName || affData.code;
      setSuccessAffiliate({ name: promoterName, code: cleanCode });
      
      // Store in localStorage
      localStorage.setItem('fantasy_forge_affiliate_ref', cleanCode);
      
      onApplyCode(cleanCode, promoterName);
    } catch (err: any) {
      console.error("Error looking up affiliate code:", err);
      setError("An unexpected error occurred while verifying the code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleClearCode = () => {
    localStorage.removeItem('fantasy_forge_affiliate_ref');
    setInputCode('');
    setSuccessAffiliate(null);
    onApplyCode('', undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-md bg-stone-900 border border-amber-900/40 rounded-3xl p-6 sm:p-8 shadow-2xl text-stone-100 overflow-hidden text-left">
        {/* Glow ambient background */}
        <div className="absolute -top-24 -right-24 w-52 h-52 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-52 h-52 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
            <Award size={24} />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-500 block">
              Guild & Promoter Portal
            </span>
            <h2 className="text-xl font-heading font-black text-amber-100">
              Enter Promoter Code
            </h2>
          </div>
        </div>

        <p className="text-xs text-stone-400 leading-relaxed mb-6">
          Were you referred by a fellow champion, streamer, or guildmate? Enter their unique code below to unlock their curated armory recommendations and guild initiation perks.
        </p>

        {/* Success Confirmation state */}
        {successAffiliate ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 size={16} className="text-emerald-400" />
                <span className="text-xs font-black uppercase tracking-wider">Promoter Verified!</span>
              </div>
              <p className="text-sm font-semibold text-emerald-100">
                You are now aligned under <strong className="text-amber-300 font-bold">{successAffiliate.name}</strong> ({successAffiliate.code}).
              </p>
              <p className="text-[11px] text-emerald-300/80 mt-1">
                Referral attribution is active for this session.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 px-4 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-bold transition-all cursor-pointer text-center"
              >
                Continue Browsing
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  // Trigger navigation to landing page
                  window.location.href = `/join/${successAffiliate.code}`;
                }}
                className="flex-1 py-3 px-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>View Their Armory</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-300 mb-2">
                Promoter / Referral Code
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={inputCode}
                  onChange={(e) => {
                    setInputCode(e.target.value.toUpperCase());
                    setError(null);
                  }}
                  placeholder="e.g. DRAGONSLAYER, VALKYRIE"
                  className="w-full px-4 py-3 bg-stone-950/80 border border-amber-900/40 rounded-xl text-amber-200 font-mono font-bold tracking-wider placeholder:text-stone-600 focus:outline-none focus:border-amber-500 transition-colors uppercase text-sm"
                  autoFocus
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500">
                  <Search size={16} />
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {currentCode && (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-800/60 border border-stone-700/50 text-[11px] text-stone-400">
                <span>Current Active Code: <strong className="text-amber-400 font-mono font-bold">{currentCode}</strong></span>
                <button
                  type="button"
                  onClick={handleClearCode}
                  className="text-stone-400 hover:text-red-400 font-bold underline transition-colors cursor-pointer"
                >
                  Clear Code
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !inputCode.trim()}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                  <span>Consulting Guild Codex...</span>
                </>
              ) : (
                <>
                  <Sparkles size={15} />
                  <span>Activate Code & Visit Page</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
