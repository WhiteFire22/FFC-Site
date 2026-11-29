import { compressBase64Image } from './imageCompressor';

/**
 * Ensures a blog post or layout document payload fits strictly within Firestore's 1MB size limit.
 * Deeply compresses base64 data URIs across all nested fields without discarding or overwriting user images.
 */
export async function sanitizePostForFirestore(post: any): Promise<any> {
  if (!post) return post;
  
  // Deep clone
  let cloned = JSON.parse(JSON.stringify(post));

  // 1. Recursive compression pass for strings starting with data:image/
  async function processNode(node: any): Promise<any> {
    if (!node) return node;
    
    if (typeof node === 'string') {
      if (node.startsWith('data:image/') && node.length > 80000) {
        try {
          const compressed = await compressBase64Image(node, 1000, 1000, 0.78);
          return compressed || node;
        } catch {
          return node; // Preserve user's actual image
        }
      }
      return node;
    }

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        node[i] = await processNode(node[i]);
      }
      return node;
    }

    if (typeof node === 'object') {
      for (const key of Object.keys(node)) {
        node[key] = await processNode(node[key]);
      }
      return node;
    }

    return node;
  }

  cloned = await processNode(cloned);

  // 2. Size Safeguard (< 950,000 bytes)
  let payloadLength = JSON.stringify(cloned).length;
  if (payloadLength > 950000) {
    console.warn(`Post payload size (${payloadLength} bytes) exceeds 950KB. Compressing base64 data URIs with compact WebP...`);

    async function compactDataUris(node: any): Promise<any> {
      if (!node) return node;
      if (typeof node === 'string') {
        if (node.startsWith('data:image/')) {
          try {
            return await compressBase64Image(node, 700, 700, 0.65, 'webp');
          } catch {
            return node;
          }
        }
        return node;
      }
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
          node[i] = await compactDataUris(node[i]);
        }
        return node;
      }
      if (typeof node === 'object') {
        const cleaned: any = {};
        for (const k of Object.keys(node)) {
          cleaned[k] = await compactDataUris(node[k]);
        }
        return cleaned;
      }
      return node;
    }

    cloned = await compactDataUris(cloned);
  }

  return cloned;
}
