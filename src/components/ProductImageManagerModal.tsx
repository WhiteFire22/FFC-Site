import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  X, 
  Trash2, 
  Check, 
  Star, 
  Image as ImageIcon, 
  Eye, 
  EyeOff, 
  RotateCcw, 
  Sparkles, 
  Link as LinkIcon, 
  Loader2, 
  AlertCircle,
  Plus,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { cn } from '../lib/utils';
import { 
  CustomProductImageData, 
  getCustomProductImages, 
  saveCustomProductImages, 
  deleteCustomProductImages, 
  compressImageFile 
} from '../lib/productCustomImages';
import { getAuthHeaders } from '../lib/firebase';

interface ProductImageManagerModalProps {
  productId: string | number;
  productName: string;
  stockThumbnailUrl?: string;
  stockImages?: string[];
  isOpen: boolean;
  onClose: () => void;
  onImagesUpdated?: (data: CustomProductImageData) => void | Promise<void>;
}

export default function ProductImageManagerModal({
  productId,
  productName,
  stockThumbnailUrl = '',
  stockImages = [],
  isOpen,
  onClose,
  onImagesUpdated
}: ProductImageManagerModalProps) {
  const [images, setImages] = useState<string[]>([]);
  const [primaryImage, setPrimaryImage] = useState<string>('');
  const [hideStockImages, setHideStockImages] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [urlInput, setUrlInput] = useState<string>('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [showUrlBox, setShowUrlBox] = useState<boolean>(false);
  const [savedSuccessToast, setSavedSuccessToast] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [confirmingReset, setConfirmingReset] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load current custom images for this product
  useEffect(() => {
    if (!isOpen) return;
    const existing = getCustomProductImages(productId);
    if (existing && existing.customImages && existing.customImages.length > 0) {
      setImages(existing.customImages);
      setPrimaryImage(existing.primaryImageUrl || existing.customImages[0]);
      setHideStockImages(existing.hideStockImages ?? true);
    } else {
      setImages([]);
      setPrimaryImage('');
      setHideStockImages(true);
    }
    setUrlInput('');
    setUrlError(null);
    setSavedSuccessToast(false);
    setConfirmingReset(false);
  }, [productId, isOpen]);

  if (!isOpen) return null;

  const handleFiles = async (fileList: FileList | File[]) => {
    const validFiles = Array.from(fileList).filter(f => 
      f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|svg|avif)$/i.test(f.name)
    );
    if (validFiles.length === 0) return;

    setIsProcessing(true);
    try {
      const processedDataUrls: string[] = [];
      for (const file of validFiles) {
        const compressed = await compressImageFile(file);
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
        processedDataUrls.push(finalUrl);
      }

      setImages(prev => {
        const next = [...prev, ...processedDataUrls];
        if (!primaryImage && next.length > 0) {
          setPrimaryImage(next[0]);
        }
        return next;
      });
      // By default when images are added, ensure hideStockImages is checked as user requested
      setHideStockImages(true);
    } catch (err) {
      console.error("Error processing custom image upload:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = urlInput.trim();
    if (!clean) return;
    if (!clean.startsWith('http://') && !clean.startsWith('https://') && !clean.startsWith('data:image/')) {
      setUrlError('Please enter a valid URL starting with http:// or https://');
      return;
    }

    setUrlError(null);
    setImages(prev => {
      const next = [...prev, clean];
      if (!primaryImage) setPrimaryImage(clean);
      return next;
    });
    setUrlInput('');
    setShowUrlBox(false);
    setHideStockImages(true);
  };

  const handleRemoveImage = (index: number) => {
    const target = images[index];
    const next = images.filter((_, i) => i !== index);
    setImages(next);
    if (primaryImage === target) {
      setPrimaryImage(next[0] || '');
    }
  };

  const handleSetPrimary = (imgUrl: string) => {
    setPrimaryImage(imgUrl);
  };

  const handleSave = async () => {
    setIsProcessing(true);
    const data: CustomProductImageData = {
      productId,
      customImages: images,
      primaryImageUrl: primaryImage || (images.length > 0 ? images[0] : undefined),
      hideStockImages: images.length > 0 ? hideStockImages : false
    };

    try {
      await saveCustomProductImages(data);
      if (onImagesUpdated) {
        await onImagesUpdated(data);
      }
      setSavedSuccessToast(true);
      setTimeout(() => {
        onClose();
      }, 450);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetToStock = async () => {
    if (!confirmingReset) {
      setConfirmingReset(true);
      return;
    }
    setConfirmingReset(false);
    setIsProcessing(true);
    try {
      await deleteCustomProductImages(productId);
      setImages([]);
      setPrimaryImage('');
      setHideStockImages(false);
      if (onImagesUpdated) {
        await onImagesUpdated({
          productId,
          customImages: [],
          primaryImageUrl: undefined,
          hideStockImages: false
        });
      }
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white dark:bg-stone-900 rounded-[32px] w-full max-w-2xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-6 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between bg-stone-50/50 dark:bg-stone-850/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-sm">
              <ImageIcon size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black font-heading text-stone-900 dark:text-stone-100">
                  Custom Product Photos
                </h3>
                {images.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    {images.length} Custom {images.length === 1 ? 'Photo' : 'Photos'}
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate max-w-md">
                Item: <span className="font-semibold text-stone-700 dark:text-stone-200">{productName}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-stone-200/60 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Stock Override Toggle */}
          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 flex items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                  Hide Stock Images
                </span>
                <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded bg-amber-500 text-stone-950">
                  Your Preference
                </span>
              </div>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                When enabled, the product will strictly use your uploaded photos and not use standard mockups.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setHideStockImages(!hideStockImages)}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                hideStockImages ? "bg-amber-600" : "bg-stone-300 dark:bg-stone-700"
              )}
              role="switch"
              aria-checked={hideStockImages}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                  hideStockImages ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>

          {/* Upload Zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "border-2 border-dashed rounded-3xl p-6 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[160px]",
              isDragging 
                ? "border-amber-500 bg-amber-500/10 scale-[1.01]" 
                : "border-stone-200 dark:border-stone-750 hover:border-amber-500/50 bg-stone-50/50 dark:bg-stone-850/30"
            )}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                if (e.target.files) handleFiles(e.target.files);
              }}
              multiple
              accept=".jpeg,.jpg,.png,.webp,image/jpeg,image/png,image/webp,image/*"
              className="hidden"
            />

            {isProcessing ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="animate-spin text-amber-600" size={32} />
                <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Optimizing and preparing photos...
                </span>
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                  <Upload size={22} />
                </div>
                <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Click to select photos or drag & drop here
                </h4>
                <p className="text-xs text-stone-400 dark:text-stone-500 mt-1">
                  Supports JPG, PNG, WEBP, and SVG (auto-optimized for lightning fast store speeds)
                </p>

                <div className="flex items-center gap-3 mt-4" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md transition-colors"
                  >
                    Browse Files
                  </button>
                  <span className="text-xs text-stone-400">or</span>
                  <button
                    type="button"
                    onClick={() => setShowUrlBox(!showUrlBox)}
                    className="px-4 py-2 rounded-xl bg-stone-200 dark:bg-stone-800 hover:bg-stone-300 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 font-bold text-xs transition-colors flex items-center gap-1.5"
                  >
                    <LinkIcon size={13} />
                    Paste Image Link
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Paste URL Box */}
          {showUrlBox && (
            <form onSubmit={handleAddUrl} className="p-4 rounded-2xl bg-stone-100 dark:bg-stone-800 space-y-3">
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                Image Web Link (URL)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/my-photo.jpg"
                  className="flex-1 px-3 py-2 text-xs rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors"
                >
                  Add Photo
                </button>
              </div>
              {urlError && (
                <p className="text-[11px] text-red-500 flex items-center gap-1">
                  <AlertCircle size={12} /> {urlError}
                </p>
              )}
            </form>
          )}

          {/* Uploaded Gallery Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Active Photos for this Item ({images.length})
              </h4>
              {images.length > 0 && (
                <span className="text-[11px] text-stone-400">
                  Star an image to make it the primary storefront cover photo
                </span>
              )}
            </div>

            {images.length === 0 ? (
              <div className="p-8 text-center bg-stone-50 dark:bg-stone-850/30 rounded-3xl border border-stone-100 dark:border-stone-800 text-stone-400">
                <p className="text-xs">No custom photos uploaded yet. The item is currently displaying standard product photos.</p>
                {stockThumbnailUrl && (
                  <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-[11px]">
                    <span className="text-stone-400">Stock preview:</span>
                    <img src={stockThumbnailUrl} alt="Stock" className="w-6 h-6 object-cover rounded" />
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((imgUrl, idx) => {
                  const isPrimary = (primaryImage === imgUrl) || (!primaryImage && idx === 0);
                  return (
                    <div
                      key={idx}
                      className={cn(
                        "relative group rounded-2xl overflow-hidden border-2 bg-white dark:bg-stone-850 flex flex-col shadow-sm transition-all",
                        isPrimary ? "border-amber-500 ring-2 ring-amber-500/20" : "border-stone-200 dark:border-stone-750"
                      )}
                    >
                      <div className="relative aspect-square w-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <img
                          src={imgUrl}
                          alt={`Custom product ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {isPrimary && (
                          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 font-black text-[9px] uppercase tracking-wider shadow-md flex items-center gap-1">
                            <Star size={10} className="fill-stone-950" />
                            Cover Photo
                          </div>
                        )}
                      </div>

                      <div className="p-2.5 bg-stone-50 dark:bg-stone-800 flex items-center justify-between text-xs border-t border-stone-100 dark:border-stone-750">
                        <button
                          type="button"
                          onClick={() => handleSetPrimary(imgUrl)}
                          className={cn(
                            "flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg transition-colors",
                            isPrimary 
                              ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 cursor-default" 
                              : "text-stone-500 hover:text-amber-600 hover:bg-stone-200 dark:hover:bg-stone-700"
                          )}
                        >
                          <Star size={12} className={isPrimary ? "fill-amber-500" : ""} />
                          {isPrimary ? "Primary" : "Set Cover"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="p-1 text-stone-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
                          title="Remove photo"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-850/70 flex items-center justify-between">
          <div>
            {images.length > 0 && (
              confirmingReset ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-red-600">Revert to stock?</span>
                  <button
                    type="button"
                    onClick={handleResetToStock}
                    disabled={isProcessing}
                    className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="px-2 py-1 rounded-lg bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleResetToStock}
                  disabled={isProcessing}
                  className="text-stone-400 hover:text-red-600 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} />
                  Revert to Stock Mockups
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800 text-xs font-bold transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isProcessing}
              className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-600/20 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Saving...
                </>
              ) : savedSuccessToast ? (
                <>
                  <CheckCircle2 size={14} />
                  Applied!
                </>
              ) : (
                <>
                  <Check size={14} />
                  Save & Apply
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
