/**
 * Enterprise Image Compression & Optimization Suite.
 * Fits images within bounds, converts to modern high-efficiency formats (WebP/JPEG),
 * preserves transparency for alpha channels and vector fidelity for SVGs.
 */

export interface ImageOptimizationOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.1 to 1.0 (default: 0.82)
  format?: 'auto' | 'webp' | 'jpeg' | 'png';
  preserveTransparency?: boolean;
  backgroundColor?: string;
}

export interface ImageAuditMetrics {
  width: number;
  height: number;
  sizeBytes: number;
  sizeFormatted: string;
  format: 'webp' | 'jpeg' | 'png' | 'svg' | 'gif' | 'avif' | 'unknown';
  hasAlpha: boolean;
  aspectRatio: number;
  aspectRatioLabel: string;
  isOptimal: boolean;
  optimizationScore: number; // 0 - 100
  potentialSavingsPercent: number;
  issues: string[];
  recommendations: string[];
}

export interface ImageOptimizationResult {
  dataUrl: string;
  originalSize: number;
  optimizedSize: number;
  savingsBytes: number;
  savingsPercent: number;
  width: number;
  height: number;
  format: 'webp' | 'jpeg' | 'png' | 'svg';
  durationMs: number;
}

export interface ImageOptimizationPolicy {
  autoOptimizeOnUpload: boolean;
  defaultFormat: 'webp' | 'jpeg' | 'png';
  defaultQuality: number; // 0.82
  maxUploadDimension: number; // 1600
  stripMetadata: boolean;
  enforceLazyLoading: boolean;
  autoWebPConversion: boolean;
  retinaDoubleResolution: boolean;
}

export const DEFAULT_IMAGE_POLICY: ImageOptimizationPolicy = {
  autoOptimizeOnUpload: true,
  defaultFormat: 'webp',
  defaultQuality: 0.82,
  maxUploadDimension: 1600,
  stripMetadata: true,
  enforceLazyLoading: true,
  autoWebPConversion: true,
  retinaDoubleResolution: true
};

const POLICY_STORAGE_KEY = 'fantasy_forge_image_policy';

export function getImagePolicy(): ImageOptimizationPolicy {
  try {
    const raw = localStorage.getItem(POLICY_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_IMAGE_POLICY, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.warn('Failed to load image optimization policy from storage:', e);
  }
  return DEFAULT_IMAGE_POLICY;
}

export function saveImagePolicy(policy: Partial<ImageOptimizationPolicy>): ImageOptimizationPolicy {
  try {
    const updated = { ...getImagePolicy(), ...policy };
    localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.warn('Failed to save image optimization policy:', e);
    return DEFAULT_IMAGE_POLICY;
  }
}

/**
 * Checks if the browser runtime canvas supports encoding into image/webp.
 */
export function isWebPSupported(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}

/**
 * Helper to format byte counts into human-readable strings (KB / MB).
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Estimates byte size from a base64 or Data URL string without converting to a Blob.
 */
export function estimateBase64Bytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  if (!dataUrl.startsWith('data:')) {
    // Treat as approximate raw length
    return dataUrl.length;
  }
  const base64Index = dataUrl.indexOf(';base64,');
  if (base64Index === -1) return dataUrl.length;
  const base64String = dataUrl.substring(base64Index + 8);
  // Base64 padding calculation
  const padding = (base64String.endsWith('==') ? 2 : base64String.endsWith('=') ? 1 : 0);
  return Math.round((base64String.length * 3) / 4) - padding;
}

/**
 * Detects whether a canvas contains any pixels with alpha transparency (< 250).
 */
function canvasHasAlpha(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    // Sample strategically up to 10,000 pixels across image for fast detection
    const step = Math.max(1, Math.floor((width * height) / 10000));
    const imgData = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < imgData.length; i += 4 * step) {
      if (imgData[i] < 250) {
        return true;
      }
    }
  } catch {
    // Canvas might be tainted or security-restricted
    return false;
  }
  return false;
}

/**
 * Compresses an image file client-side using canvas resizing.
 * Upgraded to prioritize modern WebP format while preserving PNG transparency and SVG vector fidelity.
 */
export function compressImage(
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.85,
  preferredFormat?: 'webp' | 'jpeg' | 'png'
): Promise<string> {
  // SVG files should NEVER be rasterized to canvas — preserve pure vector quality and full transparency
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  if (isSvg) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  }

  const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
  const isWebp = file.type === 'image/webp' || file.name.toLowerCase().endsWith('.webp');
  const isJpeg = file.type === 'image/jpeg' || file.type === 'image/jpg' || /\.(jpe?g)$/i.test(file.name);

  // Normalize parameters in case caller passed (file, maxWidth, quality) or decimal height
  if (maxHeight <= 1 && maxHeight > 0) {
    quality = maxHeight;
    maxHeight = maxWidth;
  }
  if (maxWidth <= 1 && maxWidth > 0) {
    quality = maxWidth;
    maxWidth = 1600;
    maxHeight = 1600;
  }
  if (quality <= 0 || quality > 1) {
    quality = 0.85;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Scale proportionally
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        const supportsWebP = isWebPSupported();
        const policy = getImagePolicy();
        const targetFmt = preferredFormat || (
          isWebp && supportsWebP ? 'webp' :
          isPng ? 'png' :
          isJpeg ? 'jpeg' :
          (policy.autoWebPConversion && supportsWebP ? 'webp' : 'jpeg')
        );

        if (targetFmt === 'webp' && supportsWebP) {
          // WebP supports full alpha transparency while providing 80%+ smaller payload than PNG
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const webpDataUrl = canvas.toDataURL('image/webp', quality);
          if (webpDataUrl.startsWith('data:image/webp')) {
            resolve(webpDataUrl);
            return;
          }
        }

        if (isPng || targetFmt === 'png') {
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const hasAlpha = canvasHasAlpha(ctx, width, height);
          
          if (!hasAlpha && supportsWebP) {
            // No transparency detected: convert to WebP for massive compression
            const webpUrl = canvas.toDataURL('image/webp', quality);
            if (webpUrl.startsWith('data:image/webp')) {
              resolve(webpUrl);
              return;
            }
          }

          if (hasAlpha && supportsWebP) {
            // WebP with alpha
            const webpUrl = canvas.toDataURL('image/webp', quality);
            if (webpUrl.startsWith('data:image/webp')) {
              resolve(webpUrl);
              return;
            }
          }

          // Fallback to lossless PNG
          const pngDataUrl = canvas.toDataURL('image/png');
          resolve(pngDataUrl);
        } else {
          // JPEG format: fill white background for any potential transparent regions
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedBase64);
        }
      };
      img.onerror = () => {
        resolve(e.target?.result as string);
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Dedicated logo compressor that preserves full transparency for PNGs/WebP and pure vectors for SVGs.
 */
export async function compressLogoImage(file: File): Promise<string> {
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  if (isSvg) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  }

  // Generous bounds (1400x1400) for logos with high quality
  return compressImage(file, 1400, 1400, 0.95);
}

/**
 * Dedicated favicon compressor that preserves full transparency for PNGs/SVGs
 * and scales square icons to optimal 256x256 bounds for browser tabs.
 */
export async function compressFaviconImage(file: File): Promise<string> {
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  if (isSvg) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  }

  // Square 256x256 is optimal for browser tab icons and apple-touch-icons
  return compressImage(file, 256, 256, 0.95);
}

/**
 * Compresses an existing base64 data URL image to fit within maxWidth/maxHeight and quality.
 * Automatically prefers WebP if available.
 */
export function compressBase64Image(
  base64Str: string,
  maxWidth = 1000,
  maxHeight = 1000,
  quality = 0.75,
  targetFormat?: 'webp' | 'jpeg' | 'png'
): Promise<string> {
  if (!base64Str || !base64Str.startsWith('data:image/')) {
    return Promise.resolve(base64Str);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(base64Str);
          return;
        }

        const supportsWebP = isWebPSupported();
        const isPng = base64Str.startsWith('data:image/png');
        const fmt = targetFormat || (supportsWebP ? 'webp' : isPng ? 'png' : 'jpeg');

        if (fmt === 'webp' && supportsWebP) {
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const webpData = canvas.toDataURL('image/webp', quality);
          if (webpData.startsWith('data:image/webp')) {
            resolve(webpData);
            return;
          }
        }

        if (fmt === 'png' || (isPng && !supportsWebP)) {
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/png'));
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        }
      } catch (err) {
        console.warn("Base64 compression failed:", err);
        resolve(base64Str);
      }
    };
    img.onerror = () => resolve(base64Str);
    img.src = base64Str;
  });
}

/**
 * Audits any image source (Data URL, remote URL, or File object).
 * Evaluates dimensions, format, byte size, Core Web Vitals health, and optimization recommendations.
 */
export async function auditImage(srcOrFile: string | File): Promise<ImageAuditMetrics> {
  return new Promise((resolve) => {
    let format: ImageAuditMetrics['format'] = 'unknown';
    let rawSizeBytes = 0;

    if (typeof srcOrFile === 'string') {
      const src = srcOrFile;
      if (src.startsWith('data:image/webp')) format = 'webp';
      else if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) format = 'jpeg';
      else if (src.startsWith('data:image/png')) format = 'png';
      else if (src.startsWith('data:image/svg')) format = 'svg';
      else if (src.startsWith('data:image/gif')) format = 'gif';
      else if (src.startsWith('data:image/avif')) format = 'avif';
      else {
        // Try file extension from URL
        const clean = src.split('?')[0].toLowerCase();
        if (clean.endsWith('.webp')) format = 'webp';
        else if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) format = 'jpeg';
        else if (clean.endsWith('.png')) format = 'png';
        else if (clean.endsWith('.svg')) format = 'svg';
        else if (clean.endsWith('.gif')) format = 'gif';
        else if (clean.endsWith('.avif')) format = 'avif';
      }
      rawSizeBytes = estimateBase64Bytes(src);
    } else {
      const file = srcOrFile;
      rawSizeBytes = file.size;
      const type = file.type.toLowerCase();
      if (type.includes('webp')) format = 'webp';
      else if (type.includes('jpeg') || type.includes('jpg')) format = 'jpeg';
      else if (type.includes('png')) format = 'png';
      else if (type.includes('svg')) format = 'svg';
      else if (type.includes('gif')) format = 'gif';
      else if (type.includes('avif')) format = 'avif';
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    const finalize = (width: number, height: number, hasAlpha = false) => {
      const aspectRatio = height > 0 ? parseFloat((width / height).toFixed(2)) : 1;
      let aspectRatioLabel = `${width}:${height}`;
      if (Math.abs(aspectRatio - 1) < 0.05) aspectRatioLabel = '1:1 Square';
      else if (Math.abs(aspectRatio - 1.78) < 0.1) aspectRatioLabel = '16:9 Landscape';
      else if (Math.abs(aspectRatio - 1.33) < 0.1) aspectRatioLabel = '4:3 Standard';
      else if (Math.abs(aspectRatio - 0.75) < 0.1) aspectRatioLabel = '3:4 Portrait';
      else if (Math.abs(aspectRatio - 0.56) < 0.1) aspectRatioLabel = '9:16 Story';

      const issues: string[] = [];
      const recommendations: string[] = [];
      let score = 100;

      // Check format
      if (format === 'png' && !hasAlpha) {
        issues.push('PNG without transparency (opaque photo in heavy format)');
        recommendations.push('Convert to WebP to eliminate up to 85% of byte size');
        score -= 25;
      } else if (format === 'png' && hasAlpha) {
        recommendations.push('Consider modern WebP with alpha channel for lighter weight');
        score -= 10;
      } else if (format === 'jpeg') {
        recommendations.push('Convert to modern WebP for ~30% improved compression');
        score -= 10;
      }

      // Check dimensions
      if (width > 2400 || height > 2400) {
        issues.push(`Extreme resolution (${width}×${height}px) exceeds 2K display standards`);
        recommendations.push('Scale down to max 1600px or 1920px for high-DPI display');
        score -= 25;
      } else if (width > 1800 || height > 1800) {
        recommendations.push('Slightly oversized dimensions (>1800px) could be downscaled');
        score -= 10;
      }

      // Check byte size
      const sizeKB = rawSizeBytes / 1024;
      if (sizeKB > 1000) {
        issues.push(`Bloated weight (${formatBytes(rawSizeBytes)}) critically hurts mobile LCP`);
        recommendations.push('Compress aggressively to under 300 KB for fast mobile load');
        score -= 40;
      } else if (sizeKB > 400) {
        issues.push(`Heavy weight (${formatBytes(rawSizeBytes)}) slows down page loading`);
        recommendations.push('Compress to under 200 KB');
        score -= 20;
      } else if (sizeKB > 200) {
        recommendations.push('Good size, can achieve minor additional byte savings');
        score -= 5;
      }

      const finalScore = Math.max(10, Math.min(100, score));
      const isOptimal = finalScore >= 85 && (sizeKB <= 250 || format === 'svg');
      
      let potentialSavingsPercent = 0;
      if (format === 'png' && !hasAlpha) potentialSavingsPercent = 75;
      else if (sizeKB > 800) potentialSavingsPercent = 70;
      else if (sizeKB > 400) potentialSavingsPercent = 50;
      else if (format === 'jpeg') potentialSavingsPercent = 30;

      resolve({
        width,
        height,
        sizeBytes: rawSizeBytes,
        sizeFormatted: formatBytes(rawSizeBytes),
        format,
        hasAlpha,
        aspectRatio,
        aspectRatioLabel,
        isOptimal,
        optimizationScore: finalScore,
        potentialSavingsPercent,
        issues,
        recommendations
      });
    };

    img.onload = () => {
      let alpha = false;
      try {
        const testCanvas = document.createElement('canvas');
        testCanvas.width = Math.min(img.width, 200);
        testCanvas.height = Math.min(img.height, 200);
        const ctx = testCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, testCanvas.width, testCanvas.height);
          alpha = canvasHasAlpha(ctx, testCanvas.width, testCanvas.height);
        }
      } catch {
        // Tainted canvas on remote images
      }
      finalize(img.naturalWidth || img.width, img.naturalHeight || img.height, alpha);
    };

    img.onerror = () => {
      // Fallback if image cannot be loaded into DOM
      finalize(800, 800, false);
    };

    if (typeof srcOrFile === 'string') {
      img.src = srcOrFile;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      reader.onerror = () => finalize(800, 800, false);
      reader.readAsDataURL(srcOrFile);
    }
  });
}

/**
 * Optimizes an image (file, base64 or URL) with detailed before/after performance metrics.
 */
export async function optimizeImage(
  input: File | string,
  options: ImageOptimizationOptions = {}
): Promise<ImageOptimizationResult> {
  const startTime = performance.now();
  const maxWidth = options.maxWidth || 1600;
  const maxHeight = options.maxHeight || 1600;
  const quality = options.quality ?? 0.82;
  const format = options.format || 'webp';

  let originalBytes = 0;
  let sourceUrl = '';

  if (typeof input === 'string') {
    sourceUrl = input;
    originalBytes = estimateBase64Bytes(input);
  } else {
    originalBytes = input.size;
    sourceUrl = await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = (e) => resolve(e.target?.result as string);
      r.readAsDataURL(input);
    });
  }

  // Handle SVGs: if SVG, keep vector
  if (sourceUrl.startsWith('data:image/svg') || (typeof input !== 'string' && input.type === 'image/svg+xml')) {
    return {
      dataUrl: sourceUrl,
      originalSize: originalBytes,
      optimizedSize: originalBytes,
      savingsBytes: 0,
      savingsPercent: 0,
      width: 512,
      height: 512,
      format: 'svg',
      durationMs: Math.round(performance.now() - startTime)
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;

      // Maintain aspect ratio scaling
      if (w > h) {
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
      } else {
        if (h > maxHeight) {
          w = Math.round((w * maxHeight) / h);
          h = maxHeight;
        }
      }

      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (!ctx) {
        resolve({
          dataUrl: sourceUrl,
          originalSize: originalBytes,
          optimizedSize: originalBytes,
          savingsBytes: 0,
          savingsPercent: 0,
          width: w,
          height: h,
          format: 'webp',
          durationMs: Math.round(performance.now() - startTime)
        });
        return;
      }

      const supportsWebP = isWebPSupported();
      let outputFormat: 'webp' | 'jpeg' | 'png' = 'webp';
      let dataUrl = '';

      if (format === 'webp' && supportsWebP) {
        outputFormat = 'webp';
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        dataUrl = canvas.toDataURL('image/webp', quality);
      } else if (format === 'png') {
        outputFormat = 'png';
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        dataUrl = canvas.toDataURL('image/png');
      } else if (format === 'jpeg') {
        outputFormat = 'jpeg';
        ctx.fillStyle = options.backgroundColor || '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      } else {
        // Auto mode
        if (supportsWebP) {
          outputFormat = 'webp';
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          dataUrl = canvas.toDataURL('image/webp', quality);
        } else {
          outputFormat = 'jpeg';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
      }

      const optimizedBytes = estimateBase64Bytes(dataUrl);
      const savings = Math.max(0, originalBytes - optimizedBytes);
      const pct = originalBytes > 0 ? Math.round((savings / originalBytes) * 100) : 0;

      resolve({
        dataUrl,
        originalSize: originalBytes,
        optimizedSize: optimizedBytes,
        savingsBytes: savings,
        savingsPercent: pct,
        width: w,
        height: h,
        format: outputFormat,
        durationMs: Math.round(performance.now() - startTime)
      });
    };

    img.onerror = () => {
      resolve({
        dataUrl: sourceUrl,
        originalSize: originalBytes,
        optimizedSize: originalBytes,
        savingsBytes: 0,
        savingsPercent: 0,
        width: 800,
        height: 800,
        format: 'webp',
        durationMs: Math.round(performance.now() - startTime)
      });
    };

    img.src = sourceUrl;
  });
}


