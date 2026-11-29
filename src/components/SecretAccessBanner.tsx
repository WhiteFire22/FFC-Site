import React, { useState } from 'react';
import { 
  Key, 
  Crown, 
  Sparkles, 
  Gift, 
  X, 
  ExternalLink, 
  Info, 
  CheckCircle2, 
  ChevronRight, 
  Lock, 
  Tag, 
  Layers,
  Percent
} from 'lucide-react';
import { SecretLink } from '../types';

interface SecretAccessBannerProps {
  unlockedLinks: SecretLink[];
  onLockLink?: (token: string) => void;
  onNavigateToExclusive?: () => void;
}

export default function SecretAccessBanner({
  unlockedLinks,
  onLockLink,
  onNavigateToExclusive
}: SecretAccessBannerProps) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedLinkIndex, setSelectedLinkIndex] = useState(0);

  if (!unlockedLinks || unlockedLinks.length === 0) return null;

  const currentLink = unlockedLinks[selectedLinkIndex] || unlockedLinks[0];
  const theme = currentLink.bannerTheme || 'obsidian_gold';

  // Theme styling presets
  const themeStyles = {
    obsidian_gold: {
      wrapper: 'bg-gradient-to-r from-stone-950 via-stone-900 to-amber-950 border-amber-500/30 text-stone-100',
      badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      accent: 'text-amber-400',
      btn: 'bg-amber-500 hover:bg-amber-400 text-stone-950'
    },
    emerald_mystic: {
      wrapper: 'bg-gradient-to-r from-stone-950 via-emerald-950 to-stone-900 border-emerald-500/30 text-stone-100',
      badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      accent: 'text-emerald-400',
      btn: 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
    },
    ruby_ember: {
      wrapper: 'bg-gradient-to-r from-stone-950 via-rose-950 to-amber-950 border-rose-500/30 text-stone-100',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      accent: 'text-rose-400',
      btn: 'bg-rose-500 hover:bg-rose-400 text-white'
    },
    royal_amethyst: {
      wrapper: 'bg-gradient-to-r from-stone-950 via-purple-950 to-indigo-950 border-purple-500/30 text-stone-100',
      badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
      accent: 'text-purple-400',
      btn: 'bg-purple-500 hover:bg-purple-400 text-white'
    },
    parchment_scroll: {
      wrapper: 'bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 border-amber-300 text-stone-900 dark:bg-stone-900 dark:text-stone-100 dark:border-stone-800',
      badge: 'bg-amber-200 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300',
      accent: 'text-amber-700 dark:text-amber-400',
      btn: 'bg-amber-700 hover:bg-amber-800 text-white dark:bg-amber-500 dark:text-stone-950'
    }
  }[theme];

  const discount = currentLink.exclusivePerks?.discountPercent;

  return (
    <>
      {/* Top Floating / Fixed VIP Access Bar */}
      <div className={`w-full border-b shadow-md transition-colors duration-200 relative z-30 ${themeStyles.wrapper}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Left: Indicator & Headline */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0 border border-amber-500/30">
              <Key size={16} className={themeStyles.accent} />
            </div>

            <div className="min-w-0 text-center sm:text-left">
              <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${themeStyles.badge}`}>
                  VIP Secret Access: {currentLink.recipientName}
                </span>

                {discount ? (
                  <span className="flex items-center gap-1 text-[11px] font-black text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    <Percent size={11} /> {discount}% VIP Discount Unlocked
                  </span>
                ) : null}

                {unlockedLinks.length > 1 && (
                  <span className="text-[10px] text-stone-400">
                    ({unlockedLinks.length} secrets active)
                  </span>
                )}
              </div>

              <p className="text-xs font-semibold truncate mt-0.5">
                {currentLink.welcomeHeadline || currentLink.title}
                <span className="opacity-75 font-normal ml-1.5 hidden md:inline">
                  — {currentLink.welcomeMessage || 'Exclusive options unlocked across the store'}
                </span>
              </p>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsDetailsOpen(true)}
              className="flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 transition-all cursor-pointer"
            >
              <Info size={13} />
              <span>View Exclusive Options</span>
            </button>

            {onNavigateToExclusive && (
              <button
                onClick={onNavigateToExclusive}
                className={`flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer ${themeStyles.btn}`}
              >
                <span>Browse Vault</span>
                <ChevronRight size={13} />
              </button>
            )}

            {onLockLink && (
              <button
                onClick={() => onLockLink(currentLink.token)}
                className="p-1 rounded-lg text-stone-400 hover:text-white transition-colors cursor-pointer"
                title="Lock Secret Vault (Remove this session token)"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Details & Exclusive Option Ideas Modal */}
      {isDetailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-5">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center border border-amber-500/30">
                  <Crown size={24} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Exclusive Options Dossier
                  </span>
                  <h3 className="text-lg font-black font-heading text-stone-900 dark:text-stone-100">
                    {currentLink.title}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Prepared for: <span className="font-bold text-stone-800 dark:text-stone-200">{currentLink.recipientName}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsDetailsOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-xl cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Switch between multiple unlocked links if applicable */}
            {unlockedLinks.length > 1 && (
              <div className="flex bg-stone-100 dark:bg-stone-800 p-1 rounded-xl gap-1 overflow-x-auto">
                {unlockedLinks.map((l, idx) => (
                  <button
                    key={l.id}
                    onClick={() => setSelectedLinkIndex(idx)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      selectedLinkIndex === idx
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                        : 'text-stone-500 hover:text-stone-900'
                    }`}
                  >
                    {l.recipientName}
                  </button>
                ))}
              </div>
            )}

            {/* Welcome Letter */}
            <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-1.5">
              <h4 className="text-xs font-black text-amber-900 dark:text-amber-300">
                {currentLink.welcomeHeadline || 'Exclusive Invitation'}
              </h4>
              <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                {currentLink.welcomeMessage || 'You have been granted restricted access to custom armor blueprints, bespoke apparel ideas, and private armory selections.'}
              </p>
            </div>

            {/* Exclusive Option Ideas & Specifications */}
            {currentLink.exclusiveOptionsNotes && (
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-amber-500" />
                  <span>Exclusive Option Ideas &amp; Specs</span>
                </h4>
                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 text-xs text-stone-800 dark:text-stone-200 whitespace-pre-line leading-relaxed">
                  {currentLink.exclusiveOptionsNotes}
                </div>
              </div>
            )}

            {/* Active VIP Perks */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <Gift size={13} className="text-emerald-500" />
                <span>Unlocked VIP Perks</span>
              </h4>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {currentLink.exclusivePerks?.discountPercent ? (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-500" />
                    <span>{currentLink.exclusivePerks.discountPercent}% VIP Store Discount</span>
                  </div>
                ) : null}

                {currentLink.exclusivePerks?.freeShipping ? (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-500" />
                    <span>Free Realm Teleport Delivery</span>
                  </div>
                ) : null}

                {currentLink.exclusivePerks?.priorityForging ? (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-500" />
                    <span>Priority Blacksmith Rush</span>
                  </div>
                ) : null}

                {currentLink.exclusivePerks?.customGift ? (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-500" />
                    <span>Complimentary {currentLink.exclusivePerks.customGift}</span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Scope explanation */}
            <p className="text-[11px] text-stone-400 text-center italic">
              Your secret access persists while you browse and order. Exclusive items and perks will remain active in your cart.
            </p>

            <button
              onClick={() => {
                setIsDetailsOpen(false);
                if (onNavigateToExclusive) onNavigateToExclusive();
              }}
              className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shadow-md transition-all cursor-pointer"
            >
              Explore Unlocked Armory Options
            </button>
          </div>
        </div>
      )}
    </>
  );
}
