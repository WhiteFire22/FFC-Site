export interface PrerenderOptions {
  urlPath: string;
  originalHtml: string;
  products: any[];
  posts?: any[];
  pages?: any[];
  baseUrl?: string;
  isNotFound?: boolean;
  isAuthSubdomain?: boolean;
}

export function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderPagePrerenderHtml(options: PrerenderOptions): string {
  return options.originalHtml;
}
