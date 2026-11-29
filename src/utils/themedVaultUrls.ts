export interface ThemedItemUrlLike {
  id?: string | number;
  name?: string;
  themeId?: string;
  printfulSyncProductId?: string | number;
}

export interface ThemedThemeUrlLike {
  id: string;
  name?: string;
  standaloneProducts?: ThemedItemUrlLike[];
}

export interface ParsedThemedVaultPath {
  isThemedVault: boolean;
  themeSlug: string | null;
  itemSlug: string | null;
}

/**
 * Normalizes any text segment into a clean lowercase URL slug.
 */
export function slugifyVaultSegment(value?: string | number | null): string {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Derives a short, deterministic unique key for a Themed Vault item so even
 * similarly named items (e.g. two variants/editions with identical titles)
 * always receive distinct, collision-free URLs.
 */
export function getThemedItemShortKey(item: ThemedItemUrlLike): string {
  if (!item) return '';
  if (item.printfulSyncProductId !== undefined && item.printfulSyncProductId !== null && String(item.printfulSyncProductId).trim() !== '') {
    return slugifyVaultSegment(item.printfulSyncProductId);
  }
  const idStr = String(item.id ?? '').trim();
  if (idStr) {
    const podMatch = idStr.match(/^pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9]+)(?:-|$)/i);
    if (podMatch?.[1]) {
      return slugifyVaultSegment(podMatch[1]);
    }
    return slugifyVaultSegment(idStr);
  }
  return '';
}

/**
 * Generates a unique, human-readable item slug (e.g. "natural-1-the-curse-begins-unisex-t-shirt-458787991").
 */
export function getThemedItemSlug(item: ThemedItemUrlLike): string {
  const nameSlug = slugifyVaultSegment(item?.name || 'vault-item');
  const shortKey = getThemedItemShortKey(item);
  if (shortKey && nameSlug) {
    if (nameSlug === shortKey || nameSlug.endsWith(`-${shortKey}`)) {
      return nameSlug;
    }
    return `${nameSlug}-${shortKey}`;
  }
  return nameSlug || shortKey || 'item';
}

/**
 * Generates the canonical path for a specific Themed Vault listing:
 * /collections/seasonal/:themeSlug/:itemSlug
 */
export function getThemedItemPath(
  item: ThemedItemUrlLike,
  theme?: { id?: string } | string | null
): string {
  const rawThemeId = typeof theme === 'string' ? theme : (theme?.id || item?.themeId || 'vault');
  const themeSlug = slugifyVaultSegment(rawThemeId) || 'vault';
  const itemSlug = getThemedItemSlug(item);
  return `/collections/seasonal/${themeSlug}/${itemSlug}`;
}

/**
 * Generates a full absolute URL for sharing or canonical metadata.
 */
export function getThemedItemAbsoluteUrl(
  item: ThemedItemUrlLike,
  theme?: { id?: string } | string | null,
  origin?: string
): string {
  const base = (
    origin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforge.pro')
  ).replace(/\/+$/, '');
  return `${base}${getThemedItemPath(item, theme)}`;
}

/**
 * Parses a browser or request pathname to extract Themed Vault theme/item segments.
 * Supports:
 *   /collections/seasonal
 *   /collections/seasonal/:themeSlug/:itemSlug
 *   /collections/seasonal/:itemSlug
 *   /collections/themed/:themeSlug/:itemSlug
 *   /seasonal/:themeSlug/:itemSlug
 *   /themed/:themeSlug/:itemSlug
 */
export function parseThemedVaultPath(pathname: string): ParsedThemedVaultPath {
  const cleanPath = (pathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const match = cleanPath.match(/^\/(?:collections\/)?(?:seasonal|themed)(?:\/([^/]+))?(?:\/([^/]+))?$/i);
  if (!match) {
    return { isThemedVault: false, themeSlug: null, itemSlug: null };
  }

  const decodeSafe = (seg?: string) => {
    if (!seg) return null;
    try {
      return decodeURIComponent(seg).trim();
    } catch {
      return seg.trim();
    }
  };

  const seg1 = decodeSafe(match[1]);
  const seg2 = decodeSafe(match[2]);

  if (seg1 && seg2) {
    return { isThemedVault: true, themeSlug: seg1, itemSlug: seg2 };
  }
  if (seg1 && !seg2) {
    return { isThemedVault: true, themeSlug: null, itemSlug: seg1 };
  }
  return { isThemedVault: true, themeSlug: null, itemSlug: null };
}

/**
 * Resolves a themed item + parent theme from URL segments across all loaded themes.
 * Resilient to title edits (falls back to matching the embedded shortKey/id).
 */
export function findThemedItemByPath<
  TTheme extends { id: string; standaloneProducts?: TItem[] },
  TItem extends ThemedItemUrlLike
>(
  themes: TTheme[],
  themeSlug?: string | null,
  itemSlug?: string | null
): { item: TItem; theme: TTheme } | null {
  if (!Array.isArray(themes) || themes.length === 0 || !itemSlug) return null;

  const target = slugifyVaultSegment(itemSlug);
  const targetRaw = itemSlug.toLowerCase().trim();
  if (!target && !targetRaw) return null;

  const normThemeSlug = themeSlug ? slugifyVaultSegment(themeSlug) : null;

  // Prefer matching theme first, then search remaining themes so shared links stay resilient
  const orderedThemes = normThemeSlug
    ? [
        ...themes.filter(t => slugifyVaultSegment(t.id) === normThemeSlug),
        ...themes.filter(t => slugifyVaultSegment(t.id) !== normThemeSlug)
      ]
    : themes;

  const searchWithMatcher = (predicate: (item: TItem) => boolean): { item: TItem; theme: TTheme } | null => {
    for (const theme of orderedThemes) {
      const products = theme?.standaloneProducts || [];
      for (const item of products) {
        if (predicate(item)) {
          return { item, theme };
        }
      }
    }
    return null;
  };

  // 1. Exact canonical slug match
  const exactSlug = searchWithMatcher(item => getThemedItemSlug(item) === target);
  if (exactSlug) return exactSlug;

  // 2. Exact item ID match (raw or slugified)
  const exactId = searchWithMatcher(item => {
    const idStr = String(item.id ?? '').toLowerCase().trim();
    return idStr === targetRaw || slugifyVaultSegment(idStr) === target;
  });
  if (exactId) return exactId;

  // 3. Exact shortKey match
  const exactShortKey = searchWithMatcher(item => {
    const sk = getThemedItemShortKey(item);
    return Boolean(sk && (sk === target || sk === targetRaw));
  });
  if (exactShortKey) return exactShortKey;

  // 4. Suffix shortKey match (survives product title edits)
  const suffixShortKey = searchWithMatcher(item => {
    const sk = getThemedItemShortKey(item);
    return Boolean(sk && sk.length >= 3 && target.endsWith(`-${sk}`));
  });
  if (suffixShortKey) return suffixShortKey;

  // 5. Name-only slug match (friendly fallback)
  const nameMatch = searchWithMatcher(item => slugifyVaultSegment(item.name) === target);
  if (nameMatch) return nameMatch;

  return null;
}
