import { useEffect } from 'react';

/**
 * Custom hook to dynamically synchronize the browser tab favicon and touch icons.
 * Reverts to the standalone D20 gaming die (`/favicon.svg`) when no custom favicon is defined.
 * Note: Browser tab favicons are strictly independent of the store/brand logo.
 */
export function updateDocumentFavicon(faviconUrl?: string | null) {
  const targetUrl = (faviconUrl && faviconUrl.trim()) ? faviconUrl.trim() : '/favicon.svg';

  // 1. Update or create primary favicon link
  let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    link.id = 'app-favicon';
    document.head.appendChild(link);
  }

  // Determine type
  if (targetUrl.includes('.svg') || targetUrl.startsWith('data:image/svg+xml')) {
    link.type = 'image/svg+xml';
  } else if (targetUrl.includes('.png') || targetUrl.startsWith('data:image/png')) {
    link.type = 'image/png';
  } else if (targetUrl.includes('.ico') || targetUrl.startsWith('data:image/x-icon')) {
    link.type = 'image/x-icon';
  } else if (targetUrl.includes('.jpeg') || targetUrl.includes('.jpg') || targetUrl.startsWith('data:image/jpeg')) {
    link.type = 'image/jpeg';
  } else if (targetUrl.includes('.webp') || targetUrl.startsWith('data:image/webp')) {
    link.type = 'image/webp';
  }

  link.href = targetUrl;

  // 2. Update alternate and shortcut icon links if present
  const shortcutLink = document.querySelector<HTMLLinkElement>("link[rel='shortcut icon']");
  if (shortcutLink) {
    shortcutLink.href = targetUrl.endsWith('.svg') ? '/favicon.ico' : targetUrl;
  }

  const altLink = document.querySelector<HTMLLinkElement>("link[rel='alternate icon']");
  if (altLink) {
    altLink.href = targetUrl.endsWith('.svg') ? '/favicon-32x32.png' : targetUrl;
  }

  // 3. Update or create Apple touch icon
  let appleLink = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']");
  if (!appleLink) {
    appleLink = document.createElement('link');
    appleLink.rel = 'apple-touch-icon';
    appleLink.id = 'app-apple-touch-icon';
    document.head.appendChild(appleLink);
  }
  appleLink.href = targetUrl.endsWith('.svg') ? '/apple-touch-icon.png' : targetUrl;
}

export function useFavicon(faviconUrl?: string | null) {
  useEffect(() => {
    updateDocumentFavicon(faviconUrl);
  }, [faviconUrl]);
}
