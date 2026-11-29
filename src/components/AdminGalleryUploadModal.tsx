import React, { useState, useRef, useMemo } from 'react';
import { db, getAuthHeaders } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { 
  X, 
  Upload, 
  Sparkles, 
  Star, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  CheckCircle2, 
  Shirt, 
  User, 
  Flame,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { compressImage } from '../utils/imageCompressor';

interface AdminGalleryUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  availableProducts?: any[];
  currentUserName?: string;
}

// Preset realistic fantasy & guild lifestyle mockups
const PRESET_MOCK_PHOTOS = [
  {
    url: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=1000&auto=format&fit=crop",
    label: "Tote & Streetwear"
  },
  {
    url: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=1000&auto=format&fit=crop",
    label: "Adventurer Outdoors"
  },
  {
    url: "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=1000&auto=format&fit=crop",
    label: "Guild Squad"
  },
  {
    url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=1000&auto=format&fit=crop",
    label: "Junior Adventurer"
  },
  {
    url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop",
    label: "Sorcerer Tee"
  },
  {
    url: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=1000&auto=format&fit=crop",
    label: "Shadow Dragon Hoodie"
  }
];

export default function AdminGalleryUploadModal({
  isOpen,
  onClose,
  onSuccess,
  availableProducts = [],
  currentUserName = "Fantasy Forge Guildmaster"
}: AdminGalleryUploadModalProps) {
  const uniqueAvailableProducts = useMemo(() => {
    const seen = new Set<string>();
    return (availableProducts || []).filter(p => {
      const clean = (p?.name || '').trim();
      if (!clean || seen.has(clean)) return false;
      seen.add(clean);
      return true;
    });
  }, [availableProducts]);

  const [imageUrl, setImageUrl] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [caption, setCaption] = useState('');
  const [productName, setProductName] = useState('');
  const [customProduct, setCustomProduct] = useState('');
  const [useCustomProduct, setUseCustomProduct] = useState(false);
  const [displayName, setDisplayName] = useState(currentUserName);
  const [isFeatured, setIsFeatured] = useState(false);
  const [awardedCredits, setAwardedCredits] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadMethod, setUploadMethod] = useState<'file' | 'url' | 'presets'>('file');
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    setUploading(true);
    setErrorMsg('');
    try {
      const compressed = await compressImage(file, 1600, 1600, 0.88);
      let finalUrl = compressed;
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch('/api/blog/upload-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ image: compressed, fileName: file.name })
        });
        const data = await res.json();
        if (data.success && data.url) {
          finalUrl = data.url;
        }
      } catch (uploadErr) {
        console.warn('Using compressed data URL fallback:', uploadErr);
      }
      setImageUrl(finalUrl);
    } catch (err: any) {
      console.error("Error compressing file:", err);
      setErrorMsg("Failed to process image file. Please try another image or URL.");
    } finally {
      setUploading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleApplyUrl = () => {
    if (!urlInput.trim()) return;
    setImageUrl(urlInput.trim());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl) {
      setErrorMsg("Please upload or select an image first.");
      return;
    }
    if (!caption.trim()) {
      setErrorMsg("Please enter a caption or title for the gallery memory.");
      return;
    }

    const finalProduct = useCustomProduct ? customProduct.trim() : productName.trim();

    setUploading(true);
    setErrorMsg('');

    try {
      // Direct Publish directly with status = 'approved' (Bypassing pending moderation queue)
      const submissionDoc = {
        userId: 'admin_direct',
        userDisplayName: displayName.trim() || 'Fantasy Forge Admin',
        userPhotoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(displayName || 'admin')}`,
        imageUrl,
        caption: caption.trim(),
        productName: finalProduct,
        status: 'approved' as const, // Instant Live in Gallery!
        earnedCredits: Number(awardedCredits) || 0,
        featured: Boolean(isFeatured),
        isDirectAdminUpload: true,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'submissions'), submissionDoc);

      setShowSuccessToast(true);
      setTimeout(() => {
        setShowSuccessToast(false);
        setImageUrl('');
        setUrlInput('');
        setCaption('');
        setIsFeatured(false);
        onSuccess();
        onClose();
      }, 1500);
    } catch (err: any) {
      console.error("Error direct uploading to gallery:", err);
      setErrorMsg(err.message || "Failed to upload to gallery. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[120] flex items-center justify-center p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-white dark:bg-stone-900 w-full max-w-2xl rounded-[36px] shadow-2xl overflow-hidden relative border border-gray-150 dark:border-stone-800 flex flex-col max-h-[92vh]"
        >
          {/* Close button */}
          <button 
            onClick={onClose}
            className="absolute top-5 right-5 p-2.5 bg-gray-50 hover:bg-gray-100 dark:bg-stone-800 dark:hover:bg-stone-700 rounded-full text-gray-400 hover:text-gray-900 dark:text-stone-400 dark:hover:text-stone-100 transition-colors z-10 border border-gray-100 dark:border-stone-700 cursor-pointer"
          >
            <X size={18} />
          </button>

          {/* Modal Header */}
          <div className="p-6 md:p-8 bg-gradient-to-r from-gray-950 via-gray-900 to-gray-800 text-white flex items-center gap-4 border-b border-white/10">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0">
              <Zap size={24} className="animate-pulse" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 bg-teal-500/20 text-teal-300 text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full mb-1">
                <Sparkles size={11} />
                <span>Instant Live Publish</span>
              </div>
              <h3 className="text-xl md:text-2xl font-heading font-black tracking-tight">
                Direct Upload to Live Gallery
              </h3>
              <p className="text-xs text-gray-300 font-medium">
                Add official lifestyle photos, featured community shots, or campaign moments instantly without submittal review.
              </p>
            </div>
          </div>

          {showSuccessToast ? (
            <div className="p-12 flex flex-col items-center justify-center text-center space-y-4 my-auto">
              <div className="w-20 h-20 bg-teal-500/10 text-teal-500 rounded-full flex items-center justify-center shadow-lg animate-bounce">
                <CheckCircle2 size={44} />
              </div>
              <div>
                <h4 className="text-2xl font-black text-gray-900 dark:text-stone-100">Published to Live Gallery!</h4>
                <p className="text-sm text-gray-500 dark:text-stone-400 mt-1 max-w-sm">
                  Your photo is now live across the store homepage and the Mythic Memory Gallery.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-y-auto">
              <div className="p-6 md:p-8 space-y-6 overflow-y-auto flex-1">
                
                {/* Error Banner */}
                {errorMsg && (
                  <div className="p-3.5 bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-rose-900/60 rounded-2xl text-xs text-red-700 dark:text-rose-300 font-bold flex items-center gap-2">
                    <X size={16} className="text-red-500 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Upload Method Switcher */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-black uppercase tracking-widest text-gray-400 dark:text-stone-400">
                      1. Choose Image Source
                    </label>
                    <div className="flex bg-gray-100 dark:bg-stone-800 p-1 rounded-xl gap-1">
                      <button
                        type="button"
                        onClick={() => setUploadMethod('file')}
                        className={cn(
                          "px-3 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer",
                          uploadMethod === 'file' 
                            ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-sm" 
                            : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                        )}
                      >
                        Upload File
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadMethod('url')}
                        className={cn(
                          "px-3 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer",
                          uploadMethod === 'url' 
                            ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-sm" 
                            : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                        )}
                      >
                        Image URL
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadMethod('presets')}
                        className={cn(
                          "px-3 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer",
                          uploadMethod === 'presets' 
                            ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-sm" 
                            : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                        )}
                      >
                        Presets
                      </button>
                    </div>
                  </div>

                  {/* Method: File Drag & Drop */}
                  {uploadMethod === 'file' && (
                    <>
                      {imageUrl ? (
                        <div className="relative aspect-[16/9] rounded-[24px] overflow-hidden border-2 border-teal-500 group shadow-md">
                          <img src={imageUrl} className="w-full h-full object-cover" alt="Uploaded preview" />
                          <button
                            type="button"
                            onClick={() => setImageUrl('')}
                            className="absolute top-3 right-3 bg-black/70 hover:bg-black/90 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-all backdrop-blur-sm cursor-pointer"
                          >
                            Change Photo
                          </button>
                        </div>
                      ) : (
                        <div 
                          onDragEnter={handleDrag}
                          onDragOver={handleDrag}
                          onDragLeave={handleDrag}
                          onDrop={handleDrop}
                          onClick={() => fileInputRef.current?.click()}
                          className={cn(
                            "border-2 border-dashed rounded-[28px] p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center group min-h-[190px]",
                            dragActive 
                              ? "border-teal-500 bg-teal-50/20 dark:bg-teal-950/30" 
                              : "border-gray-200 dark:border-stone-700 bg-gray-50/60 dark:bg-stone-850/60 hover:bg-gray-50 dark:hover:bg-stone-800 hover:border-teal-400"
                          )}
                        >
                          <input 
                            ref={fileInputRef}
                            type="file" 
                            accept=".jpeg,.jpg,.png,.webp,image/jpeg,image/png,image/webp,image/*" 
                            className="hidden" 
                            onChange={handleFileChange} 
                          />
                          <div className="w-12 h-12 bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-gray-150 dark:border-stone-700 flex items-center justify-center text-teal-600 dark:text-teal-400 group-hover:scale-110 transition-transform mb-3">
                            <Upload size={20} />
                          </div>
                          <p className="font-bold text-gray-800 dark:text-stone-200 text-sm">Drag & drop your high-res image here</p>
                          <p className="text-xs text-gray-400 dark:text-stone-400 mt-1 font-medium">JPEG, PNG, WebP up to 15MB (Auto-optimized)</p>
                          <span className="text-teal-600 dark:text-teal-400 font-bold text-xs underline mt-2">or browse from your device</span>
                        </div>
                      )}
                    </>
                  )}

                  {/* Method: Image URL */}
                  {uploadMethod === 'url' && (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <LinkIcon size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-400" />
                          <input 
                            type="url"
                            placeholder="https://images.unsplash.com/... or https://..."
                            value={urlInput}
                            onChange={(e) => setUrlInput(e.target.value)}
                            className="w-full pl-9 pr-4 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-xs font-bold text-gray-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyUrl}
                          className="px-5 py-3 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-2xl transition-all cursor-pointer shrink-0"
                        >
                          Preview
                        </button>
                      </div>

                      {imageUrl && (
                        <div className="relative aspect-[16/9] rounded-[24px] overflow-hidden border-2 border-teal-500 group shadow-md">
                          <img src={imageUrl} className="w-full h-full object-cover" alt="URL preview" />
                          <button
                            type="button"
                            onClick={() => { setImageUrl(''); setUrlInput(''); }}
                            className="absolute top-3 right-3 bg-black/70 hover:bg-black/90 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-all backdrop-blur-sm cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Method: Presets */}
                  {uploadMethod === 'presets' && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                      {PRESET_MOCK_PHOTOS.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setImageUrl(preset.url)}
                          className={cn(
                            "aspect-square rounded-2xl overflow-hidden relative border-2 transition-all group cursor-pointer text-left",
                            imageUrl === preset.url ? "border-teal-500 ring-2 ring-teal-500/20 scale-105" : "border-gray-200 dark:border-stone-700 hover:border-gray-300 dark:hover:border-stone-600"
                          )}
                        >
                          <img src={preset.url} alt={preset.label} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          <div className="absolute inset-x-0 bottom-0 bg-black/60 p-1 text-center">
                            <span className="text-[8px] font-black text-white truncate block">{preset.label}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Caption & Product Details */}
                <div className="space-y-4 pt-2 border-t border-gray-100 dark:border-stone-800">
                  <label className="text-xs font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 block">
                    2. Memory Details & Tagged Gear
                  </label>

                  <div>
                    <label className="text-[11px] font-bold text-gray-700 dark:text-stone-300 block mb-1.5">
                      Caption / Memory Title <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Guild Master donning the Shadow Dragon Hoodie at the Autumn Fest"
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-xs font-bold text-gray-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Tagged Product */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-bold text-gray-700 dark:text-stone-300">Tagged Apparel / Item</label>
                        <button
                          type="button"
                          onClick={() => setUseCustomProduct(!useCustomProduct)}
                          className="text-[10px] font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          {useCustomProduct ? "Pick from catalog" : "Enter custom tag"}
                        </button>
                      </div>

                      {useCustomProduct ? (
                        <input 
                          type="text"
                          placeholder="e.g. Shadow Dragon Heavy Hoodie"
                          value={customProduct}
                          onChange={(e) => setCustomProduct(e.target.value)}
                          className="w-full px-4 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-xs font-bold text-gray-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                        />
                      ) : (
                        <div className="relative">
                          <Shirt size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-400 pointer-events-none" />
                          <select
                            value={productName}
                            onChange={(e) => setProductName(e.target.value)}
                            className="w-full pl-9 pr-8 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-xs font-bold text-gray-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none appearance-none cursor-pointer"
                          >
                            <option value="">None (Untagged Artifact)</option>
                            {uniqueAvailableProducts.length > 0 ? (
                              uniqueAvailableProducts.map((p) => (
                                <option key={`admin-upload-prod-${p.id || p.name}`} value={p.name}>{p.name}</option>
                              ))
                            ) : (
                              <>
                                <option value="Sorcerer's Crest Tee">Sorcerer's Crest Tee</option>
                                <option value="Dragon's Ember Hoodie">Dragon's Ember Hoodie</option>
                                <option value="Bag of Holding Tote">Bag of Holding Tote</option>
                                <option value="Explorer's Mythic Cap">Explorer's Mythic Cap</option>
                                <option value="The Forged Tavern Mug">The Forged Tavern Mug</option>
                              </>
                            )}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Display Submitter Name */}
                    <div>
                      <label className="text-[11px] font-bold text-gray-700 dark:text-stone-300 block mb-1.5">Submitter Name</label>
                      <div className="relative">
                        <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-400 pointer-events-none" />
                        <input 
                          type="text"
                          placeholder="e.g. Fantasy Forge Guildmaster"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="w-full pl-9 pr-4 py-3 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl text-xs font-bold text-gray-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Spotlight & Credits Settings */}
                  <div className="pt-3 flex flex-col sm:flex-row gap-3">
                    {/* Featured Star Toggle */}
                    <div 
                      onClick={() => setIsFeatured(!isFeatured)}
                      className={cn(
                        "flex-1 p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between select-none",
                        isFeatured 
                          ? "bg-amber-500/10 border-amber-500/40 text-amber-900 dark:text-amber-200" 
                          : "bg-gray-50 dark:bg-stone-800 border-gray-200/80 dark:border-stone-700 text-gray-600 dark:text-stone-300 hover:bg-gray-100/70 dark:hover:bg-stone-750"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <Star size={16} fill={isFeatured ? "currentColor" : "none"} className={isFeatured ? "text-amber-500" : "text-gray-400 dark:text-stone-400"} />
                        <div>
                          <p className="text-xs font-black leading-tight">Pin as Featured Spotlight</p>
                          <p className="text-[10px] text-gray-400 dark:text-stone-400 font-medium">Shows with priority gold badge at the top</p>
                        </div>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={isFeatured}
                        onChange={() => {}}
                        className="rounded text-amber-500 h-4 w-4 pointer-events-none"
                      />
                    </div>

                    {/* Ember Loyalty Points */}
                    <div className="p-3.5 bg-gray-50 dark:bg-stone-800 border border-gray-200/80 dark:border-stone-700 rounded-2xl flex items-center justify-between sm:w-48">
                      <div className="flex items-center gap-2">
                        <Flame size={16} className="text-amber-500" />
                        <div>
                          <p className="text-xs font-black text-gray-800 dark:text-stone-200 leading-tight">Embers</p>
                          <p className="text-[10px] text-gray-400 dark:text-stone-400 font-medium">Credits granted</p>
                        </div>
                      </div>
                      <input 
                        type="number"
                        min="0"
                        max="500"
                        value={awardedCredits}
                        onChange={(e) => setAwardedCredits(Number(e.target.value))}
                        className="w-16 px-2 py-1 bg-white dark:bg-stone-700 border border-gray-200 dark:border-stone-600 rounded-xl text-xs font-black text-center text-gray-900 dark:text-stone-100"
                      />
                    </div>
                  </div>

                </div>

              </div>

              {/* Modal Footer */}
              <div className="p-6 md:p-8 bg-gray-50/80 dark:bg-stone-900/90 border-t border-gray-100 dark:border-stone-800 flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3.5 px-4 bg-white hover:bg-gray-100 dark:bg-stone-800 dark:hover:bg-stone-750 border border-gray-200 dark:border-stone-700 rounded-2xl font-bold text-xs text-gray-600 dark:text-stone-300 transition-colors cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !imageUrl || !caption.trim()}
                  className="flex-[2] py-3.5 px-6 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-2xl font-extrabold text-xs uppercase tracking-wider shadow-lg shadow-teal-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {uploading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>Publishing Directly...</span>
                    </>
                  ) : (
                    <>
                      <Zap size={15} />
                      <span>Publish Directly to Live Gallery</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
