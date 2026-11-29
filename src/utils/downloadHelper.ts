/**
 * Utility to reliably trigger downloads of images, battlemaps, and digital assets
 * in the browser without CORS restrictions or navigating away from the page.
 */
export async function downloadAssetFile(url: string, preferredFilename?: string): Promise<boolean> {
  if (!url || typeof url !== 'string') return false;

  const cleanUrl = url.trim();
  const filename = (preferredFilename && preferredFilename.trim()) || 'fantasy-forge-download-asset.png';

  // 1. If it's a data: URI, trigger direct browser download
  if (cleanUrl.startsWith('data:')) {
    try {
      const a = document.createElement('a');
      a.href = cleanUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    } catch (e) {
      console.warn("Direct data URI download failed:", e);
    }
  }

  // 2. Try fetching as Blob (fastest and cleanest for local / CORS-enabled assets)
  try {
    const res = await fetch(cleanUrl, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 2000);
      return true;
    }
  } catch (blobErr) {
    // Cross-origin restriction; proceed to server proxy download fallback
  }

  // 3. Server-side proxy download (attaches Content-Disposition: attachment)
  try {
    const proxyUrl = `/api/download-asset?url=${encodeURIComponent(cleanUrl)}&filename=${encodeURIComponent(filename)}`;
    const a = document.createElement('a');
    a.href = proxyUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch (proxyErr) {
    console.error("Server proxy download trigger failed:", proxyErr);
  }

  // 4. Last resort fallback: open asset directly
  try {
    const a = document.createElement('a');
    a.href = cleanUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch (fallbackErr) {
    console.error("Direct fallback link failed:", fallbackErr);
    return false;
  }
}
