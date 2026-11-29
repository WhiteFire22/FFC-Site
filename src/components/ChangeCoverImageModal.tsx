import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Upload, 
  Image as ImageIcon, 
  Check, 
  Loader2, 
  Sparkles, 
  RefreshCw, 
  ExternalLink, 
  Camera, 
  Map as MapIcon, 
  ShieldCheck, 
  Layers,
  ArrowRight,
  FolderKanban
} from 'lucide-react';
import { BlogPost } from '../types';
import { compressImage } from '../utils/imageCompressor';
import { updatePostCoverImage } from '../utils/blogStorage';
import { fetchSavedMedia, uploadMediaAsset, ensureImageSavedToLibrary, SavedMediaItem } from '../lib/mediaStorage';
import { getAuthHeaders } from '../lib/firebase';

export interface ChangeCoverImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: BlogPost;
  onCoverUpdated?: (newCoverUrl: string, updatedPost: BlogPost) => void;
  customPages?: any[];
}

// Curated high-fidelity fantasy & battlemap preset covers
export const CURATED_COVER_PRESETS = [
  {
    id: 'sphinx-map',
    label: 'Sphinx Sanctum Battlemap',
    category: 'Battlemap',
    url: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&auto=format&fit=crop&q=80',
    description: 'Ancient sandstone ruins, tactical ritual altars & desert dungeon'
  },
  {
    id: 'dragon-forge',
    label: 'Blacksmith Anvil & Embers',
    category: 'Crafting',
    url: 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1600&auto=format&fit=crop&q=80',
    description: 'Atmospheric dwarven forge with glowing embers and hammer'
  },
  {
    id: 'dungeon-catacombs',
    label: 'Catacomb Dungeon Map',
    category: 'Battlemap',
    url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80',
    description: 'Deep stone crypt with winding corridors and torchlit shadows'
  },
  {
    id: 'arcane-library',
    label: 'Grand Lore Library',
    category: 'Lore',
    url: 'https://images.unsplash.com/photo-1507842229451-7f01be777a26?w=1600&auto=format&fit=crop&q=80',
    description: 'Towering parchment shelves, mystical grimoires & candlelight'
  },
  {
    id: 'elven-grove',
    label: 'Enchanted Forest Grove',
    category: 'Environment',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1600&auto=format&fit=crop&q=80',
    description: 'Ancient elven woodland with sunbeams filtering through ancient boughs'
  },
  {
    id: 'dm-tabletop',
    label: 'Tabletop Dice & Miniatures',
    category: 'TTRPG',
    url: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1600&auto=format&fit=crop&q=80',
    description: 'Handcrafted d20 dice set, character sheets and campaign maps'
  },
  {
    id: 'frostpeak-citadel',
    label: 'Frostpeak Fortress',
    category: 'Environment',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&auto=format&fit=crop&q=80',
    description: 'Jagged snowy mountain peaks guarding the northern realm'
  },
  {
    id: 'tavern-hearth',
    label: 'Warm Tavern Hearth',
    category: 'Roleplay',
    url: 'https://images.unsplash.com/photo-1558244661-d248897f7bc4?w=1600&auto=format&fit=crop&q=80',
    description: 'Rustic wooden tavern with crackling stone fireplace and tankards'
  }
];

function parseGoogleDriveImageUrl(rawUrl: string): { isGoogleDrive: boolean; convertedUrl: string } {
  if (!rawUrl || !rawUrl.includes('drive.google.com')) {
    return { isGoogleDrive: false, convertedUrl: rawUrl };
  }
  const fileIdMatch = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (fileIdMatch && fileIdMatch[1]) {
    const fileId = fileIdMatch[1];
    return {
      isGoogleDrive: true,
      convertedUrl: `https://lh3.googleusercontent.com/d/${fileId}`
    };
  }
  return { isGoogleDrive: true, convertedUrl: rawUrl };
}

export const ChangeCoverImageModal: React.FC<ChangeCoverImageModalProps> = ({
  isOpen,
  onClose,
  post,
  onCoverUpdated,
  customPages
}) => {
  const [selectedUrl, setSelectedUrl] = useState<string>(post.coverImage || '');
  const [savedMedia, setSavedMedia] = useState<SavedMediaItem[]>([]);
  const [loadingSavedMedia, setLoadingSavedMedia] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync with current post cover and load saved media library when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedUrl(post.coverImage || post.imageUrl || '');
      setUploadError(null);
      loadSavedMediaItems();
    }
  }, [isOpen, post.coverImage, post.imageUrl]);

  const loadSavedMediaItems = async () => {
    setLoadingSavedMedia(true);
    try {
      const items = await fetchSavedMedia();
      setSavedMedia(items.filter(m => m.mediaType === 'image' || !m.mediaType || m.url.match(/\.(webp|png|jpg|jpeg|svg|gif|avif)$/i)));
    } catch (e) {
      console.warn('Failed to load saved media items:', e);
    } finally {
      setLoadingSavedMedia(false);
    }
  };

  if (!isOpen) return null;

  const currentCover = post.coverImage || post.imageUrl || '';
  const isChanged = selectedUrl.trim() !== currentCover.trim();

  // Handle local file upload (Saves directly to site /uploads/ and registers in Saved Media Library)
  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose a valid image file (PNG, JPG, WebP, GIF)');
      return;
    }
    setUploadError(null);
    setIsUploading(true);
    try {
      const compressed = await compressImage(file, 1800, 1800, 0.9);
      let finalUrl = compressed;

      try {
        const item = await uploadMediaAsset(file, {
          category: 'blog_covers',
          title: `${post.title} Cover`
        });
        if (item && item.url) {
          finalUrl = item.url;
        }
      } catch (uploadErr) {
        // Fallback to /api/blog/upload-image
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
        } catch (innerErr) {
          console.warn('Server image upload endpoint notice, using compressed data URL:', innerErr);
        }
      }

      setSelectedUrl(finalUrl);
      loadSavedMediaItems();
    } catch (err: any) {
      console.error('Image compression error:', err);
      setUploadError(err.message || 'Failed to process image file');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleSave = async () => {
    const trimmed = selectedUrl.trim();
    if (!trimmed) {
      setUploadError('Please select an image or enter a valid image URL');
      return;
    }

    setIsSaving(true);
    setUploadError(null);

    try {
      let finalLibraryUrl = trimmed;
      try {
        const { url: savedUrl } = await ensureImageSavedToLibrary(trimmed, {
          title: `${post.title} - Cover`,
          category: 'blog_covers',
          tags: ['blog-cover', (post.category || 'chronicle').toLowerCase()],
          postId: post.id
        });
        if (savedUrl) {
          finalLibraryUrl = savedUrl;
        }
      } catch (libErr) {
        console.warn('Media library registration note:', libErr);
      }

      const updated = await updatePostCoverImage(post.id, finalLibraryUrl, customPages);
      if (updated && onCoverUpdated) {
        onCoverUpdated(updated.coverImage || finalLibraryUrl, updated);
      }
      onClose();
    } catch (err: any) {
      console.error('Failed to save cover image:', err);
      setUploadError(err.message || 'Failed to persist cover image');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between bg-stone-50/80 dark:bg-stone-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Camera size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-heading font-black text-lg text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <span>Change Cover Image</span>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                  {post.category || 'Chronicle'}
                </span>
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate max-w-md">
                {post.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Live Preview Card */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono font-bold text-stone-500 dark:text-stone-400">
              <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
                <Sparkles size={12} className="text-amber-500" />
                <span>Live Cover Header Preview</span>
              </span>
              {isChanged && (
                <span className="text-amber-600 dark:text-amber-400 font-bold text-[11px] flex items-center gap-1">
                  <span>● Unsaved Changes</span>
                </span>
              )}
            </div>

            <div className="relative aspect-[16/7] w-full rounded-2xl overflow-hidden bg-stone-950 border border-stone-200 dark:border-stone-800 shadow-inner group">
              {selectedUrl ? (
                <img
                  src={selectedUrl}
                  alt="Cover preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover filter brightness-[0.75] transition-transform duration-500 group-hover:scale-102"
                  onError={() => {
                    setUploadError('Image failed to load. Please verify the URL or try uploading a file.');
                  }}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-stone-500 space-y-2">
                  <ImageIcon size={32} />
                  <span className="text-xs">No cover image selected</span>
                </div>
              )}

              {/* Title & Category Overlay Simulation */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-4 pointer-events-none">
                <span className="text-[10px] font-mono uppercase text-amber-300 font-bold">
                  {post.category || 'Anvil & Scroll'}
                </span>
                <h3 className="text-sm sm:text-base font-heading font-black text-white line-clamp-1 drop-shadow-sm">
                  {post.title}
                </h3>
              </div>

              {/* Resolution / Source Badge */}
              <div className="absolute top-3 right-3 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-xl text-[10px] font-mono text-stone-300 border border-white/10 flex items-center gap-1.5 pointer-events-none">
                <Layers size={11} className="text-amber-400" />
                <span>16:9 Banner Display</span>
              </div>
            </div>

            {selectedUrl.startsWith('/uploads/') && (
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs flex items-center gap-2">
                <ShieldCheck size={14} className="shrink-0 text-emerald-500" />
                <span>
                  <strong>Saved Site Asset:</strong> Stored locally on the server ({selectedUrl}). Displays reliably across all browsers without Google Drive limits or CORS blocks.
                </span>
              </div>
            )}
          </div>

          {/* Option 1: Saved Media Library Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
                <FolderKanban size={13} className="text-amber-500" />
                <span>Option 1: Saved Media Library</span>
              </label>
              <span className="text-[10px] font-mono text-stone-500">
                {savedMedia.length} saved assets
              </span>
            </div>

            {loadingSavedMedia ? (
              <div className="p-4 text-center text-xs text-stone-400 bg-stone-50 dark:bg-stone-950/40 rounded-xl border border-stone-200 dark:border-stone-800">
                <Loader2 size={14} className="animate-spin inline mr-1 text-amber-500" />
                Loading saved media...
              </div>
            ) : savedMedia.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-48 overflow-y-auto p-1">
                {savedMedia.map((m) => {
                  const isSelected = selectedUrl === m.url;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => {
                        setSelectedUrl(m.url);
                        setUploadError(null);
                      }}
                      className={`relative rounded-xl overflow-hidden border text-left p-1.5 transition-all cursor-pointer group flex flex-col justify-between ${
                        isSelected
                          ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10'
                          : 'border-stone-200 dark:border-stone-800 hover:border-amber-400 bg-stone-50/50 dark:bg-stone-950/40'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-stone-900 mb-1">
                        <img
                          src={m.url}
                          alt={m.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {isSelected && (
                          <div className="absolute inset-0 bg-amber-600/40 flex items-center justify-center">
                            <div className="w-5 h-5 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shadow-md">
                              <Check size={12} strokeWidth={3} />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="text-[10px] font-heading font-black text-stone-900 dark:text-stone-100 truncate leading-tight">
                        {m.title}
                      </div>
                      <div className="text-[9px] font-mono text-stone-400 truncate">
                        {m.sizeFormatted}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 text-center text-xs text-stone-500 bg-stone-50 dark:bg-stone-950/40 rounded-xl border border-dashed border-stone-200 dark:border-stone-800">
                No uploaded media yet. Upload an image below to automatically save it to your permanent library!
              </div>
            )}
          </div>

          {/* Option 2: Upload Dropzone */}
          <div className="space-y-2">
            <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
              Option 2: Upload New Image to Library
            </label>
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-4 sm:p-5 text-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-amber-500 bg-amber-500/10'
                  : 'border-stone-300 dark:border-stone-700 hover:border-amber-500 dark:hover:border-amber-500 bg-stone-50/50 dark:bg-stone-950/40 hover:bg-stone-50 dark:hover:bg-stone-900/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
              <div className="flex flex-col items-center justify-center gap-2">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 border border-amber-500/30 flex items-center justify-center">
                  {isUploading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Upload size={18} />
                  )}
                </div>
                <div className="text-xs">
                  <span className="font-bold text-amber-600 dark:text-amber-400">Click to upload</span> or drag and drop an image
                </div>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 font-mono">
                  PNG, JPG, WebP up to 25MB • Automatically optimized for 4K tactical display
                </p>
              </div>
            </div>
          </div>

          {/* Custom URL Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                Option 3: Direct Image URL or External Web Link
              </label>
              {selectedUrl.includes('drive.google.com') || selectedUrl.includes('googleusercontent.com/d/') ? (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                  Google Drive Detected
                </span>
              ) : null}
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={selectedUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  const driveCheck = parseGoogleDriveImageUrl(val);
                  setSelectedUrl(driveCheck.convertedUrl);
                  setUploadError(null);
                }}
                placeholder="https://images.unsplash.com/... or Google Drive share link..."
                className="flex-1 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl px-3.5 py-2.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-amber-500 font-mono"
              />
              {selectedUrl && (
                <button
                  type="button"
                  onClick={() => setSelectedUrl('')}
                  className="px-3 py-2 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 transition-colors cursor-pointer"
                  title="Clear URL"
                >
                  Clear
                </button>
              )}
            </div>
            {(selectedUrl.includes('drive.google.com') || selectedUrl.includes('googleusercontent.com/d/')) && (
              <p className="text-[11px] text-blue-600 dark:text-blue-400 font-mono bg-blue-500/10 p-2.5 rounded-xl border border-blue-500/20">
                ⚡ <strong>Google Drive Tip:</strong> Converted to direct display link. Ensure sharing is set to "Anyone with the link can view". Note: Google Drive daily download quotas can cause broken images under traffic; for maximum speed & stability, uploading directly via Option 1 or 2 is recommended.
              </p>
            )}
          </div>

          {/* Presets Library */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
                <MapIcon size={13} className="text-amber-500" />
                <span>Option 4: Curated Fantasy & Battlemap Library</span>
              </label>
              <span className="text-[10px] font-mono text-stone-500">
                8 Instant Presets
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CURATED_COVER_PRESETS.map((preset) => {
                const isSelected = selectedUrl === preset.url;
                return (
                  <button
                    type="button"
                    key={preset.id}
                    onClick={() => {
                      setSelectedUrl(preset.url);
                      setUploadError(null);
                    }}
                    className={`relative rounded-xl overflow-hidden border text-left p-1.5 transition-all cursor-pointer group flex flex-col justify-between ${
                      isSelected
                        ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/10'
                        : 'border-stone-200 dark:border-stone-800 hover:border-amber-400 bg-stone-50/50 dark:bg-stone-950/40'
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-stone-900 mb-1.5">
                      <img
                        src={preset.url}
                        alt={preset.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {isSelected && (
                        <div className="absolute inset-0 bg-amber-600/40 flex items-center justify-center">
                          <div className="w-5 h-5 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shadow-md">
                            <Check size={12} strokeWidth={3} />
                          </div>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-[10px] font-heading font-black text-stone-900 dark:text-stone-100 truncate leading-tight">
                        {preset.label}
                      </div>
                      <div className="text-[8.5px] font-mono text-stone-400 dark:text-stone-500">
                        {preset.category}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Message */}
          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <span className="shrink-0 font-bold">⚠️</span>
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-950/80 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-stone-500 dark:text-stone-400 font-mono hidden sm:block">
            {isChanged ? '⚡ Ready to save across vault & database' : 'Select or upload an image to apply'}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving || isUploading}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isUploading || !selectedUrl.trim()}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-500 text-white shadow-md flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 active:scale-95"
            >
              {isSaving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Saving Cover...</span>
                </>
              ) : (
                <>
                  <Check size={14} strokeWidth={2.5} />
                  <span>Apply Cover Image</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChangeCoverImageModal;
