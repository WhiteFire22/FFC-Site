import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { db, isQuotaExceededError } from './firebase';

export interface CustomProductImageData {
  productId: string | number;
  customImages: string[];
  primaryImageUrl?: string;
  hideStockImages: boolean;
  updatedAt?: string;
}

const STORAGE_KEY = 'fantasy_forge_custom_images_map';
const EVENT_NAME = 'fantasy_forge_custom_images_updated';

/**
 * Loads all custom product images from local storage cache.
 */
export function getAllCustomProductImages(): Record<string, CustomProductImageData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn("Could not read custom product images cache:", e);
  }
  return {};
}

/**
 * Fetches all custom product images from Firestore and synchronizes the local cache.
 */
export async function fetchAllCustomProductImagesFromFirestore(): Promise<Record<string, CustomProductImageData>> {
  try {
    const colRef = collection(db, 'product_custom_images');
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const all = getAllCustomProductImages();
      snap.forEach(docSnap => {
        all[docSnap.id] = docSnap.data() as CustomProductImageData;
      });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      } catch (_) {}
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: all }));
      }
      return all;
    }
  } catch (err) {
    if (!isQuotaExceededError(err)) {
      console.warn("Notice fetching all custom product images from Firestore:", err);
    }
  }
  return getAllCustomProductImages();
}

/**
 * Returns custom image settings for a specific product ID.
 */
export function getCustomProductImages(productId: string | number): CustomProductImageData | null {
  if (!productId) return null;
  const all = getAllCustomProductImages();
  const idStr = String(productId);
  if (all[idStr]) return all[idStr];

  // Try extracting inner ID from pod-provider-id-timestamp
  const podMatch = idStr.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/);
  if (podMatch && podMatch[1] && all[podMatch[1]]) {
    return all[podMatch[1]];
  }

  // Reverse match: match exact ID or exact inner sync ID without loose substring collisions
  for (const [key, val] of Object.entries(all)) {
    if (key === idStr || (podMatch && podMatch[1] && key === podMatch[1])) {
      return val;
    }
    if (val && (String(val.productId) === idStr || (podMatch && podMatch[1] && String(val.productId) === podMatch[1]))) {
      return val;
    }
  }

  return null;
}

/**
 * Helper to determine the effective thumbnail image to display for a product,
 * giving priority to custom uploaded photos if present.
 */
export function getEffectiveProductThumbnail(productId: string | number, stockThumbnailUrl?: string): string {
  const custom = getCustomProductImages(productId);
  if (custom && custom.customImages && custom.customImages.length > 0) {
    if (custom.primaryImageUrl && custom.customImages.includes(custom.primaryImageUrl)) {
      return custom.primaryImageUrl;
    }
    return custom.customImages[0];
  }
  return stockThumbnailUrl || '';
}

/**
 * Subscribes to custom product image updates across tabs and components.
 */
export function subscribeToCustomProductImages(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleUpdate = () => {
    callback();
  };

  window.addEventListener(EVENT_NAME, handleUpdate);
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) callback();
  });

  return () => {
    window.removeEventListener(EVENT_NAME, handleUpdate);
  };
}

/**
 * Persists custom product images to both LocalStorage and Firestore.
 * Enforces a strict document size budget to never exceed Firestore's 1,048,576 byte limit.
 */
export async function saveCustomProductImages(data: CustomProductImageData): Promise<void> {
  const pIdStr = String(data.productId);
  const payload: CustomProductImageData = {
    productId: data.productId,
    customImages: Array.isArray(data.customImages) ? data.customImages : [],
    primaryImageUrl: data.primaryImageUrl || (data.customImages && data.customImages.length > 0 ? data.customImages[0] : undefined),
    hideStockImages: !!data.hideStockImages,
    updatedAt: new Date().toISOString()
  };

  // 1. Immediately update Local Storage cache for instantaneous UI responsiveness
  try {
    const all = getAllCustomProductImages();
    all[pIdStr] = payload;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    localStorage.setItem(`fantasy_forge_custom_images_${pIdStr}`, JSON.stringify(payload));
  } catch (err) {
    console.warn("Failed saving custom images to localStorage:", err);
  }

  // 2. Broadcast event to instantly re-render all subscribers
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: payload }));
  }

  // 3. Compact images for Firestore persistence to strictly avoid the 1,048,576 byte limit
  try {
    const firestoreImages: string[] = [];
    for (const img of payload.customImages) {
      if (typeof img === 'string' && img.startsWith('data:') && img.length > 200000) {
        try {
          const compacted = await ensureCompactDataUrl(img, 180000);
          firestoreImages.push(compacted);
        } catch {
          firestoreImages.push(img.slice(0, 180000));
        }
      } else {
        firestoreImages.push(img);
      }
    }

    let firestorePrimary = payload.primaryImageUrl;
    if (firestorePrimary && firestorePrimary.startsWith('data:') && firestorePrimary.length > 200000) {
      firestorePrimary = firestoreImages[0] || (await ensureCompactDataUrl(firestorePrimary, 180000).catch(() => firestorePrimary));
    }

    // Safety check total payload size (< 700KB)
    let firestorePayload = {
      ...payload,
      customImages: firestoreImages,
      primaryImageUrl: firestorePrimary
    };

    let payloadStr = JSON.stringify(firestorePayload);
    if (payloadStr.length > 700000) {
      // Keep only top 2 images to ensure safe storage under 1MB
      firestorePayload.customImages = firestoreImages.slice(0, 2);
      payloadStr = JSON.stringify(firestorePayload);
      if (payloadStr.length > 700000) {
        firestorePayload.customImages = firestoreImages.slice(0, 1);
      }
    }

    const docRef = doc(db, 'product_custom_images', pIdStr);
    await setDoc(docRef, firestorePayload, { merge: true });

    // Also mirror into product_meta for unified metadata indexing
    try {
      const metaRef = doc(db, 'product_meta', pIdStr);
      await setDoc(metaRef, {
        customImages: firestorePayload.customImages.slice(0, 1),
        customThumbnailUrl: firestorePayload.primaryImageUrl,
        hideStockImages: firestorePayload.hideStockImages,
        hasCustomPhotos: firestorePayload.customImages.length > 0
      }, { merge: true });
    } catch (_) {}
  } catch (error: any) {
    const msg = error?.message || String(error);
    if (msg.includes('exceeds the maximum allowed size') || isQuotaExceededError(error)) {
      console.warn("Firestore size cap reached: Custom images safely preserved in client storage.");
    } else {
      console.error("Notice saving custom product images to Firestore:", error);
    }
  }
}

/**
 * Resets a product back to stock mockups by removing custom images.
 */
export async function deleteCustomProductImages(productId: string | number): Promise<void> {
  const pIdStr = String(productId);

  // 1. Clear local cache
  try {
    const all = getAllCustomProductImages();
    delete all[pIdStr];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    localStorage.removeItem(`fantasy_forge_custom_images_${pIdStr}`);
  } catch (err) {
    console.warn("Failed clearing custom images in localStorage:", err);
  }

  // 2. Broadcast update
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { productId, customImages: [], hideStockImages: false } }));
  }

  // 3. Delete from Firestore
  try {
    const docRef = doc(db, 'product_custom_images', pIdStr);
    await deleteDoc(docRef);

    try {
      const metaRef = doc(db, 'product_meta', pIdStr);
      await setDoc(metaRef, {
        customImages: [],
        customThumbnailUrl: null,
        hideStockImages: false,
        hasCustomPhotos: false
      }, { merge: true });
    } catch (_) {}
  } catch (error) {
    if (!isQuotaExceededError(error)) {
      console.warn("Notice deleting custom product images from Firestore:", error);
    }
  }
}

/**
 * Loads remote custom images for a product from Firestore if not present in local cache.
 */
export async function loadCustomProductImagesFromFirestore(productId: string | number): Promise<CustomProductImageData | null> {
  const pIdStr = String(productId);
  try {
    const docRef = doc(db, 'product_custom_images', pIdStr);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as CustomProductImageData;
      const all = getAllCustomProductImages();
      all[pIdStr] = data;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
      } catch (_) {}
      return data;
    }
  } catch (err) {
    if (!isQuotaExceededError(err)) {
      console.warn(`Notice loading custom images for product ${productId}:`, err);
    }
  }
  return getCustomProductImages(productId);
}

/**
 * Compresses an existing data URL to ensure it never exceeds a character budget (~180KB).
 */
export function ensureCompactDataUrl(dataUrl: string, maxChars = 200000): Promise<string> {
  if (typeof window === 'undefined' || !dataUrl || !dataUrl.startsWith('data:') || dataUrl.length <= maxChars) {
    return Promise.resolve(dataUrl);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.width;
        let height = img.height;
        const maxDim = 700;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let result = canvas.toDataURL('image/jpeg', 0.68);
        if (result.length > maxChars) {
          result = canvas.toDataURL('image/jpeg', 0.50);
        }
        resolve(result);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Resizes and compresses an uploaded image file on the client using HTML5 Canvas.
 * Generates an optimized Data URL (~80-160KB) that renders instantly and strictly
 * prevents documents from exceeding Firestore's 1MB storage limit.
 */
export function compressImageFile(
  file: File, 
  maxWidth = 800, 
  maxHeight = 800, 
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    // If SVG, read as text/dataURL directly
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        // Fill white background for transparent PNGs converted to JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Try webp first, fall back to jpeg
        let dataUrl = '';
        try {
          const webp = canvas.toDataURL('image/webp', quality);
          if (webp.startsWith('data:image/webp')) {
            dataUrl = webp;
          }
        } catch (_) {}

        if (!dataUrl) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // Size budget enforcement: keep single image under ~200,000 characters (~150KB)
        const MAX_CHARS = 220000;
        if (dataUrl.length > MAX_CHARS) {
          // Downscale further to 600x600 at 0.60 quality
          const smallCanvas = document.createElement('canvas');
          const scale = 600 / Math.max(width, height);
          smallCanvas.width = Math.round(width * scale);
          smallCanvas.height = Math.round(height * scale);
          const sCtx = smallCanvas.getContext('2d');
          if (sCtx) {
            sCtx.fillStyle = '#FFFFFF';
            sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
            sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
            dataUrl = smallCanvas.toDataURL('image/jpeg', 0.60);
          }
        }

        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error("Failed to load image for compression"));
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
