import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Upload, 
  Check, 
  RotateCw, 
  Image as ImageIcon, 
  Shirt, 
  Sparkles, 
  Loader2, 
  Type,
  Eye,
  AlertCircle
} from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db, getAuthHeaders, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressImage } from '../utils/imageCompressor';
import { GalleryItem } from '../types';

interface EditUserImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: GalleryItem | null;
  onUpdateSuccess: (updatedItem: Partial<GalleryItem>) => void;
}

export default function EditUserImageModal({
  isOpen,
  onClose,
  item,
  onUpdateSuccess
}: EditUserImageModalProps) {
  if (!isOpen || !item) return null;

  const [imageUrl, setImageUrl] = useState<string>(item.url || '');
  const [caption, setCaption] = useState<string>(item.caption || '');
  const [productName, setProductName] = useState<string>(item.name || '');
  const [altText, setAltText] = useState<string>(item.altText || item.caption || '');
  const [rotation, setRotation] = useState<number>(0);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setIsCompressing(true);
      setErrorMsg('');
      try {
        const compressed = await compressImage(file, 1600, 1600, 0.9);
        let finalUrl = compressed;
        try {
          const authHeaders = await getAuthHeaders();
          const res = await fetch('/api/blog/upload-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({ image: compressed, fileName: file.name })
          });
          const json = await res.json();
          if (json.success && json.url) {
            finalUrl = json.url;
          }
        } catch (_) {}
        setImageUrl(finalUrl);
        setRotation(0);
      } catch (err) {
        console.error("Error compressing image:", err);
        setErrorMsg("Failed to process image file. Please try another picture.");
      } finally {
        setIsCompressing(false);
      }
    }
  };

  const handleRotate = () => {
    setRotation(prev => (prev + 90) % 360);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) {
      setErrorMsg("Please provide a caption or adventure story.");
      return;
    }
    if (!imageUrl) {
      setErrorMsg("Image cannot be empty.");
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const submissionId = item.id;
      const updatedFields: any = {
        caption: caption.trim(),
        productName: productName.trim() || item.name,
        imageUrl: imageUrl,
        altText: altText.trim() || caption.trim(),
        updatedAt: new Date().toISOString()
      };

      if (submissionId) {
        try {
          const docRef = doc(db, 'submissions', submissionId);
          await updateDoc(docRef, updatedFields);
        } catch (dbErr) {
          console.warn("Could not update Firestore submission doc:", dbErr);
          // Try local state notification anyway
        }
      }

      onUpdateSuccess({
        ...item,
        ...updatedFields
      });

      setSuccessMsg("Artifact photo and details updated successfully!");
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      console.error("Error saving updated image:", err);
      setErrorMsg("Failed to save changes. Please check permissions and try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-stone-950/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-stone-800 flex items-center justify-between bg-stone-900/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Sparkles size={18} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-stone-100 font-heading">
                  Edit Your Uploaded Artifact
                </h3>
                <p className="text-xs text-stone-400">
                  Update photo, caption story, tagged gear, and image alt text
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSave} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
            {errorMsg && (
              <div className="p-3.5 bg-rose-950/50 border border-rose-500/30 text-rose-300 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs flex items-center gap-2">
                <Check size={15} className="shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Photo Preview & Controls */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider font-mono">
                Artifact Image
              </label>
              
              <div className="relative rounded-2xl overflow-hidden bg-stone-950 border border-stone-800 aspect-[16/10] sm:aspect-[16/9] flex items-center justify-center group">
                {isCompressing ? (
                  <div className="flex flex-col items-center gap-2 text-stone-400 text-xs">
                    <Loader2 size={24} className="animate-spin text-amber-400" />
                    <span>Processing replacement image...</span>
                  </div>
                ) : (
                  <img
                    src={imageUrl}
                    alt={altText || caption || "Artifact image preview"}
                    className="w-full h-full object-contain transition-transform duration-300"
                    style={{ transform: `rotate(${rotation}deg)` }}
                  />
                )}

                {/* Floating overlay actions on photo */}
                <div className="absolute bottom-3 right-3 flex items-center gap-2 z-10">
                  <button
                    type="button"
                    onClick={handleRotate}
                    className="p-2 rounded-xl bg-stone-900/90 hover:bg-stone-800 text-stone-200 border border-stone-700 shadow-md text-xs flex items-center gap-1.5 transition-transform active:scale-95"
                    title="Rotate 90 degrees"
                  >
                    <RotateCw size={13} />
                    <span>Rotate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold shadow-md text-xs flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
                  >
                    <Upload size={13} />
                    <span>Replace Photo</span>
                  </button>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".jpeg,.jpg,.png,.webp,image/jpeg,image/png,image/webp,image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Caption / Story */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Type size={13} className="text-amber-400" />
                <span>Adventure Story / Caption</span>
              </label>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={3}
                required
                placeholder="Share how this gear performed during your quests..."
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2.5 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>

            {/* Tagged Armor / Product */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Shirt size={13} className="text-amber-400" />
                <span>Tagged Armor or Garment</span>
              </label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Sorcerer's Crest Tee, Dragon's Ember Hoodie"
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>

            {/* Alt Text (Accessibility & Accurate description) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Eye size={13} className="text-emerald-400" />
                <span>Image Alt Text (Accessibility Description)</span>
              </label>
              <input
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Accurately describe what is depicted in the picture for screen readers and search engines..."
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
              />
              <p className="text-[10px] text-stone-400 italic">
                Helps visually impaired adventurers understand the gear and craftsmanship shown.
              </p>
            </div>

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-stone-800 flex items-center justify-end gap-2.5">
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
                disabled={isSaving || isCompressing}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs transition-all shadow-lg hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Forging Updates...</span>
                  </>
                ) : (
                  <>
                    <Check size={14} />
                    <span>Save Changes</span>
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
