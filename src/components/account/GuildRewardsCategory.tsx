import React from 'react';
import { Flame, Award, Shield, Check, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';
import CreatorStudioDashboard from '../CreatorStudioDashboard';
import CustomerTagBadge from '../CustomerTagBadge';
import { CustomerTagRule } from '../../lib/customerTags';

interface GuildRewardsCategoryProps {
  activeSubcategory: string;
  profile: any;
  orders: any[];
  tagRules: CustomerTagRule[];
  activeTagDiscount: any;
  onNavigate?: (view: string) => void;
}

export default function GuildRewardsCategory({
  activeSubcategory,
  profile,
  orders,
  tagRules,
  activeTagDiscount,
  onNavigate
}: GuildRewardsCategoryProps) {
  if (activeSubcategory === 'creator') {
    return (
      <div className="space-y-6">
        <CreatorStudioDashboard onNavigate={onNavigate} />
      </div>
    );
  }

  const embers = profile?.smileCredits || 0;

  return (
    <div className="space-y-6">
      {/* SUBCATEGORY: FORGE EMBERS & CASHBACK */}
      {activeSubcategory === 'embers' && (
        <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex items-center gap-3 pb-6 border-b border-gray-100 dark:border-stone-800">
            <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Flame size={24} className="animate-pulse" />
            </div>
            <div>
              <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                Forge Embers & Dynamic Cashback
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400">
                Earn embers with every order and quest achievement, then apply them at checkout for instant cash savings.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 bg-amber-500/10 dark:bg-amber-950/40 rounded-3xl border border-amber-500/20 text-center">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 block mb-1">
                Your Embers Balance
              </span>
              <div className="flex items-center justify-center gap-1.5">
                <Flame size={22} className="text-amber-500" />
                <span className="text-3xl font-heading font-black text-amber-900 dark:text-amber-200">
                  {embers}
                </span>
              </div>
              <p className="text-[10px] text-amber-800/80 dark:text-amber-300/80 font-bold mt-1">
                Worth ${(embers / 10).toFixed(2)} in checkout savings
              </p>
            </div>

            <div className="p-5 bg-stone-50 dark:bg-stone-850 rounded-3xl border border-stone-200 dark:border-stone-750 sm:col-span-2 space-y-3">
              <div className="flex justify-between text-xs font-bold text-stone-700 dark:text-stone-300">
                <span>Legendary Garb Goal</span>
                <span className="font-mono">{embers} / 200 Embers</span>
              </div>
              <div className="h-2.5 w-full bg-stone-200 dark:bg-stone-700 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, (embers / 200) * 100)}%` }}
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-400"
                />
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {Math.max(0, 200 - embers)} more embers needed to unlock a free legendary apparel piece!
              </p>
            </div>
          </div>

          <div className="p-5 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200/80 dark:border-stone-750 text-xs text-stone-600 dark:text-stone-300 space-y-2">
            <h4 className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Sparkles size={14} className="text-amber-500" />
              <span>How Forge Embers Work</span>
            </h4>
            <ul className="list-disc list-inside space-y-1 text-[11px] leading-relaxed">
              <li><strong>10 Embers = $1.00:</strong> Use our dynamic embers slider at checkout to redeem savings.</li>
              <li><strong>Earn on Every Quest:</strong> Get embers on every completed order, quiz completion, or review.</li>
              <li><strong>Zero Expiration:</strong> Your forge embers never expire as long as your guild account is active.</li>
            </ul>
          </div>
        </div>
      )}

      {/* SUBCATEGORY: GUILD MILESTONES & BADGES */}
      {activeSubcategory === 'badges' && (
        <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[40px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
          <div className="flex items-center gap-3 pb-6 border-b border-gray-100 dark:border-stone-800">
            <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Award size={24} />
            </div>
            <div>
              <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                Guild Milestones & Achievements
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400">
                Badges unlocked through adventures, orders, and contributions to the guild.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { id: 'first_order', label: 'First Forger', icon: Flame, unlocked: orders.length > 0, desc: 'Placed first custom order' },
              { id: 'marketing', label: 'Legend Sharer', icon: Check, unlocked: Boolean(profile?.acceptedMarketingTerms), desc: 'Consented to share gear photos' },
              { id: 'sizes', label: 'Vault Curator', icon: Shield, unlocked: (profile?.familySizes?.length || 0) > 0, desc: 'Added family member sizing' },
              { id: 'loyal', label: 'Legacy Forger', icon: Award, unlocked: orders.length >= 3, desc: 'Forged 3 or more orders' },
            ].map((badge) => (
              <div 
                key={badge.id}
                className={cn(
                  "flex flex-col items-center text-center p-5 rounded-3xl transition-all border",
                  badge.unlocked 
                    ? "bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800 shadow-xs" 
                    : "opacity-40 grayscale bg-stone-50 dark:bg-stone-850 border-stone-200 dark:border-stone-800"
                )}
              >
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center mb-2.5",
                  badge.unlocked ? "bg-amber-500 text-white shadow-md shadow-amber-500/20" : "bg-stone-200 dark:bg-stone-700 text-stone-400"
                )}>
                  <badge.icon size={22} />
                </div>
                <span className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">{badge.label}</span>
                <span className="text-[10px] text-stone-400 mt-1 leading-snug">{badge.desc}</span>
              </div>
            ))}
          </div>

          {/* Customer Tags & VIP Discounts */}
          {profile?.tags && profile.tags.length > 0 && (
            <div className="pt-6 border-t border-stone-200/60 dark:border-stone-800 space-y-3">
              <h4 className="font-heading font-black text-sm text-stone-900 dark:text-stone-100">
                Customer VIP Tags & Tier Privileges
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {profile.tags.map((t: string) => (
                  <CustomerTagBadge key={t} tag={t} rules={tagRules} size="xs" />
                ))}
              </div>
            </div>
          )}

          {activeTagDiscount && (
            <div className="p-4 bg-gradient-to-r from-amber-500/10 via-amber-400/15 to-emerald-500/10 dark:from-amber-950/40 dark:via-amber-900/20 dark:to-emerald-950/20 border border-amber-300/80 dark:border-amber-700/60 rounded-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles size={18} className="text-amber-600 animate-pulse" />
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  Universal discount active: <strong>{activeTagDiscount.discountPercent}% OFF</strong> on all catalog items and checkout orders!
                </span>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('catalog')}
                  className="px-3.5 py-1.5 bg-amber-600 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                >
                  Shop Now →
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
