import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, Sparkles, Shield, Wand2, Hammer, Crown, Search, CheckCircle2 } from 'lucide-react';
import { THEMED_AVATARS, ThemedAvatar } from '../data/themedAvatars';
import { useFirebase } from './FirebaseProvider';
import { cn } from '../lib/utils';

interface AvatarPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AvatarPickerModal({ isOpen, onClose, onSuccess }: AvatarPickerModalProps) {
  const { user, profile, updateUserAvatar } = useFirebase();
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(() => {
    return profile?.avatarId || '';
  });
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'arcane' | 'martial' | 'craft' | 'mythic'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [successToast, setSuccessToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const currentAvatarUrl = user?.photoURL || '';

  const filteredAvatars = THEMED_AVATARS.filter(avatar => {
    if (categoryFilter !== 'all' && avatar.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return avatar.name.toLowerCase().includes(q) ||
             avatar.title.toLowerCase().includes(q) ||
             avatar.description.toLowerCase().includes(q);
    }
    return true;
  });

  const handleSelect = async (avatar: ThemedAvatar) => {
    setSelectedAvatarId(avatar.id);
    setIsSaving(true);
    setErrorMsg('');

    try {
      if (updateUserAvatar) {
        await updateUserAvatar(avatar.url, avatar.id);
      }
      setSuccessToast(true);
      setTimeout(() => {
        setSuccessToast(false);
        if (onSuccess) onSuccess();
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error("Error saving avatar:", err);
      setErrorMsg("Failed to update avatar image. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-stone-900 border border-stone-800 rounded-[32px] w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] text-stone-100"
        >
          {/* Header */}
          <div className="p-6 border-b border-stone-800 flex items-center justify-between bg-stone-900/90 relative">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <Crown size={20} />
              </div>
              <div>
                <h3 className="text-lg font-black text-stone-100 font-heading tracking-wide">
                  Choose Your Themed Avatar
                </h3>
                <p className="text-xs text-stone-400 font-medium">
                  Select your guild hero identity from 18 handcrafted forge archetypes.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-full bg-stone-800 text-stone-400 hover:text-stone-100 hover:bg-stone-700 transition cursor-pointer"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>

          {/* Search & Category Filter Toolbar */}
          <div className="p-4 sm:p-6 border-b border-stone-800 bg-stone-950/40 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
                {[
                  { id: 'all', label: 'All 18 Archetypes', icon: Sparkles },
                  { id: 'arcane', label: 'Arcane', icon: Wand2 },
                  { id: 'martial', label: 'Martial', icon: Shield },
                  { id: 'craft', label: 'Forge Craft', icon: Hammer },
                  { id: 'mythic', label: 'Mythic', icon: Crown }
                ].map(cat => {
                  const Icon = cat.icon;
                  const isSelected = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id as any)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer border",
                        isSelected
                          ? "bg-amber-500 text-stone-950 border-amber-400 shadow-sm font-black"
                          : "bg-stone-850 hover:bg-stone-800 text-stone-300 border-stone-800 hover:text-stone-100"
                      )}
                    >
                      <Icon size={12} />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Search input */}
              <div className="relative w-full sm:w-56 shrink-0">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter avatars..."
                  className="w-full bg-stone-850 border border-stone-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-hidden focus:border-amber-500/50"
                />
              </div>
            </div>
          </div>

          {/* Feedback banners */}
          {successToast && (
            <div className="bg-emerald-950/60 border-b border-emerald-800/80 px-6 py-2.5 flex items-center gap-2 text-emerald-300 text-xs font-bold animate-fadeIn">
              <CheckCircle2 size={15} />
              <span>Avatar identity bound to your account! Updating everywhere...</span>
            </div>
          )}

          {errorMsg && (
            <div className="bg-red-950/60 border-b border-red-800/80 px-6 py-2.5 flex items-center gap-2 text-red-300 text-xs font-bold animate-fadeIn">
              <X size={15} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Avatars Grid */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 max-h-[60vh]">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
              {filteredAvatars.map((avatar) => {
                const isSelected = selectedAvatarId === avatar.id || currentAvatarUrl === avatar.url;

                return (
                  <button
                    key={avatar.id}
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSelect(avatar)}
                    className={cn(
                      "p-3 rounded-2xl border transition-all duration-200 text-left flex flex-col items-center justify-between gap-2.5 relative group cursor-pointer",
                      isSelected
                        ? "bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/30 shadow-lg shadow-amber-500/10"
                        : "bg-stone-850/70 hover:bg-stone-800 border-stone-800 hover:border-stone-700"
                    )}
                  >
                    {/* Active Checkmark Pill */}
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center font-bold shadow-md z-10">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}

                    {/* Avatar Thumbnail */}
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-stone-900 border border-stone-800/80 group-hover:scale-105 transition-transform duration-300 relative shrink-0 shadow-inner flex items-center justify-center">
                      <img
                        src={avatar.url}
                        alt={avatar.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Name & Title */}
                    <div className="text-center w-full">
                      <h4 className="text-xs font-bold text-stone-200 group-hover:text-amber-400 transition-colors truncate">
                        {avatar.name}
                      </h4>
                      <p className="text-[10px] text-stone-400 font-mono line-clamp-1 mt-0.5">
                        {avatar.title}
                      </p>
                    </div>

                    {/* Choose button / Indicator */}
                    <div className={cn(
                      "w-full text-center py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors",
                      isSelected
                        ? "bg-amber-500 text-stone-950 font-black"
                        : "bg-stone-800 text-stone-400 group-hover:bg-amber-500/20 group-hover:text-amber-300"
                    )}>
                      {isSelected ? "Equipped" : "Equip"}
                    </div>
                  </button>
                );
              })}
            </div>

            {filteredAvatars.length === 0 && (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm font-bold text-stone-400">No archetypes match your filter.</p>
                <button
                  onClick={() => { setCategoryFilter('all'); setSearchQuery(''); }}
                  className="text-xs text-amber-400 hover:underline cursor-pointer"
                >
                  Clear search and show all 18 avatars
                </button>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 sm:p-5 border-t border-stone-800 bg-stone-950/60 flex items-center justify-between text-xs text-stone-400">
            <span className="flex items-center gap-1.5">
              <Sparkles size={13} className="text-amber-400" />
              <span>Click any avatar to instantly equip it across reviews, chronicles & the guild.</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl font-bold transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
