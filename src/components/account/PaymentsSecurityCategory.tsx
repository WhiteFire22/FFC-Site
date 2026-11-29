import React from 'react';
import { CreditCard, Plus, Trash2, Lock, ShieldCheck, Check, Smile, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import MfaSecuritySettings from '../MfaSecuritySettings';

interface PaymentsSecurityCategoryProps {
  activeSubcategory: string;
  paymentCards: any[];
  onAddCardClick: () => void;
  onSetDefaultCard: (id: string) => void;
  onRemoveCard: (id: string) => void;
  tempConsent: 'none' | 'selected' | 'all';
  setTempConsent: (c: 'none' | 'selected' | 'all') => void;
  onConfirmConsent: () => void;
  updatingConsent: boolean;
  profile: any;
}

export default function PaymentsSecurityCategory({
  activeSubcategory,
  paymentCards,
  onAddCardClick,
  onSetDefaultCard,
  onRemoveCard,
  tempConsent,
  setTempConsent,
  onConfirmConsent,
  updatingConsent,
  profile
}: PaymentsSecurityCategoryProps) {
  return (
    <div className="space-y-6">
      {/* SUBCATEGORY: SAVED PAYMENT METHODS */}
      {activeSubcategory === 'payments' && (
        <div id="payment-section" className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center">
                <CreditCard size={24} />
              </div>
              <div>
                <h3 className="text-xl font-heading font-black text-stone-900 dark:text-stone-100">Saved Payment Methods</h3>
                <p className="text-xs text-gray-500 dark:text-stone-400">Manage payment methods tokenized via Stripe secure vaults.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onAddCardClick}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Plus size={16} /> Add Payment Method
            </button>
          </div>

          <div className="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 p-5 rounded-2xl border border-emerald-500/15 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
            <div className="flex items-center gap-2 font-black uppercase tracking-wider mb-1.5">
              <Lock size={12} className="text-emerald-600 dark:text-emerald-400 animate-pulse" />
              <span>🔒 Stripe Secured Vault Connection</span>
            </div>
            Your sensitive card numbers are fully tokenized at source and direct-passed into Stripe. Fantasy Forge Creations does not store raw numbers, CVV codes, or full authorization credentials on its local servers.
          </div>

          <div className="space-y-4">
            {paymentCards.map((card) => (
              <div 
                key={card.id}
                className={cn(
                  "p-5 rounded-[24px] border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden",
                  card.isDefault 
                    ? "border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 shadow-xs" 
                    : "border-stone-150 dark:border-stone-800 bg-white dark:bg-stone-850"
                )}
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-10 bg-gray-50 dark:bg-stone-800 rounded-lg flex items-center justify-center p-2 border border-gray-200 dark:border-stone-700 shrink-0 select-none">
                    {card.brand === 'visa' ? (
                      <span className="text-blue-800 dark:text-blue-400 font-extrabold italic text-sm tracking-tight">VISA</span>
                    ) : card.brand === 'mastercard' ? (
                      <div className="flex -space-x-2">
                        <div className="w-5 h-5 rounded-full bg-red-500 opacity-80" />
                        <div className="w-5 h-5 rounded-full bg-yellow-500 opacity-80" />
                      </div>
                    ) : (
                      <span className="text-gray-500 dark:text-stone-300 font-bold text-xs">AMEX</span>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">•••• •••• •••• {card.last4}</span>
                      {card.isDefault && (
                        <span className="text-[9px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-black uppercase tracking-widest">DEFAULT</span>
                      )}
                    </div>
                    <p className="text-xs text-stone-400 font-bold">
                      EXPIRES: {card.expMonth}/{card.expYear} • CARDMEMBER: {card.name?.toUpperCase()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center z-10">
                  {!card.isDefault && (
                    <button
                      type="button"
                      onClick={() => onSetDefaultCard(card.id)}
                      className="p-1.5 px-3 bg-stone-100 dark:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 hover:text-emerald-600 rounded-lg transition-colors cursor-pointer"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveCard(card.id)}
                    className="p-2 text-stone-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                    title="Remove payment card"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}

            {paymentCards.length === 0 && (
              <div className="p-12 text-center text-stone-400 border-2 border-dashed border-stone-200 dark:border-stone-800 rounded-3xl flex flex-col items-center gap-3">
                <CreditCard size={40} className="text-stone-300 dark:text-stone-600" />
                <p className="font-bold text-xs">No saved funding sources found.</p>
                <button
                  type="button"
                  onClick={onAddCardClick}
                  className="text-emerald-600 dark:text-emerald-400 hover:underline text-xs font-bold cursor-pointer"
                >
                  Set up your first card now
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBCATEGORY: 2FA & MFA SECURITY */}
      {activeSubcategory === 'security' && (
        <div id="mfa-security-section">
          <MfaSecuritySettings />
        </div>
      )}

      {/* SUBCATEGORY: PRIVACY & PROMOTIONAL CONSENT */}
      {activeSubcategory === 'privacy' && (
        <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex items-center gap-3 pb-6 border-b border-gray-100 dark:border-stone-800">
            <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Smile size={24} />
            </div>
            <div>
              <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                Privacy & Image Rights
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400">
                Choose how your custom-created product images are displayed on guild quest-boards.
              </p>
            </div>
          </div>

          <div className="p-5 bg-amber-50/50 dark:bg-stone-850 rounded-2xl border border-amber-200/60 dark:border-stone-750 space-y-2">
            <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
              Earn bonus Forge Embers when consenting to feature your custom family gear in our community showcase!
            </p>
          </div>

          <div className="grid gap-3">
            {[
              { id: 'all', title: 'I Love to Share!', desc: 'All my uploaded custom gear images may be featured.', bonus: 100 },
              { id: 'selected', title: 'Pick & Choose', desc: 'Only images I specifically flag can be used.', bonus: 50 },
              { id: 'none', title: 'Keep it Private', desc: 'Do not use any of my images for marketing.', bonus: 0 },
            ].map((option) => {
              const currentMax = profile?.maxMarketingBonusGranted || 0;
              const delta = Math.max(0, option.bonus - currentMax);
              const isSelected = tempConsent === option.id;

              return (
                <button 
                  key={option.id}
                  type="button"
                  onClick={() => setTempConsent(option.id as any)}
                  className={cn(
                    "flex items-center justify-between p-5 rounded-2xl border-2 transition-all text-left cursor-pointer",
                    isSelected 
                      ? "border-amber-500 bg-amber-50/40 dark:bg-amber-950/20" 
                      : "border-stone-200 dark:border-stone-800 hover:border-amber-400/40 bg-white dark:bg-stone-850"
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100">{option.title}</h4>
                      {delta > 0 && (
                        <span className="text-[10px] bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 px-2 py-0.5 rounded-full font-black">
                          +{delta} EMBERS
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{option.desc}</p>
                  </div>
                  {isSelected && <Check className="text-amber-600 dark:text-amber-400 shrink-0" size={20} />}
                </button>
              );
            })}
          </div>

          <div className="pt-2">
            <button
              type="button"
              disabled={updatingConsent}
              onClick={onConfirmConsent}
              className="px-6 py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {updatingConsent && <Loader2 size={16} className="animate-spin" />}
              <span>Save Privacy Selection</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
