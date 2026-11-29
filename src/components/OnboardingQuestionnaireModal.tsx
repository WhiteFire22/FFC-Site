import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Dice5, 
  Sword, 
  Castle, 
  Hammer, 
  Crown, 
  UserCheck, 
  Palette, 
  Gift, 
  Mail, 
  Check, 
  X, 
  Loader2, 
  Flame,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { cn } from '../lib/utils';

interface OnboardingQuestionnaireModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: {
    interests?: string[];
    archetype?: string;
    emailOptIn?: boolean;
  };
}

const REALMS_OF_INTEREST = [
  {
    id: 'Tabletop RPG & D&D',
    title: 'Tabletop RPG & D&D',
    desc: 'Dice towers, modular terrain, miniature heroes, and DM screens',
    icon: Dice5,
    color: 'from-amber-500/20 to-orange-500/20 text-amber-500'
  },
  {
    id: 'Cosplay & Ren Faire',
    title: 'Cosplay & Ren Faire Props',
    desc: 'Wearable armor pieces, realistic weaponry, and artisan leather & brass',
    icon: Sword,
    color: 'from-rose-500/20 to-red-500/20 text-rose-500'
  },
  {
    id: 'Fantasy Tavern & Home Decor',
    title: 'Fantasy Tavern Decor',
    desc: 'Viking tankards, mythical coasters, wall heraldry, and ambient lights',
    icon: Castle,
    color: 'from-indigo-500/20 to-purple-500/20 text-indigo-500'
  },
  {
    id: 'Artisan 3D Printing & Painting',
    title: 'Artisan 3D Print & Paint',
    desc: 'Unpainted raw prints, premium SLA resin kits, and custom finishes',
    icon: Hammer,
    color: 'from-emerald-500/20 to-teal-500/20 text-emerald-500'
  }
];

const ARCHETYPES = [
  {
    id: 'Game Master',
    title: 'Game Master / Storyteller',
    desc: 'Organizing quests, stocking encounters, and crafting game worlds',
    icon: Crown
  },
  {
    id: 'Adventuring Player',
    title: 'Adventuring Hero / Player',
    desc: 'Equipping beloved characters with custom dice, minis, and tokens',
    icon: UserCheck
  },
  {
    id: 'Maker & Painter',
    title: 'Maker & Artisan Painter',
    desc: 'Enthusiastic painter, collector of high-detail resin and kit-bashes',
    icon: Palette
  },
  {
    id: 'Gift Seeker',
    title: 'Gift Seeker & Collector',
    desc: 'Seeking epic handcrafted gifts for tabletop, gaming, and fantasy fans',
    icon: Gift
  }
];

export default function OnboardingQuestionnaireModal({
  isOpen,
  onClose,
  initialData
}: OnboardingQuestionnaireModalProps) {
  const { user, profile, saveGuildOrientation } = useFirebase();

  const [selectedInterests, setSelectedInterests] = useState<string[]>(() => {
    if (initialData?.interests) return initialData.interests;
    if (profile?.guildInterests) return profile.guildInterests;
    return ['Tabletop RPG & D&D'];
  });

  const [selectedArchetype, setSelectedArchetype] = useState<string>(() => {
    if (initialData?.archetype) return initialData.archetype;
    if (profile?.guildArchetype) return profile.guildArchetype;
    return 'Adventuring Player';
  });

  const [newsletterOptIn, setNewsletterOptIn] = useState<boolean>(() => {
    if (typeof initialData?.emailOptIn === 'boolean') return initialData.emailOptIn;
    if (typeof profile?.emailOptIn === 'boolean') return profile.emailOptIn;
    return true; // Default to opting in for orientation
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isAlreadyCompleted = profile?.questionnaireCompleted === true;

  const toggleInterest = (id: string) => {
    setSelectedInterests(prev => 
      prev.includes(id) 
        ? (prev.length > 1 ? prev.filter(item => item !== id) : prev) 
        : [...prev, id]
    );
  };

  const handleSkip = () => {
    if (user) {
      try {
        sessionStorage.setItem('dismissed_orientation_' + user.uid, 'true');
      } catch (e) {
        // ignore
      }
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await saveGuildOrientation({
        interests: selectedInterests,
        archetype: selectedArchetype,
        emailOptIn: newsletterOptIn
      });

      if (res.success) {
        setSuccess(true);
        if (user) {
          try {
            sessionStorage.setItem('dismissed_orientation_' + user.uid, 'true');
          } catch (e) {
            // ignore
          }
        }
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setError(res.error || 'Failed to save questionnaire. Please try again.');
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-stone-950/80 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="w-full max-w-2xl bg-white dark:bg-stone-900 rounded-3xl border border-gray-150 dark:border-stone-800 shadow-2xl overflow-hidden relative my-8"
      >
        {/* Header Ribbon / Banner */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-amber-700 p-6 sm:p-8 text-white relative">
          <button
            onClick={handleSkip}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/20 hover:bg-black/30 text-white/90 hover:text-white transition-colors cursor-pointer"
            title="Skip for now"
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-2 text-amber-200 text-xs font-black uppercase tracking-wider mb-2">
            <Sparkles size={16} className="text-amber-200" />
            <span>Adventurer Orientation</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-white">
            Personalize Your Forge Journey
          </h2>
          <p className="text-xs sm:text-sm text-amber-100 mt-1 max-w-lg leading-relaxed">
            Tell us what brings you to Fantasy Forge Creations so we can tailor drops, sizing presets, and loot to your quests.
          </p>

          {!isAlreadyCompleted && (
            <div className="inline-flex items-center gap-2 mt-4 px-3.5 py-1.5 rounded-xl bg-black/25 backdrop-blur-sm border border-white/20 text-xs font-bold text-amber-200">
              <Flame size={15} className="text-amber-400" />
              <span>Complete for +50 Bonus Forge Embers added directly to your vault!</span>
            </div>
          )}
        </div>

        {/* Content Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
          {error && (
            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-300 text-xs font-semibold">
              {error}
            </div>
          )}

          {success ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-500 rounded-full flex items-center justify-center mx-auto">
                <Check size={36} className="stroke-[3]" />
              </div>
              <h3 className="text-xl font-heading font-black text-gray-900 dark:text-stone-100">
                Orientation Complete!
              </h3>
              <p className="text-xs text-gray-600 dark:text-stone-400">
                {!isAlreadyCompleted ? '+50 Forge Embers added to your balance. Directing you to your account...' : 'Your preferences have been updated!'}
              </p>
            </div>
          ) : (
            <>
              {/* Question 1: Realms of Interest */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-stone-200 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-[10px] font-black">1</span>
                    <span>What realms interest you most? (Select all that apply)</span>
                  </label>
                  <span className="text-[11px] text-gray-400 dark:text-stone-500">Multiple choice</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {REALMS_OF_INTEREST.map((realm) => {
                    const isSelected = selectedInterests.includes(realm.id);
                    const Icon = realm.icon;
                    return (
                      <button
                        key={realm.id}
                        type="button"
                        onClick={() => toggleInterest(realm.id)}
                        className={cn(
                          "p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer",
                          isSelected
                            ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-400 dark:border-amber-600/60 shadow-xs"
                            : "bg-gray-50/50 dark:bg-stone-850/50 border-gray-150 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700 text-gray-600 dark:text-stone-400"
                        )}
                      >
                        <div className={cn("p-2 rounded-xl shrink-0 bg-white dark:bg-stone-800", isSelected ? "text-amber-600 dark:text-amber-400 shadow-xs" : "text-gray-400 dark:text-stone-500")}>
                          <Icon size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={cn("text-xs font-bold font-heading", isSelected ? "text-gray-900 dark:text-stone-100" : "text-gray-700 dark:text-stone-300")}>
                            {realm.title}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                            {realm.desc}
                          </p>
                        </div>
                        <div className={cn("w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-1", isSelected ? "bg-amber-500 border-amber-500 text-white" : "border-gray-300 dark:border-stone-700")}>
                          {isSelected && <Check size={12} className="stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question 2: Archetype */}
              <div className="space-y-3 pt-2">
                <label className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-stone-200 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-[10px] font-black">2</span>
                  <span>Which adventurer archetype best matches you?</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ARCHETYPES.map((arch) => {
                    const isSelected = selectedArchetype === arch.id;
                    const Icon = arch.icon;
                    return (
                      <button
                        key={arch.id}
                        type="button"
                        onClick={() => setSelectedArchetype(arch.id)}
                        className={cn(
                          "p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 cursor-pointer",
                          isSelected
                            ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-400 dark:border-amber-600/60 shadow-xs"
                            : "bg-gray-50/50 dark:bg-stone-850/50 border-gray-150 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700 text-gray-600 dark:text-stone-400"
                        )}
                      >
                        <div className={cn("p-2 rounded-xl shrink-0 bg-white dark:bg-stone-800", isSelected ? "text-amber-600 dark:text-amber-400 shadow-xs" : "text-gray-400 dark:text-stone-500")}>
                          <Icon size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={cn("text-xs font-bold font-heading", isSelected ? "text-gray-900 dark:text-stone-100" : "text-gray-700 dark:text-stone-300")}>
                            {arch.title}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                            {arch.desc}
                          </p>
                        </div>
                        <div className={cn("w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-1", isSelected ? "border-amber-500" : "border-gray-300 dark:border-stone-700")}>
                          {isSelected && <div className="w-2 h-2 rounded-full bg-amber-500" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question 3: Newsletter Enrollment */}
              <div className="pt-2">
                <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/20 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                        <Mail size={18} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-stone-100 font-heading">
                          Guild Dispatches & Newsletter
                        </h4>
                        <p className="text-xs text-gray-600 dark:text-stone-400 mt-0.5">
                          Enroll in our monthly guild newsletter for secret promo codes, early artifact drop alerts, and forge updates.
                        </p>
                      </div>
                    </div>

                    {/* Switch Toggle */}
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input
                        type="checkbox"
                        checked={newsletterOptIn}
                        onChange={(e) => setNewsletterOptIn(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 dark:bg-stone-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                    </label>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-stone-400 pt-1 border-t border-amber-500/10">
                    <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
                    <span>Zero spam. You can opt out anytime with 1 click from your "My Account" portal.</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-gray-150 dark:border-stone-800">
                <button
                  type="button"
                  onClick={handleSkip}
                  className="w-full sm:w-auto px-4 py-2.5 text-xs font-bold text-gray-500 dark:text-stone-400 hover:text-gray-800 dark:hover:text-stone-200 cursor-pointer"
                >
                  Skip for Now
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-6 py-3 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-md shadow-amber-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Saving Preferences...</span>
                    </>
                  ) : (
                    <>
                      <span>{!isAlreadyCompleted ? 'Save & Claim +50 Forge Embers' : 'Update Preferences'}</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </motion.div>
    </div>
  );
}
