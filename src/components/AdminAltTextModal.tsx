import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, Eye, Sparkles, Loader2, AlertCircle } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { GalleryItem } from '../types';

interface AdminAltTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: GalleryItem | null;
  onUpdateSuccess: (newAltText: string) => void;
}

export default function AdminAltTextModal({
  isOpen,
  onClose,
  item,
  onUpdateSuccess
}: AdminAltTextModalProps) {
  if (!isOpen || !item) return null;

  const [altText, setAltText] = useState<string>(item.altText || item.caption || '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!altText.trim()) {
      setErrorMsg("Please provide an accurate alt text description.");
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      const cleanAlt = altText.trim();
      // If item has a Firestore submission ID or doc ID, update it
      if (item.id) {
        try {
          const docRef = doc(db, 'submissions', item.id);
          await updateDoc(docRef, { altText: cleanAlt });
        } catch (dbErr) {
          console.warn("Could not write alt text to submissions collection:", dbErr);
        }
      }

      onUpdateSuccess(cleanAlt);
      setSuccessMsg("Alt text updated successfully!");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err) {
      console.error("Error updating alt text:", err);
      setErrorMsg("Failed to save alt text. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl"
        >
          <div className="p-5 border-b border-stone-800 flex items-center justify-between bg-stone-900/60">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Eye size={16} />
              </div>
              <div>
                <h3 className="text-base font-black text-stone-100 font-heading">
                  Edit Image Alt Text
                </h3>
                <p className="text-[11px] text-stone-400">
                  Admin Accessibility & Screen Reader Calibration
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleSave} className="p-5 space-y-4">
            {errorMsg && (
              <div className="p-3 bg-rose-950/50 border border-rose-500/30 text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs flex items-center gap-2">
                <Check size={14} className="shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Thumbnail preview */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-stone-950 border border-stone-800">
              <img
                src={item.url}
                alt={altText || item.caption}
                className="w-16 h-16 rounded-xl object-cover border border-stone-700 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-stone-200 truncate uppercase tracking-wider font-mono">
                  {item.name}
                </h4>
                <p className="text-[11px] text-stone-400 italic line-clamp-2 mt-0.5">
                  "{item.caption}"
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider font-mono flex items-center justify-between">
                <span>Accurate Image Description (Alt Text)</span>
                <span className="text-[10px] text-stone-500 font-normal lowercase">{altText.length}/200 chars</span>
              </label>
              <textarea
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                maxLength={200}
                rows={3}
                required
                placeholder="e.g. Adventurer wearing black heavy fleece hoodie with gold foil dragon crest in natural sunlight..."
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2.5 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
              />
              <p className="text-[10px] text-stone-400">
                This alt text is read aloud by screen readers for accessibility and indexed by search engines.
              </p>
            </div>

            <div className="pt-2 border-t border-stone-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl text-stone-400 hover:text-stone-200 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs transition-all shadow-lg hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check size={13} />
                    <span>Save Alt Text</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
