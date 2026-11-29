import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Image as ImageIcon, 
  Video as VideoIcon, 
  FileText, 
  Music, 
  Upload, 
  Download, 
  Trash2, 
  Copy, 
  Check, 
  Sparkles, 
  AlertCircle, 
  RefreshCw, 
  Search, 
  ExternalLink, 
  Eye, 
  EyeOff, 
  Layers, 
  FolderKanban, 
  Grid, 
  List, 
  X, 
  Link, 
  Maximize2,
  HardDrive,
  BookOpen,
  Edit3,
  CheckCircle2
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { cn } from '../lib/utils';
import { 
  fetchSavedMedia, 
  uploadMediaAsset, 
  saveExternalMediaUrl, 
  deleteSavedMedia, 
  updateSavedMediaMetadata,
  syncAllBlogPostsImagesToMediaLibrary,
  SavedMediaItem, 
  MediaType 
} from '../lib/mediaStorage';
import { loadAllUnifiedPosts, updatePostCoverImage, savePostsPermanently } from '../utils/blogStorage';
import { BlogPost } from '../types';
import { KNOWN_SITE_FILLER_IMAGES } from './AdminFillerMediaManager';

export interface AdminMediaLibraryProps {
  brandSettings: any;
  onUpdateBranding?: (updated: any) => Promise<void> | void;
  onOpenImageOptimizer?: () => void;
  onSelectMediaForBlog?: (mediaUrl: string) => void;
}

export const MEDIA_CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'blog_covers', label: 'Blog & Chronicle Covers' },
  { id: 'battlemaps', label: 'Battlemaps & Lore Art' },
  { id: 'products', label: 'Apparel & Products' },
  { id: 'heroes', label: 'Hero Banners & Backgrounds' },
  { id: 'videos', label: 'Videos & Animations' },
  { id: 'general', label: 'General Site Assets' }
];

export default function AdminMediaLibrary({
  brandSettings,
  onUpdateBranding,
  onOpenImageOptimizer,
  onSelectMediaForBlog
}: AdminMediaLibraryProps) {
  // Navigation sub-tab
  const [activeSubTab, setActiveSubTab] = useState<'library' | 'filler'>('library');

  // Media Library State
  const [mediaItems, setMediaItems] = useState<SavedMediaItem[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncingBlogImages, setIsSyncingBlogImages] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');
  const [uploadTargetCategory, setUploadTargetCategory] = useState<string>('blog_covers');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<'all' | MediaType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'size' | 'name'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // URL Importer State
  const [showUrlModal, setShowUrlModal] = useState<boolean>(false);
  const [importUrlInput, setImportUrlInput] = useState<string>('');
  const [importTitleInput, setImportTitleInput] = useState<string>('');
  const [importCategoryInput, setImportCategoryInput] = useState<string>('blog_covers');
  const [isImportingUrl, setIsImportingUrl] = useState<boolean>(false);

  // Drag & Drop
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview Lightbox & Metadata Edit State
  const [previewItem, setPreviewItem] = useState<SavedMediaItem | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editCategory, setEditCategory] = useState<string>('blog_covers');
  const [editAltText, setEditAltText] = useState<string>('');
  const [isSavingMetadata, setIsSavingMetadata] = useState<boolean>(false);

  // Assign to Blog Post Modal State
  const [itemForBlogAssign, setItemForBlogAssign] = useState<SavedMediaItem | null>(null);
  const [selectedPostIdForCover, setSelectedPostIdForCover] = useState<string>('');
  const [isAssigningCover, setIsAssigningCover] = useState<boolean>(false);

  // Copied URL Feedback
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Delete Confirmation
  const [itemToDelete, setItemToDelete] = useState<SavedMediaItem | null>(null);

  // ===============================
  // Filler Images Legacy State
  // ===============================
  const [hideAllFiller, setHideAllFiller] = useState<boolean>(
    Boolean(brandSettings?.hideFillerImages)
  );
  const [removedUrls, setRemovedUrls] = useState<string[]>(
    brandSettings?.removedFillerUrls || []
  );
  const [customFillerUrlInput, setCustomFillerUrlInput] = useState('');
  const [isSavingFiller, setIsSavingFiller] = useState(false);

  // Load media & blog posts on mount
  useEffect(() => {
    initialLoadAndAutoSync();

    const handleMediaUpdated = () => {
      loadMediaOnly();
    };

    const handlePostUpdated = () => {
      loadAllUnifiedPosts().then(({ allPosts }) => setBlogPosts(allPosts)).catch(() => {});
    };

    window.addEventListener('fantasy-forge-media-updated', handleMediaUpdated);
    window.addEventListener('fantasy-forge-post-updated', handlePostUpdated);
    return () => {
      window.removeEventListener('fantasy-forge-media-updated', handleMediaUpdated);
      window.removeEventListener('fantasy-forge-post-updated', handlePostUpdated);
    };
  }, []);

  // Populate edit fields when previewItem changes
  useEffect(() => {
    if (previewItem) {
      setEditTitle(previewItem.title || '');
      setEditCategory(previewItem.category || 'blog_covers');
      setEditAltText(previewItem.altText || previewItem.title || '');
    }
  }, [previewItem]);

  const loadMediaOnly = async () => {
    try {
      const items = await fetchSavedMedia();
      setMediaItems(items);
    } catch (err) {
      console.error('Failed to load media:', err);
    }
  };

  const initialLoadAndAutoSync = async () => {
    setIsLoading(true);
    try {
      const [items, postsResult] = await Promise.all([
        fetchSavedMedia(),
        loadAllUnifiedPosts()
      ]);
      setMediaItems(items);
      const allPosts = postsResult.allPosts || [];
      setBlogPosts(allPosts);
      if (allPosts.length > 0 && !selectedPostIdForCover) {
        setSelectedPostIdForCover(allPosts[0].id);
      }

      // Check if any blog post has a coverImage or section image not yet indexed in mediaItems
      const knownUrls = new Set<string>();
      items.forEach((m) => {
        if (m.url) knownUrls.add(m.url);
        if (m.sourceUrl) knownUrls.add(m.sourceUrl);
        if (m.fullUrl) knownUrls.add(m.fullUrl);
      });

      const postsMissingInLibrary = allPosts.filter((p) => {
        const cov = p.coverImage || p.imageUrl;
        return cov && !knownUrls.has(cov);
      });

      if (postsMissingInLibrary.length > 0) {
        // Sync missing blog post images in background so Saved Media Library is always complete
        syncAllBlogPostsImagesToMediaLibrary(postsMissingInLibrary)
          .then(async ({ updatedPosts }) => {
            if (updatedPosts.length > 0) {
              await savePostsPermanently(updatedPosts);
            }
            const refreshed = await fetchSavedMedia();
            setMediaItems(refreshed);
          })
          .catch(() => {});
      }
    } catch (err: any) {
      console.error('Failed to load media:', err);
      setErrorMsg('Could not load saved media assets.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadMedia = async () => {
    setIsLoading(true);
    try {
      const [items, postsResult] = await Promise.all([
        fetchSavedMedia(),
        loadAllUnifiedPosts()
      ]);
      setMediaItems(items);
      setBlogPosts(postsResult.allPosts || []);
    } catch (err: any) {
      console.error('Failed to load media:', err);
      setErrorMsg('Could not load saved media assets.');
    } finally {
      setIsLoading(false);
    }
  };

  // Manual 1-Click Sync of All Blog Post Images into Saved Media Library
  const handleSyncAllBlogImages = async () => {
    setIsSyncingBlogImages(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const { allPosts } = await loadAllUnifiedPosts();
      setBlogPosts(allPosts);
      const { syncedCount, updatedPosts } = await syncAllBlogPostsImagesToMediaLibrary(allPosts);
      if (updatedPosts.length > 0) {
        await savePostsPermanently(updatedPosts);
      }
      const refreshed = await fetchSavedMedia();
      setMediaItems(refreshed);
      setSuccessMsg(
        `Synced all images from ${syncedCount} blog chronicles into your Saved Media Library!`
      );
      setTimeout(() => setSuccessMsg(''), 4500);
    } catch (err: any) {
      console.error('Failed to sync blog images:', err);
      setErrorMsg(`Error syncing blog images: ${err.message || 'Check connection'}`);
    } finally {
      setIsSyncingBlogImages(false);
    }
  };

  // Map each media item URL to the blog posts that use it
  const mediaUsageByUrl = useMemo(() => {
    const map = new Map<string, Array<{ id: string; title: string; role: string }>>();
    const addUsage = (url: string | undefined, post: BlogPost, role: string) => {
      if (!url || typeof url !== 'string') return;
      const clean = url.trim();
      if (!clean) return;
      const list = map.get(clean) || [];
      if (!list.some((x) => x.id === post.id)) {
        list.push({ id: post.id, title: post.title, role });
        map.set(clean, list);
      }
    };

    for (const post of blogPosts) {
      if (!post || !post.id) continue;
      addUsage(post.coverImage, post, 'Cover');
      addUsage(post.imageUrl, post, 'Cover');
      if (post.downloadAsset?.url) {
        addUsage(post.downloadAsset.url, post, 'Battlemap');
      }
      if (Array.isArray(post.sections)) {
        for (const sec of post.sections) {
          if (sec?.imageUrl) {
            addUsage(sec.imageUrl, post, sec.type === 'hero' ? 'Cover' : 'Section');
          }
          if (typeof sec?.content === 'string' && sec.content.includes('<img')) {
            const regex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
            let m: RegExpExecArray | null;
            while ((m = regex.exec(sec.content)) !== null) {
              addUsage(m[1], post, 'Inline');
            }
          }
        }
      }
    }
    return map;
  }, [blogPosts]);

  const getPostsUsingMedia = (item: SavedMediaItem) => {
    const byUrl = mediaUsageByUrl.get(item.url) || [];
    const bySource = item.sourceUrl ? mediaUsageByUrl.get(item.sourceUrl) || [] : [];
    const merged = [...byUrl];
    for (const s of bySource) {
      if (!merged.some((x) => x.id === s.id)) {
        merged.push(s);
      }
    }
    if (merged.length === 0 && Array.isArray(item.postIds) && item.postIds.length > 0) {
      for (const pid of item.postIds) {
        const found = blogPosts.find((p) => p.id === pid);
        if (found) {
          merged.push({ id: found.id, title: found.title, role: 'Blog' });
        }
      }
    }
    return merged;
  };

  // Handle File Uploads (Multiple supported)
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const fileList = Array.from(files);
    let successCount = 0;
    const chosenCat = categoryFilter !== 'all' ? categoryFilter : uploadTargetCategory;

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setUploadProgress(`Uploading ${i + 1} of ${fileList.length}: ${file.name}...`);
      try {
        await uploadMediaAsset(file, {
          category: chosenCat,
          tags: [chosenCat]
        });
        successCount++;
      } catch (err: any) {
        console.error(`Failed to upload ${file.name}:`, err);
        setErrorMsg(`Error uploading ${file.name}: ${err.message || 'Server error'}`);
      }
    }

    setIsUploading(false);
    setUploadProgress('');

    if (successCount > 0) {
      setSuccessMsg(`Successfully saved ${successCount} media asset${successCount > 1 ? 's' : ''} to /uploads/ & Firestore!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      loadMediaOnly();
    }
  };

  // Handle Drag & Drop
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files);
    }
  };

  // Handle Save from External URL
  const handleSaveFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = importUrlInput.trim();
    if (!url) return;

    setIsImportingUrl(true);
    setErrorMsg('');

    try {
      const item = await saveExternalMediaUrl(url, {
        title: importTitleInput.trim() || undefined,
        category: importCategoryInput
      });

      setSuccessMsg(`Successfully saved and cached "${item.title}" into site storage!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      setShowUrlModal(false);
      setImportUrlInput('');
      setImportTitleInput('');
      loadMediaOnly();
    } catch (err: any) {
      console.error('Failed to import media URL:', err);
      setErrorMsg(`Failed to save media from URL: ${err.message || 'Check link validity'}`);
    } finally {
      setIsImportingUrl(false);
    }
  };

  // Save edited metadata for previewItem
  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewItem) return;
    setIsSavingMetadata(true);
    try {
      await updateSavedMediaMetadata(previewItem.fileName || previewItem.id, {
        title: editTitle.trim() || previewItem.title,
        category: editCategory,
        altText: editAltText.trim()
      });
      setPreviewItem((prev) =>
        prev
          ? {
              ...prev,
              title: editTitle.trim() || prev.title,
              category: editCategory,
              altText: editAltText.trim()
            }
          : null
      );
      setSuccessMsg(`Updated metadata for "${editTitle.trim() || previewItem.title}"`);
      setTimeout(() => setSuccessMsg(''), 3000);
      loadMediaOnly();
    } catch (err: any) {
      setErrorMsg(`Failed to update metadata: ${err.message}`);
    } finally {
      setIsSavingMetadata(false);
    }
  };

  // Assign a Saved Media Image as the Cover Image of a Blog Post
  const handleConfirmAssignToPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForBlogAssign || !selectedPostIdForCover) return;
    setIsAssigningCover(true);
    setErrorMsg('');
    try {
      const updatedPost = await updatePostCoverImage(selectedPostIdForCover, itemForBlogAssign.url);
      if (updatedPost) {
        setBlogPosts((prev) =>
          prev.map((p) => (p.id === updatedPost.id ? updatedPost : p))
        );
        setSuccessMsg(
          `Applied "${itemForBlogAssign.title}" as the cover image for "${updatedPost.title}"!`
        );
        setTimeout(() => setSuccessMsg(''), 4500);
      }
      if (onSelectMediaForBlog) {
        onSelectMediaForBlog(itemForBlogAssign.url);
      }
      setItemForBlogAssign(null);
    } catch (err: any) {
      setErrorMsg(`Failed to assign cover image: ${err.message || 'Error updating post'}`);
    } finally {
      setIsAssigningCover(false);
    }
  };

  // Handle Delete
  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteSavedMedia(itemToDelete.fileName);
      setSuccessMsg(`Deleted asset "${itemToDelete.title}"`);
      setTimeout(() => setSuccessMsg(''), 3000);
      setItemToDelete(null);
      loadMediaOnly();
    } catch (err: any) {
      setErrorMsg(`Failed to delete asset: ${err.message}`);
    }
  };

  // Copy URL with toast
  const handleCopyUrl = (url: string) => {
    const full = url.startsWith('http') || url.startsWith('data:') ? url : `${window.location.origin}${url}`;
    navigator.clipboard.writeText(full);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2500);
  };

  // Filtered & Sorted items
  const filteredItems = mediaItems.filter((item) => {
    // Type filter
    if (typeFilter !== 'all' && item.mediaType !== typeFilter) return false;
    // Category filter
    if (categoryFilter !== 'all') {
      const itemCat = item.category || 'general';
      const usedPosts = getPostsUsingMedia(item);
      if (categoryFilter === 'blog_covers') {
        if (itemCat !== 'blog_covers' && usedPosts.length === 0) return false;
      } else if (itemCat !== categoryFilter) {
        return false;
      }
    }
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.fileName.toLowerCase().includes(q);
      const matchTitle = item.title?.toLowerCase().includes(q);
      const matchTags = Array.isArray(item.tags) && item.tags.some(t => t.toLowerCase().includes(q));
      const usedPosts = getPostsUsingMedia(item);
      const matchPost = usedPosts.some(p => p.title.toLowerCase().includes(q));
      if (!matchName && !matchTitle && !matchTags && !matchPost) return false;
    }
    return true;
  });

  filteredItems.sort((a, b) => {
    if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (sortBy === 'size') return b.size - a.size;
    if (sortBy === 'name') return a.title.localeCompare(b.title);
    return 0;
  });

  // Calculate stats
  const totalImages = mediaItems.filter(m => m.mediaType === 'image').length;
  const totalBlogLinked = mediaItems.filter(
    m => m.category === 'blog_covers' || getPostsUsingMedia(m).length > 0
  ).length;
  const totalSize = mediaItems.reduce((acc, m) => acc + (m.size || 0), 0);
  const totalSizeFormatted = totalSize >= 1024 * 1024 
    ? `${(totalSize / (1024 * 1024)).toFixed(1)} MB` 
    : `${(totalSize / 1024).toFixed(0)} KB`;

  // ===============================
  // Filler Images Legacy Actions
  // ===============================
  const saveFillerSettings = async (newHideAll: boolean, newRemovedUrls: string[]) => {
    setIsSavingFiller(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const updatedBrand = {
        ...(brandSettings || {}),
        hideFillerImages: newHideAll,
        removedFillerUrls: newRemovedUrls
      };

      const brandDocRef = doc(db, 'settings', 'brand');
      await setDoc(brandDocRef, { value: updatedBrand }, { merge: true });

      if (onUpdateBranding) {
        await onUpdateBranding(updatedBrand);
      }

      setSuccessMsg("Site filler media configuration saved successfully!");
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      console.error("Error saving filler image settings:", err);
      setErrorMsg("Failed to save media settings to Firestore.");
    } finally {
      setIsSavingFiller(false);
    }
  };

  const handleToggleHideAllFiller = async () => {
    const nextVal = !hideAllFiller;
    setHideAllFiller(nextVal);
    await saveFillerSettings(nextVal, removedUrls);
  };

  const handleToggleRemoveFillerImage = async (url: string) => {
    let nextList: string[];
    if (removedUrls.includes(url)) {
      nextList = removedUrls.filter(u => u !== url);
    } else {
      nextList = [...removedUrls, url];
    }
    setRemovedUrls(nextList);
    await saveFillerSettings(hideAllFiller, nextList);
  };

  const handleAddCustomFillerUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFillerUrlInput.trim()) return;
    const url = customFillerUrlInput.trim();
    if (removedUrls.includes(url)) {
      setErrorMsg("This URL is already in the removed list.");
      return;
    }
    const nextList = [...removedUrls, url];
    setRemovedUrls(nextList);
    setCustomFillerUrlInput('');
    await saveFillerSettings(hideAllFiller, nextList);
  };

  const handleRestoreAllFiller = async () => {
    if (!window.confirm("Restore all filler images across the entire site?")) return;
    setHideAllFiller(false);
    setRemovedUrls([]);
    await saveFillerSettings(false, []);
  };

  return (
    <div className="space-y-6">
      {/* Main Header with Stats & Sub-Tab Switcher */}
      <div className="bg-stone-900/90 border border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-wider font-mono mb-2">
              <FolderKanban size={14} />
              <span>Saved Media &amp; Blog Asset Vault</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-stone-100 font-heading">
              Media Hub: Saved Blog &amp; Website Assets
            </h2>
            <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-2xl">
              Every image uploaded to blog posts or added on this page is automatically saved to <code className="text-amber-400 font-mono text-[11px]">/uploads/</code> and backed up in Firestore <code className="text-amber-400 font-mono text-[11px]">saved_media</code> so it loads reliably across all browsers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black transition-all shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Upload size={14} />
              <span>Upload Media</span>
            </button>

            <button
              type="button"
              onClick={() => setShowUrlModal(true)}
              className="px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Link size={13} className="text-amber-400" />
              <span>Save from Web URL</span>
            </button>

            <button
              type="button"
              onClick={handleSyncAllBlogImages}
              disabled={isSyncingBlogImages}
              title="Scan all blog posts and save any cover, section, or inline images into the Saved Media Library"
              className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={13} className={cn(isSyncingBlogImages && "animate-spin")} />
              <span>{isSyncingBlogImages ? 'Syncing Blog Images...' : 'Sync Blog Images'}</span>
            </button>

            {onOpenImageOptimizer && (
              <button
                type="button"
                onClick={onOpenImageOptimizer}
                className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles size={13} />
                <span>Image Optimizer</span>
              </button>
            )}

            <button
              type="button"
              onClick={loadMedia}
              disabled={isLoading}
              title="Refresh Media List"
              className="p-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700 text-xs font-bold transition-all cursor-pointer disabled:opacity-40"
            >
              <RefreshCw size={14} className={cn(isLoading && "animate-spin text-amber-400")} />
            </button>
          </div>
        </div>

        {/* Hidden Multi-file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*,audio/*,.pdf"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files)}
        />

        {/* Quick Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-stone-800/80">
          <div className="bg-stone-950/60 border border-stone-800/60 rounded-2xl p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
              <FolderKanban size={18} />
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold text-stone-400 uppercase tracking-wider">Total Saved</div>
              <div className="text-base font-black text-stone-100 font-mono">{mediaItems.length} assets</div>
            </div>
          </div>

          <div className="bg-stone-950/60 border border-stone-800/60 rounded-2xl p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
              <ImageIcon size={18} />
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold text-stone-400 uppercase tracking-wider">Site Images</div>
              <div className="text-base font-black text-stone-100 font-mono">{totalImages} photos</div>
            </div>
          </div>

          <div className="bg-stone-950/60 border border-stone-800/60 rounded-2xl p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
              <BookOpen size={18} />
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold text-stone-400 uppercase tracking-wider">Blog &amp; Covers</div>
              <div className="text-base font-black text-stone-100 font-mono">{totalBlogLinked} linked</div>
            </div>
          </div>

          <div className="bg-stone-950/60 border border-stone-800/60 rounded-2xl p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
              <HardDrive size={18} />
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold text-stone-400 uppercase tracking-wider">Disk Storage</div>
              <div className="text-base font-black text-stone-100 font-mono">{totalSizeFormatted}</div>
            </div>
          </div>
        </div>

        {/* Sub-Tab Navigation Switcher */}
        <div className="flex items-center gap-2 mt-6 pt-5 border-t border-stone-800/80">
          <button
            type="button"
            onClick={() => setActiveSubTab('library')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer",
              activeSubTab === 'library'
                ? "bg-amber-500 text-stone-950 shadow-md font-mono"
                : "bg-stone-800/70 text-stone-400 hover:text-stone-200 hover:bg-stone-800 font-mono"
            )}
          >
            <FolderKanban size={14} />
            <span>Saved Media Library ({mediaItems.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('filler')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer",
              activeSubTab === 'filler'
                ? "bg-amber-500 text-stone-950 shadow-md font-mono"
                : "bg-stone-800/70 text-stone-400 hover:text-stone-200 hover:bg-stone-800 font-mono"
            )}
          >
            <Layers size={14} />
            <span>Site Filler Mockups &amp; Clean Mode</span>
            {hideAllFiller && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>
        </div>

        {/* Feedback Messages */}
        {uploadProgress && (
          <div className="mt-4 p-3 bg-amber-950/60 border border-amber-500/40 text-amber-300 rounded-xl text-xs flex items-center gap-2 animate-pulse">
            <RefreshCw size={14} className="animate-spin" />
            <span>{uploadProgress}</span>
          </div>
        )}
        {successMsg && (
          <div className="mt-4 p-3.5 bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs flex items-center gap-2">
            <Check size={15} className="shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mt-4 p-3.5 bg-rose-950/50 border border-rose-500/30 text-rose-300 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* ============================================================
          VIEW 1: SAVED MEDIA LIBRARY
          ============================================================ */}
      {activeSubTab === 'library' && (
        <div className="space-y-5">
          {/* Drag & Drop Zone with Target Category Selector */}
          <div
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "relative border-2 border-dashed rounded-3xl p-6 sm:p-7 text-center transition-all cursor-pointer group",
              isDragOver
                ? "border-amber-400 bg-amber-500/10 scale-[1.01]"
                : "border-stone-800 hover:border-amber-500/50 bg-stone-900/40 hover:bg-stone-900/70"
            )}
          >
            <div className="flex flex-col items-center justify-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 duration-200 transition-transform">
                <Upload size={22} />
              </div>
              <h3 className="text-sm sm:text-base font-black text-stone-200">
                Drag &amp; Drop Blog Images, Battlemaps, or Videos Here
              </h3>
              <p className="text-xs text-stone-400 max-w-md">
                Or click to browse your device. Files are saved to <code className="text-amber-400 font-mono">/uploads/</code> and indexed in Firestore with automatic fallback recovery.
              </p>
              <div
                className="flex flex-wrap items-center justify-center gap-2 pt-2"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-[11px] font-mono text-stone-400">Upload Category:</span>
                <select
                  value={uploadTargetCategory}
                  onChange={(e) => setUploadTargetCategory(e.target.value)}
                  className="bg-stone-950 border border-stone-700 rounded-xl px-3 py-1 text-xs text-amber-300 font-bold focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  {MEDIA_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Search, Category Filter & View Controls */}
          <div className="bg-stone-900/80 border border-stone-800 rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Search Input */}
              <div className="relative flex-1 max-w-md">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, filename, tag, or blog post title..."
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-9 pr-3.5 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 text-xs"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Type Filters */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer font-mono",
                    typeFilter === 'all'
                      ? "bg-amber-500 text-stone-950"
                      : "bg-stone-800/80 text-stone-400 hover:text-stone-200"
                  )}
                >
                  All ({mediaItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('image')}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer font-mono",
                    typeFilter === 'image'
                      ? "bg-amber-500 text-stone-950"
                      : "bg-stone-800/80 text-stone-400 hover:text-stone-200"
                  )}
                >
                  <ImageIcon size={12} />
                  <span>Images ({totalImages})</span>
                </button>
              </div>

              {/* Sort & View Mode */}
              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-300 focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="size">Largest Size</option>
                  <option value="name">Alphabetical</option>
                </select>

                <div className="flex items-center bg-stone-950 border border-stone-800 rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={cn(
                      "p-1.5 rounded-lg text-xs transition-colors cursor-pointer",
                      viewMode === 'grid' ? "bg-amber-500 text-stone-950" : "text-stone-400 hover:text-stone-200"
                    )}
                    title="Grid View"
                  >
                    <Grid size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={cn(
                      "p-1.5 rounded-lg text-xs transition-colors cursor-pointer",
                      viewMode === 'list' ? "bg-amber-500 text-stone-950" : "text-stone-400 hover:text-stone-200"
                    )}
                    title="List View"
                  >
                    <List size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Category Filter Bar */}
            <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-stone-800/80">
              {MEDIA_CATEGORIES.map((cat) => {
                const count =
                  cat.id === 'all'
                    ? mediaItems.length
                    : cat.id === 'blog_covers'
                    ? totalBlogLinked
                    : mediaItems.filter((m) => (m.category || 'general') === cat.id).length;
                const isActive = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5",
                      isActive
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                        : "bg-stone-950/60 text-stone-400 hover:text-stone-200 border border-stone-800"
                    )}
                  >
                    <span>{cat.label}</span>
                    <span className="text-[10px] font-mono opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Media Grid or List */}
          {isLoading ? (
            <div className="p-12 text-center bg-stone-900/40 border border-stone-800 rounded-3xl">
              <RefreshCw size={24} className="animate-spin text-amber-500 mx-auto mb-3" />
              <p className="text-sm font-bold text-stone-300">Scanning saved media repository...</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-12 text-center bg-stone-900/40 border border-stone-800 rounded-3xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-stone-800 text-stone-500 flex items-center justify-center mx-auto">
                <FolderKanban size={24} />
              </div>
              <h4 className="text-base font-bold text-stone-200">No media assets found</h4>
              <p className="text-xs text-stone-400 max-w-sm mx-auto">
                {searchQuery || typeFilter !== 'all' || categoryFilter !== 'all'
                  ? "No files matched your active filters or search terms."
                  : "You haven't uploaded any media yet. Drag and drop files above or click 'Sync Blog Images' to import existing blog post art."}
              </p>
              <div className="flex items-center justify-center gap-2">
                {(searchQuery || typeFilter !== 'all' || categoryFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setTypeFilter('all');
                      setCategoryFilter('all');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-bold hover:bg-amber-500/25 cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSyncAllBlogImages}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-bold hover:bg-emerald-500/25 cursor-pointer"
                >
                  Sync Blog Images
                </button>
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            /* Visual Grid */
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map((item) => {
                const usedPosts = getPostsUsingMedia(item);
                const catLabel =
                  MEDIA_CATEGORIES.find((c) => c.id === item.category)?.label || 'Site Asset';

                return (
                  <div
                    key={item.id}
                    className="group bg-stone-900/90 border border-stone-800 hover:border-amber-500/50 rounded-2xl overflow-hidden transition-all duration-200 flex flex-col shadow-lg hover:shadow-xl"
                  >
                    {/* Thumbnail / Media Container */}
                    <div 
                      onClick={() => setPreviewItem(item)}
                      className="relative aspect-video bg-stone-950 overflow-hidden cursor-pointer flex items-center justify-center border-b border-stone-800/80"
                    >
                      {item.mediaType === 'image' ? (
                        <img
                          src={item.url}
                          alt={item.altText || item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 duration-300 transition-transform"
                          loading="lazy"
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (item.fallbackDataUrl && target.src !== item.fallbackDataUrl) {
                              target.src = item.fallbackDataUrl;
                            } else if (item.sourceUrl && target.src !== item.sourceUrl) {
                              target.src = item.sourceUrl;
                            }
                          }}
                        />
                      ) : item.mediaType === 'video' ? (
                        <div className="relative w-full h-full flex items-center justify-center bg-stone-950">
                          <video
                            src={item.url}
                            className="w-full h-full object-cover opacity-75"
                            preload="metadata"
                          />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <div className="w-10 h-10 rounded-full bg-amber-500/90 text-stone-950 flex items-center justify-center shadow-lg">
                              <VideoIcon size={18} />
                            </div>
                          </div>
                        </div>
                      ) : item.mediaType === 'audio' ? (
                        <div className="p-4 flex flex-col items-center justify-center text-stone-400 gap-2">
                          <Music size={28} className="text-amber-400" />
                          <span className="text-[10px] font-mono uppercase">Audio Track</span>
                        </div>
                      ) : (
                        <div className="p-4 flex flex-col items-center justify-center text-stone-400 gap-2">
                          <FileText size={28} className="text-amber-400" />
                          <span className="text-[10px] font-mono uppercase">Document</span>
                        </div>
                      )}

                      {/* Format & Category Badge Overlay */}
                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-stone-950/85 text-amber-400 border border-amber-500/30 backdrop-blur-xs">
                          {catLabel.split(' ')[0]}
                        </span>
                        {usedPosts.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 backdrop-blur-xs flex items-center gap-1">
                            <CheckCircle2 size={10} />
                            <span>In {usedPosts.length} Post{usedPosts.length > 1 ? 's' : ''}</span>
                          </span>
                        )}
                      </div>

                      {/* Quick Lightbox Trigger Overlay */}
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setPreviewItem(item); }}
                          className="p-1.5 rounded-lg bg-stone-950/80 text-stone-200 hover:text-white border border-stone-700 backdrop-blur-xs cursor-pointer"
                          title="Expand & Edit Details"
                        >
                          <Maximize2 size={12} />
                        </button>
                      </div>

                      {/* Size Overlay */}
                      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-black/70 text-stone-300 backdrop-blur-xs">
                        {item.sizeFormatted}
                      </div>
                    </div>

                    {/* Info and Actions */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                      <div>
                        <h4 className="text-xs font-black text-stone-200 truncate" title={item.title}>
                          {item.title}
                        </h4>
                        <div className="text-[10px] text-stone-500 font-mono truncate mt-0.5" title={item.url}>
                          {item.url}
                        </div>
                        {usedPosts.length > 0 && (
                          <div className="mt-1.5 text-[10px] text-emerald-400/90 font-medium truncate">
                            Used in: {usedPosts.map((p) => p.title).join(', ')}
                          </div>
                        )}
                      </div>

                      {/* Action Bar */}
                      <div className="flex items-center justify-between gap-1 pt-2 border-t border-stone-800/80">
                        <div className="flex items-center gap-1">
                          {/* Copy URL */}
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(item.url)}
                            className={cn(
                              "px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                              copiedUrl === item.url
                                ? "bg-emerald-600 text-white"
                                : "bg-stone-800 hover:bg-stone-700 text-stone-300"
                            )}
                            title="Copy direct cross-browser URL"
                          >
                            {copiedUrl === item.url ? (
                              <>
                                <Check size={11} />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={11} className="text-amber-400" />
                                <span>Copy URL</span>
                              </>
                            )}
                          </button>

                          {/* Assign to Blog Post Cover */}
                          {item.mediaType === 'image' && (
                            <button
                              type="button"
                              onClick={() => {
                                setItemForBlogAssign(item);
                                if (blogPosts.length > 0 && !selectedPostIdForCover) {
                                  setSelectedPostIdForCover(blogPosts[0].id);
                                }
                              }}
                              className="px-2 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[10px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                              title="Set this image as a Blog Post Cover"
                            >
                              <BookOpen size={11} />
                              <span>Use in Blog</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {/* Download link */}
                          <a
                            href={item.url}
                            download={item.fileName}
                            className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-stone-200 transition-colors"
                            title="Download Asset"
                          >
                            <Download size={12} />
                          </a>

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => setItemToDelete(item)}
                            className="p-1.5 rounded-lg bg-stone-800/80 hover:bg-rose-950/60 text-stone-400 hover:text-rose-400 transition-colors cursor-pointer"
                            title="Delete from Library"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Detailed List View */
            <div className="bg-stone-900/80 border border-stone-800 rounded-3xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-950/80 text-[10px] font-mono uppercase text-stone-400 border-b border-stone-800">
                    <tr>
                      <th className="py-3 px-4">Asset Preview</th>
                      <th className="py-3 px-4">Title &amp; Path</th>
                      <th className="py-3 px-4">Category &amp; Blog Usage</th>
                      <th className="py-3 px-4">Size</th>
                      <th className="py-3 px-4">Date Saved</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800/60">
                    {filteredItems.map((item) => {
                      const usedPosts = getPostsUsingMedia(item);
                      return (
                        <tr key={item.id} className="hover:bg-stone-800/30 transition-colors">
                          <td className="py-2.5 px-4">
                            <div 
                              onClick={() => setPreviewItem(item)}
                              className="w-14 h-10 rounded-lg overflow-hidden bg-stone-950 border border-stone-800 flex items-center justify-center cursor-pointer"
                            >
                              {item.mediaType === 'image' ? (
                                <img
                                  src={item.url}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    if (item.fallbackDataUrl && e.currentTarget.src !== item.fallbackDataUrl) {
                                      e.currentTarget.src = item.fallbackDataUrl;
                                    }
                                  }}
                                />
                              ) : item.mediaType === 'video' ? (
                                <VideoIcon size={16} className="text-purple-400" />
                              ) : (
                                <FileText size={16} className="text-amber-400" />
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-medium max-w-xs truncate">
                            <div className="font-bold text-stone-200 truncate">{item.title}</div>
                            <div className="text-[10px] font-mono text-stone-500 truncate">{item.url}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-stone-950 border border-stone-800 text-amber-400">
                                {item.category || item.mediaType}
                              </span>
                              {usedPosts.length > 0 && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 truncate max-w-[180px]">
                                  {usedPosts[0].title}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-stone-400">
                            {item.sizeFormatted}
                          </td>
                          <td className="py-2.5 px-4 text-stone-400 text-[11px] font-mono">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {item.mediaType === 'image' && (
                                <button
                                  type="button"
                                  onClick={() => setItemForBlogAssign(item)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <BookOpen size={11} />
                                  <span>Use in Blog</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCopyUrl(item.url)}
                                className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Copy size={11} className="text-amber-400" />
                                <span>{copiedUrl === item.url ? 'Copied' : 'Copy'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setItemToDelete(item)}
                                className="p-1 rounded-lg text-stone-500 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          VIEW 2: SITE FILLER MOCKUPS & CLEAN MODE
          ============================================================ */}
      {activeSubTab === 'filler' && (
        <div className="space-y-6">
          <div className="bg-stone-900/80 border border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-stone-100 font-heading">
                  Site Filler Image Removal &amp; Clean Store Mode
                </h3>
                <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-xl">
                  Turn on Clean Store Mode to purge stock lifestyle mockups site-wide, or individually blacklist sample images from storefront galleries and hero sections.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRestoreAllFiller}
                disabled={isSavingFiller || (!hideAllFiller && removedUrls.length === 0)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 shrink-0"
              >
                Restore All Filler Images
              </button>
            </div>

            {/* Master Switch */}
            <div className="p-5 rounded-2xl bg-stone-950/70 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-stone-100">
                    Hide All Filler &amp; Placeholder Images (Site-Wide)
                  </span>
                  {hideAllFiller ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30 font-mono">
                      Active (Clean Mode)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-stone-800 text-stone-400 font-mono">
                      Sample Fallbacks Enabled
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-400 max-w-xl">
                  When toggled ON, placeholder mockups in the gallery and hero sections are completely removed so your store strictly renders authentic merchant apparel.
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleHideAllFiller}
                disabled={isSavingFiller}
                className={cn(
                  "px-5 py-2.5 rounded-xl text-xs font-black transition-all shadow-lg flex items-center gap-2 shrink-0 cursor-pointer",
                  hideAllFiller
                    ? "bg-amber-500 text-stone-950 hover:bg-amber-400"
                    : "bg-stone-800 text-stone-200 hover:bg-stone-700"
                )}
              >
                {hideAllFiller ? <EyeOff size={14} /> : <Eye size={14} />}
                <span>{hideAllFiller ? "Filler Images Hidden" : "Hide All Filler Images"}</span>
              </button>
            </div>

            {/* Granular catalog */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-black text-stone-300 uppercase tracking-wider font-mono">
                Known Stock Mockups ({KNOWN_SITE_FILLER_IMAGES.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {KNOWN_SITE_FILLER_IMAGES.map((img) => {
                  const isRemoved = hideAllFiller || removedUrls.includes(img.url);
                  return (
                    <div
                      key={img.id}
                      className={cn(
                        "p-4 rounded-2xl border transition-all flex gap-4 bg-stone-950/60",
                        isRemoved 
                          ? "border-rose-500/30 bg-rose-950/10 opacity-75" 
                          : "border-stone-800 hover:border-stone-700"
                      )}
                    >
                      <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-stone-950 border border-stone-800 shrink-0">
                        <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                        {isRemoved && (
                          <div className="absolute inset-0 bg-rose-950/80 backdrop-blur-[1px] flex items-center justify-center">
                            <span className="text-[9px] font-black uppercase text-rose-300">Hidden</span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="text-[10px] font-mono font-bold text-amber-400 uppercase">{img.location}</div>
                          <h5 className="text-xs font-black text-stone-200 truncate mt-0.5">{img.name}</h5>
                          <p className="text-[11px] text-stone-400 line-clamp-1 mt-0.5">{img.description}</p>
                        </div>

                        <div className="flex justify-end pt-2">
                          <button
                            type="button"
                            onClick={() => handleToggleRemoveFillerImage(img.url)}
                            disabled={isSavingFiller || hideAllFiller}
                            className={cn(
                              "px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40",
                              isRemoved
                                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                                : "bg-stone-800 hover:bg-rose-950 text-stone-300 border border-stone-700"
                            )}
                          >
                            {isRemoved ? <Check size={11} /> : <Trash2 size={11} />}
                            <span>{isRemoved ? "Restore" : "Remove"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Custom URL Blacklist form */}
            <div className="pt-4 border-t border-stone-800 space-y-3">
              <h4 className="text-xs font-black text-stone-300 uppercase tracking-wider font-mono">
                Exclude Any Additional Image By URL
              </h4>
              <form onSubmit={handleAddCustomFillerUrl} className="flex gap-2">
                <input
                  type="url"
                  value={customFillerUrlInput}
                  onChange={(e) => setCustomFillerUrlInput(e.target.value)}
                  placeholder="https://images.unsplash.com/... or site photo URL"
                  className="flex-1 bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={isSavingFiller || !customFillerUrlInput.trim()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-colors cursor-pointer disabled:opacity-50"
                >
                  Blacklist URL
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: ASSIGN IMAGE AS BLOG POST COVER
          ============================================================ */}
      {itemForBlogAssign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setItemForBlogAssign(null)}
        >
          <div
            className="bg-stone-900 border border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                  <BookOpen size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-stone-100 font-heading">
                    Set as Blog Chronicle Cover Image
                  </h3>
                  <p className="text-[11px] text-stone-400 truncate max-w-xs">
                    Asset: {itemForBlogAssign.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setItemForBlogAssign(null)}
                className="text-stone-400 hover:text-stone-200 p-1 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-stone-950 border border-stone-800">
              <img
                src={itemForBlogAssign.url}
                alt={itemForBlogAssign.title}
                className="w-full h-full object-cover"
              />
            </div>

            <form onSubmit={handleConfirmAssignToPost} className="space-y-4">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase text-stone-400 mb-1.5">
                  Choose Blog Post / Chronicle to Update
                </label>
                {blogPosts.length === 0 ? (
                  <p className="text-xs text-stone-500">No blog posts found.</p>
                ) : (
                  <select
                    value={selectedPostIdForCover}
                    onChange={(e) => setSelectedPostIdForCover(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    {blogPosts.map((post) => (
                      <option key={post.id} value={post.id}>
                        {post.title} ({post.status.toUpperCase()})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemForBlogAssign(null)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAssigningCover || !selectedPostIdForCover}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isAssigningCover ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Applying to Post...</span>
                    </>
                  ) : (
                    <>
                      <Check size={13} />
                      <span>Apply as Cover Image</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: SAVE MEDIA FROM WEB URL
          ============================================================ */}
      {showUrlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div 
            className="bg-stone-900 border border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                  <Link size={16} />
                </div>
                <h3 className="text-sm font-black text-stone-100 font-heading">
                  Save Media From External URL
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUrlModal(false)}
                className="text-stone-400 hover:text-stone-200 p-1 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-stone-400">
              Paste an external web image, Google Drive share link, or video URL. The server will download and store it permanently in <code className="text-amber-400 font-mono">/uploads/</code> and Firestore <code className="text-amber-400 font-mono">saved_media</code>.
            </p>

            <form onSubmit={handleSaveFromUrl} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase text-stone-400 mb-1">
                  Media Web URL (Image, Google Drive Link, or Video)
                </label>
                <input
                  type="url"
                  required
                  value={importUrlInput}
                  onChange={(e) => setImportUrlInput(e.target.value)}
                  placeholder="https://images.unsplash.com/... or Google Drive link"
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2.5 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase text-stone-400 mb-1">
                  Friendly Asset Title (Optional)
                </label>
                <input
                  type="text"
                  value={importTitleInput}
                  onChange={(e) => setImportTitleInput(e.target.value)}
                  placeholder="e.g. Ancient Dragon Lair Map, Golden Silk Robe"
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase text-stone-400 mb-1">
                  Category
                </label>
                <select
                  value={importCategoryInput}
                  onChange={(e) => setImportCategoryInput(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-stone-300 focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  {MEDIA_CATEGORIES.filter(c => c.id !== 'all').map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUrlModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isImportingUrl || !importUrlInput.trim()}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isImportingUrl ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Saving to Server...</span>
                    </>
                  ) : (
                    <>
                      <Check size={13} />
                      <span>Download &amp; Save to Media Library</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: MEDIA PREVIEW LIGHTBOX & METADATA EDITOR
          ============================================================ */}
      {previewItem && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setPreviewItem(null)}
        >
          <div 
            className="bg-stone-900 border border-stone-800 rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-stone-800 flex items-center justify-between bg-stone-950/60">
              <div className="min-w-0 pr-2">
                <h3 className="text-sm font-black text-stone-100 truncate">{previewItem.title}</h3>
                <div className="text-[10px] font-mono text-stone-400 truncate">{previewItem.fileName} &bull; {previewItem.sizeFormatted}</div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="text-stone-400 hover:text-stone-200 p-1.5 rounded-xl hover:bg-stone-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Media Body */}
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-stone-950 min-h-[260px]">
              {previewItem.mediaType === 'image' ? (
                <img
                  src={previewItem.url}
                  alt={previewItem.altText || previewItem.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[48vh] max-w-full object-contain rounded-xl shadow-2xl"
                />
              ) : previewItem.mediaType === 'video' ? (
                <video
                  src={previewItem.url}
                  controls
                  autoPlay
                  className="max-h-[48vh] max-w-full rounded-xl shadow-2xl"
                />
              ) : previewItem.mediaType === 'audio' ? (
                <div className="p-6 text-center space-y-4">
                  <Music size={48} className="text-amber-400 mx-auto" />
                  <audio src={previewItem.url} controls className="w-full max-w-md mx-auto" />
                </div>
              ) : (
                <div className="p-6 text-center space-y-3">
                  <FileText size={48} className="text-amber-400 mx-auto" />
                  <p className="text-xs text-stone-300">Document file ({previewItem.mimeType})</p>
                  <a
                    href={previewItem.url}
                    download={previewItem.fileName}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-stone-950 text-xs font-bold"
                  >
                    <Download size={14} /> Download Document
                  </a>
                </div>
              )}
            </div>

            {/* Metadata Editor & Direct Link Footer */}
            <div className="p-4 border-t border-stone-800 bg-stone-950/90 space-y-4">
              <form onSubmit={handleSaveMetadata} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-stone-400 mb-1">Asset Title</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-stone-400 mb-1">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                  >
                    {MEDIA_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] font-mono uppercase text-stone-400 mb-1">Alt Text (SEO)</label>
                    <input
                      type="text"
                      value={editAltText}
                      onChange={(e) => setEditAltText(e.target.value)}
                      placeholder="Describe image..."
                      className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingMetadata}
                    className="px-3.5 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Edit3 size={12} />
                    <span>{isSavingMetadata ? 'Saving...' : 'Save Info'}</span>
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={previewItem.url.startsWith('http') ? previewItem.url : `${window.location.origin}${previewItem.url}`}
                  className="flex-1 bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs font-mono text-stone-300 select-all"
                />
                <button
                  type="button"
                  onClick={() => handleCopyUrl(previewItem.url)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedUrl === previewItem.url ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedUrl === previewItem.url ? 'Copied' : 'Copy URL'}</span>
                </button>
                {previewItem.mediaType === 'image' && (
                  <button
                    type="button"
                    onClick={() => {
                      const item = previewItem;
                      setPreviewItem(null);
                      setItemForBlogAssign(item);
                    }}
                    className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen size={14} />
                    <span>Set as Blog Cover</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-stone-400 pt-1">
                <span className="font-mono text-[11px]">
                  Saved on {new Date(previewItem.createdAt).toLocaleDateString()}
                </span>
                <a
                  href={previewItem.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-amber-400 hover:text-amber-300 font-bold inline-flex items-center gap-1"
                >
                  <span>Open raw asset</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: DELETE CONFIRMATION
          ============================================================ */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div 
            className="bg-stone-900 border border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 size={24} />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-black text-stone-100 font-heading">
                Delete Media Asset?
              </h3>
              <p className="text-xs text-stone-400">
                Are you sure you want to permanently delete <strong className="text-stone-200">{itemToDelete.title}</strong>? Any pages or blog posts referencing this URL will no longer be able to load it.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
