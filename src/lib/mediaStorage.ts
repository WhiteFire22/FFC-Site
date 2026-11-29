// Fantasy Forge Saved Media & Asset Storage Management
// Provides robust, cross-browser local & Firestore media synchronization,
// automatic self-healing of /uploads/ assets, and full blog post image indexing.

import { db, getAuthHeaders } from './firebase';
import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  deleteDoc 
} from 'firebase/firestore';
import { compressImage, compressBase64Image } from '../utils/imageCompressor';
import { BlogPost } from '../types';

export type MediaType = 'image' | 'video' | 'audio' | 'document' | 'other';

export interface SavedMediaItem {
  id: string;
  fileName: string;
  title: string;
  url: string;
  fullUrl?: string;
  sourceUrl?: string;
  fallbackDataUrl?: string;
  size: number;
  sizeFormatted: string;
  mediaType: MediaType;
  mimeType?: string;
  createdAt: string;
  category?: string;
  tags?: string[];
  altText?: string;
  uploader?: string;
  postIds?: string[];
}

const LOCAL_STORAGE_MEDIA_CACHE = 'fantasy_forge_saved_media_cache';

/**
 * Convert Google Drive share links into direct image URLs
 */
export function normalizeMediaUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed.includes('drive.google.com')) return trimmed;
  const fileIdMatch =
    trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (fileIdMatch && fileIdMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${fileIdMatch[1]}`;
  }
  return trimmed;
}

/**
 * Generate a safe Firestore document ID from a filename or URL
 */
function toSafeDocId(fileNameOrUrl: string): string {
  const clean = String(fileNameOrUrl || '')
    .trim()
    .replace(/^\/uploads\//, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
  return clean.slice(0, 120) || `media_${Date.now()}`;
}

/**
 * Update local storage media cache with a new or updated item
 */
function upsertLocalMediaCache(item: SavedMediaItem): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_MEDIA_CACHE);
    const list: SavedMediaItem[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex(
      (m) => m.fileName === item.fileName || m.id === item.id || m.url === item.url
    );
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...item };
    } else {
      list.unshift(item);
    }
    localStorage.setItem(LOCAL_STORAGE_MEDIA_CACHE, JSON.stringify(list.slice(0, 250)));
  } catch {
    // Non-fatal if localStorage is near quota
  }
}

/**
 * Persist a SavedMediaItem to Firestore saved_media collection
 */
export async function syncMediaItemToFirestore(item: SavedMediaItem): Promise<void> {
  try {
    const docId = toSafeDocId(item.fileName || item.id);
    const docRef = doc(db, 'saved_media', docId);
    const payload: Record<string, any> = {
      id: item.id || docId,
      fileName: item.fileName || docId,
      title: item.title || item.fileName || 'Saved Media',
      url: item.url,
      fullUrl: item.fullUrl || item.url,
      size: item.size || 0,
      sizeFormatted: item.sizeFormatted || 'Saved Asset',
      mediaType: item.mediaType || 'image',
      mimeType: item.mimeType || 'image/webp',
      category: item.category || 'general',
      tags: Array.isArray(item.tags) ? item.tags : [],
      altText: item.altText || '',
      uploader: item.uploader || 'staff',
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    if (item.sourceUrl) payload.sourceUrl = item.sourceUrl;
    if (item.fallbackDataUrl && item.fallbackDataUrl.length < 750000) {
      payload.fallbackDataUrl = item.fallbackDataUrl;
    }
    if (Array.isArray(item.postIds) && item.postIds.length > 0) {
      payload.postIds = item.postIds;
    }
    await setDoc(docRef, payload, { merge: true });
  } catch (err) {
    console.warn('[mediaStorage] Firestore sync note:', err);
  }
}

/**
 * Fetch all saved media assets from server /uploads directory and Firestore,
 * and self-heal any missing server /uploads/ files from Firestore fallbackDataUrl.
 */
export async function fetchSavedMedia(): Promise<SavedMediaItem[]> {
  const mergedMap = new Map<string, SavedMediaItem>();
  const serverFileNames = new Set<string>();

  // 1. Fetch from server API endpoint (/api/media)
  try {
    const res = await fetch('/api/media');
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.media)) {
        for (const item of data.media) {
          serverFileNames.add(item.fileName);
          mergedMap.set(item.fileName, {
            ...item,
            id: item.id || item.fileName,
            category: item.category || 'general',
            tags: Array.isArray(item.tags) ? item.tags : []
          });
        }
      }
    }
  } catch (err) {
    console.warn('[mediaStorage] Server media fetch note:', err);
  }

  // 2. Fetch metadata from Firestore saved_media collection to enrich with tags/titles & self-heal
  const firestoreIds = new Set<string>();
  try {
    const colRef = collection(db, 'saved_media');
    const snapshot = await getDocs(colRef);
    const healPromises: Promise<void>[] = [];

    snapshot.forEach((docSnap) => {
      const fData = docSnap.data();
      const fileName = fData.fileName || docSnap.id;
      firestoreIds.add(fileName);
      const existing = mergedMap.get(fileName);

      if (existing) {
        mergedMap.set(fileName, {
          ...existing,
          title: fData.title || existing.title,
          category: fData.category || existing.category || 'general',
          tags: Array.isArray(fData.tags) && fData.tags.length > 0 ? fData.tags : existing.tags,
          altText: fData.altText || existing.altText,
          uploader: fData.uploader || existing.uploader,
          sourceUrl: fData.sourceUrl || existing.sourceUrl,
          fallbackDataUrl: fData.fallbackDataUrl || existing.fallbackDataUrl,
          postIds: Array.isArray(fData.postIds) ? fData.postIds : existing.postIds
        });
      } else if (fData.url) {
        // Known file recorded in Firestore
        const itemObj: SavedMediaItem = {
          id: docSnap.id,
          fileName,
          title: fData.title || fileName,
          url: fData.url,
          fullUrl: fData.fullUrl || fData.url,
          sourceUrl: fData.sourceUrl,
          fallbackDataUrl: fData.fallbackDataUrl,
          size: fData.size || 0,
          sizeFormatted: fData.sizeFormatted || 'Saved Asset',
          mediaType: fData.mediaType || 'image',
          mimeType: fData.mimeType || 'image/webp',
          createdAt: fData.createdAt || new Date().toISOString(),
          category: fData.category || 'general',
          tags: Array.isArray(fData.tags) ? fData.tags : [],
          altText: fData.altText,
          uploader: fData.uploader,
          postIds: Array.isArray(fData.postIds) ? fData.postIds : []
        };
        mergedMap.set(fileName, itemObj);

        // Self-heal: if this is an /uploads/ file missing from server disk and we have fallbackDataUrl or sourceUrl, restore it to disk!
        if (
          fData.url.startsWith('/uploads/') &&
          !serverFileNames.has(fileName) &&
          healPromises.length < 15
        ) {
          if (fData.fallbackDataUrl && String(fData.fallbackDataUrl).startsWith('data:')) {
            healPromises.push(
              getAuthHeaders()
                .then((authHeaders) =>
                  fetch('/api/media/upload', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders },
                    body: JSON.stringify({
                      fileData: fData.fallbackDataUrl,
                      fileName,
                      preserveFileName: true,
                      title: itemObj.title,
                      category: itemObj.category,
                      tags: itemObj.tags
                    })
                  })
                )
                .then(() => {})
                .catch(() => {})
            );
          }
        }
      }
    });

    if (healPromises.length > 0) {
      Promise.allSettled(healPromises).catch(() => {});
    }

    // Also ensure any server /uploads/ files that aren't in Firestore yet get recorded in Firestore
    for (const [fileName, srvItem] of Array.from(mergedMap.entries())) {
      if (serverFileNames.has(fileName) && !firestoreIds.has(fileName)) {
        syncMediaItemToFirestore(srvItem).catch(() => {});
      }
    }
  } catch (firestoreErr) {
    console.warn('[mediaStorage] Firestore saved_media query note:', firestoreErr);
  }

  // 3. Merge any items from localStorage cache that might not have finished syncing yet
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_MEDIA_CACHE);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          for (const cItem of parsed) {
            if (cItem && cItem.fileName && !mergedMap.has(cItem.fileName)) {
              mergedMap.set(cItem.fileName, cItem);
            }
          }
        }
      }
    } catch {
      // Ignore cache parse error
    }
  }

  const result = Array.from(mergedMap.values());
  // Sort newest first
  result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Update local cache
  if (typeof window !== 'undefined' && result.length > 0) {
    try {
      // Strip huge fallbackDataUrl from localStorage array if needed to stay well within 5MB quota
      const compactForLocal = result.slice(0, 250).map((it) => ({
        ...it,
        fallbackDataUrl:
          it.fallbackDataUrl && it.fallbackDataUrl.length < 40000 ? it.fallbackDataUrl : undefined
      }));
      localStorage.setItem(LOCAL_STORAGE_MEDIA_CACHE, JSON.stringify(compactForLocal));
    } catch {
      // Non-fatal if localStorage is near quota
    }
  }

  return result;
}

/**
 * Upload a media File directly to /api/media/upload and sync to Firestore with a resilient fallback
 */
export async function uploadMediaAsset(
  file: File,
  options?: {
    category?: string;
    tags?: string[];
    title?: string;
    altText?: string;
    uploader?: string;
    postId?: string;
  }
): Promise<SavedMediaItem> {
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
  const isSvgOrGif = file.type.includes('svg') || file.type.includes('gif');

  let base64Payload: string;
  let fallbackDataUrl: string | undefined;

  if (isImage && !isSvgOrGif) {
    try {
      base64Payload = await compressImage(file, 1800, 1800, 0.9);
    } catch {
      base64Payload = await readFileAsBase64(file);
    }
    try {
      fallbackDataUrl = await compressImage(file, 720, 720, 0.72);
    } catch {
      fallbackDataUrl = base64Payload.length < 250000 ? base64Payload : undefined;
    }
  } else {
    base64Payload = await readFileAsBase64(file);
    if (isImage && base64Payload.length < 300000) {
      fallbackDataUrl = base64Payload;
    }
  }

  return uploadBase64MediaAsset(base64Payload, file.name, {
    ...options,
    mimeType: file.type,
    fallbackDataUrl
  });
}

/**
 * Upload a base64 / data: URL media asset to /api/media/upload and sync to Firestore
 */
export async function uploadBase64MediaAsset(
  dataUrl: string,
  fileName: string = 'uploaded_image.webp',
  options?: {
    category?: string;
    tags?: string[];
    title?: string;
    altText?: string;
    mimeType?: string;
    uploader?: string;
    fallbackDataUrl?: string;
    postId?: string;
  }
): Promise<SavedMediaItem> {
  const cleanTitle =
    options?.title ||
    fileName
      .replace(/^\d+_/, '')
      .replace(/\.[^/.]+$/, '')
      .replace(/[-_]/g, ' ')
      .trim() ||
    'Uploaded Image';

  let fallbackDataUrl = options?.fallbackDataUrl;
  if (!fallbackDataUrl && dataUrl.startsWith('data:image/')) {
    try {
      fallbackDataUrl = await compressBase64Image(dataUrl, 720, 720, 0.7, 'webp');
    } catch {
      if (dataUrl.length < 250000) fallbackDataUrl = dataUrl;
    }
  }

  const payload = {
    fileData: dataUrl,
    fileName,
    mimeType: options?.mimeType || 'image/webp',
    category: options?.category || 'blog_covers',
    tags: options?.tags || ['blog'],
    title: cleanTitle
  };

  let item: SavedMediaItem;
  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch('/api/media/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to upload media asset to server');
    }
    item = {
      ...data.item,
      title: cleanTitle,
      category: options?.category || data.item?.category || 'blog_covers',
      tags: options?.tags || data.item?.tags || ['blog'],
      altText: options?.altText || cleanTitle,
      uploader: options?.uploader || 'staff',
      fallbackDataUrl,
      postIds: options?.postId ? [options.postId] : undefined
    };
  } catch (err) {
    // Fallback if server endpoint is temporarily unreachable: store with dataUrl in Firestore & local cache
    const fallbackFileName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const sizeBytes = Math.round((dataUrl.length * 3) / 4);
    item = {
      id: fallbackFileName,
      fileName: fallbackFileName,
      title: cleanTitle,
      url: fallbackDataUrl || dataUrl,
      fullUrl: fallbackDataUrl || dataUrl,
      fallbackDataUrl: fallbackDataUrl || dataUrl,
      size: sizeBytes,
      sizeFormatted: `${Math.max(1, Math.round(sizeBytes / 1024))} KB`,
      mediaType: 'image',
      mimeType: options?.mimeType || 'image/webp',
      createdAt: new Date().toISOString(),
      category: options?.category || 'blog_covers',
      tags: options?.tags || ['blog'],
      altText: options?.altText || cleanTitle,
      uploader: options?.uploader || 'staff',
      postIds: options?.postId ? [options.postId] : undefined
    };
  }

  upsertLocalMediaCache(item);
  await syncMediaItemToFirestore(item);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('fantasy-forge-media-updated', { detail: item }));
  }

  return item;
}

/**
 * Save an external media URL into local server storage (/uploads/) and Firestore saved_media
 */
export async function saveExternalMediaUrl(
  rawUrl: string,
  options?: {
    title?: string;
    category?: string;
    tags?: string[];
    altText?: string;
    uploader?: string;
    postId?: string;
  }
): Promise<SavedMediaItem> {
  const url = normalizeMediaUrl(rawUrl);
  if (!url) {
    throw new Error('Empty media URL');
  }

  // If it's a data:image/ URL, delegate to uploadBase64MediaAsset
  if (url.startsWith('data:')) {
    return uploadBase64MediaAsset(url, `${options?.title || 'blog_image'}.webp`, options);
  }

  const authHeaders = await getAuthHeaders();
  const res = await fetch('/api/media/save-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      url,
      title: options?.title,
      category: options?.category || 'blog_covers',
      tags: options?.tags || ['web-saved', 'blog']
    })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to download and save external media asset');
  }

  const item: SavedMediaItem = {
    ...data.item,
    title: options?.title || data.item.title || data.item.fileName,
    category: options?.category || data.item.category || 'blog_covers',
    tags: options?.tags || data.item.tags || ['web-saved', 'blog'],
    altText: options?.altText || options?.title || data.item.title,
    sourceUrl: url,
    uploader: options?.uploader || 'staff',
    postIds: options?.postId ? [options.postId] : undefined,
    createdAt: data.item.createdAt || new Date().toISOString()
  };

  upsertLocalMediaCache(item);
  await syncMediaItemToFirestore(item);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('fantasy-forge-media-updated', { detail: item }));
  }

  return item;
}

/**
 * Ensure ANY image added by an Admin (whether /uploads/, data:image/, Google Drive, or external http/https URL)
 * is saved and registered in the Saved Media Library, returning the reliableSavedMediaItem and persistent URL.
 */
export async function ensureImageSavedToLibrary(
  rawUrlOrData: string,
  options?: {
    title?: string;
    category?: string;
    tags?: string[];
    altText?: string;
    uploader?: string;
    postId?: string;
  }
): Promise<{ url: string; item: SavedMediaItem | null }> {
  if (!rawUrlOrData || typeof rawUrlOrData !== 'string') {
    return { url: '', item: null };
  }

  const normalized = normalizeMediaUrl(rawUrlOrData);
  if (!normalized) {
    return { url: '', item: null };
  }

  // 1. Base64 data URI -> Upload to server /uploads/ + Firestore saved_media
  if (normalized.startsWith('data:')) {
    try {
      const item = await uploadBase64MediaAsset(
        normalized,
        `${(options?.title || 'blog_asset').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 35)}.webp`,
        {
          category: options?.category || 'blog_covers',
          tags: options?.tags || ['blog'],
          title: options?.title || 'Blog Image Asset',
          altText: options?.altText,
          uploader: options?.uploader,
          postId: options?.postId
        }
      );
      return { url: item.url, item };
    } catch (e) {
      console.warn('[mediaStorage] Base64 upload fallback:', e);
      return { url: normalized, item: null };
    }
  }

  // 2. Already a local /uploads/ path -> Ensure metadata is registered in Firestore saved_media
  if (normalized.startsWith('/uploads/')) {
    const fileName = normalized.replace(/^\/uploads\//, '').split('?')[0];
    const cleanTitle =
      options?.title ||
      fileName
        .replace(/^\d+_/, '')
        .replace(/\.[^/.]+$/, '')
        .replace(/_/g, ' ') ||
      fileName;

    const item: SavedMediaItem = {
      id: fileName,
      fileName,
      title: cleanTitle,
      url: `/uploads/${fileName}`,
      fullUrl: typeof window !== 'undefined' ? `${window.location.origin}/uploads/${fileName}` : `/uploads/${fileName}`,
      size: 0,
      sizeFormatted: 'Saved Asset',
      mediaType: 'image',
      createdAt: new Date().toISOString(),
      category: options?.category || 'blog_covers',
      tags: options?.tags || ['blog'],
      altText: options?.altText || cleanTitle,
      uploader: options?.uploader || 'staff',
      postIds: options?.postId ? [options.postId] : undefined
    };

    upsertLocalMediaCache(item);
    await syncMediaItemToFirestore(item);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fantasy-forge-media-updated', { detail: item }));
    }
    return { url: item.url, item };
  }

  // 3. External http:// or https:// URL -> Check if already saved, otherwise download to /uploads/ & register
  if (normalized.startsWith('http://') || normalized.startsWith('https://')) {
    // Check local cache first so we don't re-download the same external image repeatedly
    if (typeof window !== 'undefined') {
      try {
        const cachedRaw = localStorage.getItem(LOCAL_STORAGE_MEDIA_CACHE);
        if (cachedRaw) {
          const cachedList: SavedMediaItem[] = JSON.parse(cachedRaw);
          const match = cachedList.find(
            (m) => m.sourceUrl === normalized || m.url === normalized || m.fullUrl === normalized
          );
          if (match && match.url) {
            if (options?.postId && (!match.postIds || !match.postIds.includes(options.postId))) {
              match.postIds = Array.from(new Set([...(match.postIds || []), options.postId]));
              upsertLocalMediaCache(match);
              syncMediaItemToFirestore(match).catch(() => {});
            }
            return { url: match.url, item: match };
          }
        }
      } catch {}
    }

    try {
      const savedItem = await saveExternalMediaUrl(normalized, {
        title: options?.title || 'Blog Cover & Story Image',
        category: options?.category || 'blog_covers',
        tags: options?.tags || ['blog', 'web-saved'],
        altText: options?.altText,
        uploader: options?.uploader,
        postId: options?.postId
      });
      return { url: savedItem.url, item: savedItem };
    } catch (saveErr) {
      // If remote host blocks server-side download, still register the external URL in Firestore saved_media
      const hashId = `ext_${ btoa(unescape(encodeURIComponent(normalized))).replace(/[^a-zA-Z0-9]/g, '').slice(-28) }`;
      const fallbackItem: SavedMediaItem = {
        id: hashId,
        fileName: hashId,
        title: options?.title || 'External Blog Image',
        url: normalized,
        fullUrl: normalized,
        sourceUrl: normalized,
        size: 0,
        sizeFormatted: 'External Link',
        mediaType: 'image',
        createdAt: new Date().toISOString(),
        category: options?.category || 'blog_covers',
        tags: options?.tags || ['blog', 'external'],
        altText: options?.altText || options?.title || 'Blog Image',
        uploader: options?.uploader || 'staff',
        postIds: options?.postId ? [options.postId] : undefined
      };
      upsertLocalMediaCache(fallbackItem);
      await syncMediaItemToFirestore(fallbackItem);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('fantasy-forge-media-updated', { detail: fallbackItem }));
      }
      return { url: normalized, item: fallbackItem };
    }
  }

  return { url: normalized, item: null };
}

/**
 * Update metadata (title, category, altText, tags) for an existing SavedMediaItem
 */
export async function updateSavedMediaMetadata(
  fileNameOrId: string,
  updates: Partial<Pick<SavedMediaItem, 'title' | 'category' | 'altText' | 'tags'>>
): Promise<void> {
  if (!fileNameOrId) return;
  const docId = toSafeDocId(fileNameOrId);
  try {
    const docRef = doc(db, 'saved_media', docId);
    await setDoc(
      docRef,
      {
        ...updates,
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[mediaStorage] Failed to update metadata in Firestore:', err);
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_MEDIA_CACHE);
      if (raw) {
        const list: SavedMediaItem[] = JSON.parse(raw);
        const updatedList = list.map((item) =>
          item.fileName === fileNameOrId || item.id === fileNameOrId
            ? { ...item, ...updates }
            : item
        );
        localStorage.setItem(LOCAL_STORAGE_MEDIA_CACHE, JSON.stringify(updatedList));
      }
    } catch {}
    window.dispatchEvent(new CustomEvent('fantasy-forge-media-updated', { detail: { updated: fileNameOrId } }));
  }
}

/**
 * Inspect a BlogPost and ensure all of its images (coverImage, section images, battlemaps, inline <img> tags)
 * are saved into the Saved Media Library (/uploads/ + Firestore saved_media).
 * Returns the updated BlogPost with persistent image URLs.
 */
export async function syncBlogPostImagesToMediaLibrary(post: BlogPost): Promise<BlogPost> {
  if (!post || !post.id) return post;
  const cloned: BlogPost = JSON.parse(JSON.stringify(post));
  const postTitle = cloned.title || 'Chronicle';

  // 1. Cover Image
  const rawCover = cloned.coverImage || cloned.imageUrl || cloned.image || cloned.thumbnail;
  if (rawCover && typeof rawCover === 'string' && rawCover.trim()) {
    const { url: savedCoverUrl } = await ensureImageSavedToLibrary(rawCover, {
      title: `${postTitle} - Cover`,
      category: 'blog_covers',
      tags: ['blog-cover', cloned.category?.toLowerCase() || 'chronicle'],
      altText: `${postTitle} Cover Image`,
      postId: cloned.id
    });
    if (savedCoverUrl) {
      cloned.coverImage = savedCoverUrl;
      cloned.imageUrl = savedCoverUrl;
      cloned.image = savedCoverUrl;
      cloned.thumbnail = savedCoverUrl;
    }
  }

  // 2. Download Asset (e.g. Battlemap image)
  if (cloned.downloadAsset?.url && typeof cloned.downloadAsset.url === 'string') {
    const { url: savedMapUrl } = await ensureImageSavedToLibrary(cloned.downloadAsset.url, {
      title: cloned.downloadAsset.title || `${postTitle} - Battlemap`,
      category: 'battlemaps',
      tags: ['battlemap', 'download-asset'],
      postId: cloned.id
    });
    if (savedMapUrl) {
      cloned.downloadAsset.url = savedMapUrl;
      if (cloned.downloadAsset.downloadUrl) {
        cloned.downloadAsset.downloadUrl = savedMapUrl;
      }
    }
  }

  // 3. Sections (Hero images, section images, download widgets, and inline HTML <img> tags)
  if (Array.isArray(cloned.sections)) {
    for (let i = 0; i < cloned.sections.length; i++) {
      const sec = cloned.sections[i];
      if (!sec || typeof sec !== 'object') continue;

      if (sec.imageUrl && typeof sec.imageUrl === 'string' && sec.imageUrl.trim()) {
        // If it's the hero section and matches the cover, reuse cloned.coverImage
        if ((sec.type === 'hero' || i === 0) && cloned.coverImage) {
          sec.imageUrl = cloned.coverImage;
        } else {
          const { url: savedSecUrl } = await ensureImageSavedToLibrary(sec.imageUrl, {
            title: sec.title ? `${postTitle} - ${sec.title}` : `${postTitle} Section ${i + 1}`,
            category: sec.type === 'download' ? 'battlemaps' : 'blog_covers',
            tags: ['blog-section', cloned.category?.toLowerCase() || 'chronicle'],
            postId: cloned.id
          });
          if (savedSecUrl) {
            sec.imageUrl = savedSecUrl;
          }
        }
      }

      // Extract any inline <img src="..."> inside rich text HTML content
      if (sec.content && typeof sec.content === 'string' && sec.content.includes('<img')) {
        const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
        let match: RegExpExecArray | null;
        const replacements: Array<{ original: string; replacement: string }> = [];
        while ((match = imgRegex.exec(sec.content)) !== null) {
          const srcUrl = match[1];
          if (srcUrl && (srcUrl.startsWith('data:image/') || srcUrl.startsWith('http') || srcUrl.startsWith('/uploads/'))) {
            const { url: savedInlineUrl } = await ensureImageSavedToLibrary(srcUrl, {
              title: `${postTitle} - Inline Illustration`,
              category: 'blog_covers',
              tags: ['blog-inline'],
              postId: cloned.id
            });
            if (savedInlineUrl && savedInlineUrl !== srcUrl) {
              replacements.push({ original: srcUrl, replacement: savedInlineUrl });
            }
          }
        }
        for (const rep of replacements) {
          sec.content = sec.content.split(rep.original).join(rep.replacement);
        }
      }
    }
  }

  return cloned;
}

/**
 * Scan all blog posts and register/save any missing blog images into the Saved Media Library
 */
export async function syncAllBlogPostsImagesToMediaLibrary(
  posts: BlogPost[]
): Promise<{ syncedCount: number; updatedPosts: BlogPost[] }> {
  if (!Array.isArray(posts) || posts.length === 0) {
    return { syncedCount: 0, updatedPosts: [] };
  }

  let syncedCount = 0;
  const updatedPosts: BlogPost[] = [];

  for (const post of posts) {
    if (!post || !post.id) continue;
    try {
      const syncedPost = await syncBlogPostImagesToMediaLibrary(post);
      updatedPosts.push(syncedPost);
      syncedCount++;
    } catch (e) {
      console.warn(`[mediaStorage] Failed to sync images for post ${post.id}:`, e);
      updatedPosts.push(post);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('fantasy-forge-media-updated', { detail: { syncedCount } }));
  }

  return { syncedCount, updatedPosts };
}

/**
 * Delete a media asset from server and Firestore
 */
export async function deleteSavedMedia(fileName: string): Promise<boolean> {
  if (!fileName) return false;

  try {
    const authHeaders = await getAuthHeaders();
    const res = await fetch(`/api/media/${encodeURIComponent(fileName)}`, {
      method: 'DELETE',
      headers: authHeaders
    });
    if (!res.ok) {
      console.warn(`[mediaStorage] Server delete returned status ${res.status}`);
    }
  } catch (e) {
    console.warn('[mediaStorage] Server delete call note:', e);
  }

  // Remove from Firestore
  try {
    const docId = toSafeDocId(fileName);
    await deleteDoc(doc(db, 'saved_media', docId));
    if (docId !== fileName) {
      await deleteDoc(doc(db, 'saved_media', fileName)).catch(() => {});
    }
  } catch (fsErr) {
    console.warn('[mediaStorage] Firestore delete doc note:', fsErr);
  }

  // Remove from localStorage cache
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_MEDIA_CACHE);
      if (raw) {
        const list: SavedMediaItem[] = JSON.parse(raw);
        const filtered = list.filter((it) => it.fileName !== fileName && it.id !== fileName);
        localStorage.setItem(LOCAL_STORAGE_MEDIA_CACHE, JSON.stringify(filtered));
      }
    } catch {}
    window.dispatchEvent(new CustomEvent('fantasy-forge-media-updated', { detail: { deleted: fileName } }));
  }

  return true;
}

/**
 * Helper to read a File as a base64 data URL
 */
function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}
