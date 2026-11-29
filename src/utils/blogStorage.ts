import { BlogPost } from '../types';
import { SEED_POSTS } from '../data/seedPosts';
import { db, getAuthHeaders } from '../lib/firebase';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { sanitizePostForFirestore } from './postSanitizer';
import { ensureImageSavedToLibrary, syncBlogPostImagesToMediaLibrary } from '../lib/mediaStorage';
import { sanitizeBlogTags } from './blogTagSanitizer';

export const PERMANENT_VAULT_KEY = 'fantasy_forge_permanent_blog_vault';
export const LEGACY_POSTS_KEY = 'forge_custom_blog_posts';
export const DRAFTS_BACKUP_KEY = 'fantasy_forge_blog_drafts_backup';
export const RECOVERED_ARCHIVE_KEY = 'fantasy_forge_recovered_chronicles';
export const DELETED_POST_IDS_KEY = 'fantasy_forge_deleted_blog_post_ids';

export const BASELINE_DELETED_POST_IDS = [
  'choosing-forged-armor-guide',
  'dressing-for-tavern-festivities',
  'enchanted-fabrics-for-quests',
  'party-adventurer-sizing-guide',
  'tavern-care-guide',
  'blacksmith-temper-secret-steel',
  'master-dungeon-master-gift-handbook',
  'runic-symbols-warding-apparel',
  'winter-campaign-layering-strategy',
  'bards-guide-acoustic-threads',
  'strahd-lvt',
  'link-1792080388349'
];

/**
 * Get all permanently deleted post IDs
 */
export function getDeletedBlogPostIds(): Set<string> {
  const base = new Set<string>(BASELINE_DELETED_POST_IDS);
  try {
    const raw = localStorage.getItem(DELETED_POST_IDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(s => base.add(String(s).toLowerCase().trim()));
      }
    }
  } catch {}
  return base;
}

/**
 * Record a post ID as deleted so it can never be resurrected by seeds, local scan, or IDB
 */
export function addDeletedBlogPostId(id: string): void {
  if (!id) return;
  try {
    const cleanId = String(id).toLowerCase().trim();
    const existing = getDeletedBlogPostIds();
    existing.add(cleanId);
    localStorage.setItem(DELETED_POST_IDS_KEY, JSON.stringify(Array.from(existing)));
  } catch {}
}

/**
 * Remove a post ID from the deleted blacklist (e.g. if explicitly created/restored)
 */
export function clearDeletedBlogPostId(id: string): void {
  if (!id) return;
  try {
    const cleanId = String(id).toLowerCase().trim();
    const existing = getDeletedBlogPostIds();
    existing.delete(cleanId);
    localStorage.setItem(DELETED_POST_IDS_KEY, JSON.stringify(Array.from(existing)));
  } catch {}
}

export const WEBSITE_PAGE_IDS = new Set([
  'home',
  'home-page',
  'homepage',
  'catalog',
  'shop',
  'shop-page',
  'armory',
  'all-playground-apparel',
  'gallery',
  'gallery-page',
  'artifact-gallery',
  'the-mythic-artifact-gallery',
  'blog',
  'blog-page',
  'blogs',
  'blog-posts',
  'featured-blog-posts',
  'story',
  'our-story',
  'our-story-page',
  'about',
  'about-us',
  'terms',
  'terms-of-service',
  'tos',
  'privacy',
  'privacy-policy',
  'privacy-policy-forge-ethics',
  'seasonal',
  'seasonal-quest',
  'account',
  'admin',
  'builder',
  'site-builder',
  'page-builder',
  'landing-summer-quest',
  'summer-quest',
  'guild-summer-quest'
]);

export const KNOWN_FAMILY_MEMBER_NAMES = new Set([
  'cameron',
  'melanie',
  'celestine',
  'elise',
  'olivia',
  'lucas'
]);

export function isFamilyMemberItem(item: any): boolean {
  if (!item || typeof item !== 'object') return false;

  const id = String(item.id || item.slug || '').toLowerCase().trim();
  const name = String(item.name || item.title || '').toLowerCase().trim();
  if (KNOWN_FAMILY_MEMBER_NAMES.has(id) || KNOWN_FAMILY_MEMBER_NAMES.has(name)) return true;

  // Family sizing profile fields
  if (
    item.relationship !== undefined ||
    item.topSize !== undefined ||
    item.bottomSize !== undefined ||
    item.bottomLength !== undefined ||
    item.shoeSize !== undefined ||
    item.fitPreference !== undefined ||
    item.favoriteColors !== undefined
  ) {
    return true;
  }

  // Birthday present without actual article content
  if (item.birthday !== undefined && !item.content && (!Array.isArray(item.sections) || item.sections.length <= 2)) {
    return true;
  }

  // If item has a person's name as "name" without "title", and lacks real blog post content
  if (item.name && !item.title) {
    if (!item.readTime && !item.content && (!Array.isArray(item.sections) || item.sections.length <= 2)) {
      return true;
    }
  }

  // Family sizing categories attached to non-article documents
  const cat = String(item.category || '').toLowerCase().trim();
  if (['adult', 'kids', 'baby', 'youth', 'toddler', 'pet'].includes(cat)) {
    if (!item.sections || (Array.isArray(item.sections) && item.sections.length <= 2 && (!item.content || String(item.content).length < 60))) {
      return true;
    }
  }

  return false;
}

export function isNonBlogPostItem(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  const id = String(item.id || item.slug || '').toLowerCase().trim();
  const title = String(item.title || item.name || '').toLowerCase().trim();

  // Secret Links, Promo Links, Campaigns, and Coupons
  if (
    id.startsWith('link-') ||
    id === 'strahd-lvt' ||
    title === 'strahd - lvt' ||
    item.token !== undefined ||
    item.unlockedProductIds !== undefined ||
    item.recipientName !== undefined ||
    item.recipientType !== undefined ||
    item.exclusivePerks !== undefined ||
    item.discountCode !== undefined ||
    item.tierRules !== undefined
  ) {
    return true;
  }

  // Reject items falsely synthesized from non-blog objects by legacy recovery scans
  const excerpt = String(item.excerpt || '').trim();
  if (excerpt === 'An epic handcrafted chronicle from the fantasy forge.') {
    return true;
  }

  return false;
}

export function isWebsitePageItem(item: any, customPages?: any[]): boolean {
  if (!item || typeof item !== 'object') return false;
  if (isFamilyMemberItem(item) || isNonBlogPostItem(item)) return true;

  const id = String(item.id || item.slug || '').toLowerCase().trim();
  if (WEBSITE_PAGE_IDS.has(id)) return true;
  if (id.startsWith('landing-') || id.startsWith('page-')) return true;
  if (item.isLandingPage === true || item.isCustomPage === true) return true;
  if (item.hideNavbar !== undefined || item.hideFooter !== undefined) return true;

  const title = String(item.title || item.name || '').toLowerCase().trim();
  const knownPageNames = [
    'home',
    'home page',
    'shop',
    'shop page',
    'shop armory',
    'all playground apparel',
    'browse our full shop',
    'gallery',
    'gallery page',
    'artifact gallery',
    'the mythic artifact gallery',
    'explore guild artifacts',
    'blog',
    'blog page',
    'blog posts',
    'featured blog posts',
    'anvil & scroll',
    'our story',
    'our story page',
    'our legendary forge journey',
    'about us',
    'about',
    'terms',
    'terms of service',
    'terms of use',
    'privacy',
    'privacy policy',
    'privacy policy & forge ethics',
    'guild summer quest',
    'summer quest',
    'landing page',
    'exclusive campaign',
    'why guilds choose the forge',
    'guild armory favorites'
  ];
  if (knownPageNames.includes(title)) return true;
  if (knownPageNames.includes(id)) return true;

  // Check against dynamically passed pages from the Website Pages menu
  if (Array.isArray(customPages)) {
    for (const p of customPages) {
      if (!p || typeof p !== 'object') continue;
      const pId = String(p.id || '').toLowerCase().trim();
      const pName = String(p.name || p.title || '').toLowerCase().trim();
      const pSlug = String(p.slug || '').toLowerCase().trim();

      if (pId && (id === pId || title === pId)) return true;
      if (pName && (title === pName || id === pName.replace(/[^a-z0-9]/g, '-'))) return true;
      if (pSlug && (id === pSlug || id === `landing-${pSlug}`)) return true;
    }
  }

  // If item has typical PageLayout structure (e.g. sections with type 'catalog', 'hero', 'blogs' but lacking blog post fields)
  if (Array.isArray(item.sections) && item.sections.length > 0 && !item.readTime && !item.author && !item.coverImage) {
    if (item.sections.some((s: any) => s && ['hero', 'bento', 'catalog', 'gallery', 'blogs', 'faq', 'cta', 'banner'].includes(s.type))) {
      return true;
    }
  }

  return false;
}

/**
 * Clean up any stray website pages, secret links, or family sizing members from local blog vaults
 */
export function cleanupWebsitePagesFromBlogVault(customPages?: any[]): void {
  try {
    const keys = [PERMANENT_VAULT_KEY, LEGACY_POSTS_KEY, DRAFTS_BACKUP_KEY, RECOVERED_ARCHIVE_KEY];
    keys.forEach(k => {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter(item => !isWebsitePageItem(item, customPages) && !isFamilyMemberItem(item) && !isNonBlogPostItem(item));
            localStorage.setItem(k, JSON.stringify(cleaned));
          }
        } catch {}
      }
    });
  } catch {}
}

export const cleanupWebsitePagesAndFamilyFromBlogVault = cleanupWebsitePagesFromBlogVault;

/**
 * Safely parse any date value (string, number, Date, Firestore Timestamp instance, or Timestamp-like object {seconds, nanoseconds})
 * into a human-readable display date string. Never returns an object.
 */
export function safeDateString(val: any, fallback: string = 'Recent'): string {
  if (!val) return fallback;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    if (trimmed.includes('T') || (trimmed.includes('-') && trimmed.length === 10)) {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      }
    }
    return trimmed;
  }
  if (typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? fallback : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }
  if (typeof val === 'object') {
    if (typeof val.toDate === 'function') {
      try {
        return val.toDate().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      } catch {}
    }
    if (typeof val.seconds === 'number') {
      try {
        return new Date(val.seconds * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      } catch {}
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }
  }
  return fallback;
}

/**
 * Safely convert any date or Firestore Timestamp into an ISO-8601 string. Never returns an object.
 */
export function safeIsoString(val: any): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? val : d.toISOString();
  }
  if (typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  if (typeof val === 'object') {
    if (typeof val.toDate === 'function') {
      try { return val.toDate().toISOString(); } catch {}
    }
    if (typeof val.seconds === 'number') {
      try { return new Date(val.seconds * 1000).toISOString(); } catch {}
    }
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toISOString();
    }
  }
  return new Date().toISOString();
}

/**
 * Standardize and sanitize any recovered object into a valid BlogPost
 */
export function normalizeRecoveredPost(item: any): BlogPost | null {
  if (!item || typeof item !== 'object') return null;
  if (isFamilyMemberItem(item)) return null;
  if (isNonBlogPostItem(item)) return null;
  if (isWebsitePageItem(item)) return null;

  const rawTitle = (item.title || (!isFamilyMemberItem(item) && item.name && (item.sections || item.content) ? item.name : '') || '');
  const title = (typeof rawTitle === 'string' ? rawTitle : String(rawTitle || '')).trim();
  if (!title) return null;

  // Ensure the object actually has blog article properties and isn't an arbitrary record with a title
  const hasGenuineBlogFields = Boolean(
    item.excerpt ||
    item.summary ||
    item.content ||
    item.body ||
    item.readTime ||
    (Array.isArray(item.sections) && item.sections.length > 0)
  );
  if (!hasGenuineBlogFields) return null;

  const id = String(
    item.id || item.slug || title.toLowerCase().replace(/[^a-z0-9]/g, '-') || `chronicle-${Date.now()}`
  );

  const rawExcerpt = item.excerpt || item.summary || item.description || 
    (typeof item.content === 'string' ? item.content.slice(0, 160) : '');
  const excerpt = typeof rawExcerpt === 'string' ? rawExcerpt : String(rawExcerpt || '');

  const explicitCover = (typeof item.coverImage === 'string' && item.coverImage.trim() !== '') ? item.coverImage.trim() : null;
  const rawCover = explicitCover ||
    (typeof item.imageUrl === 'string' && item.imageUrl.trim() !== '' ? item.imageUrl.trim() : null) ||
    (typeof item.image === 'string' && item.image.trim() !== '' ? item.image.trim() : null) ||
    (typeof item.thumbnail === 'string' && item.thumbnail.trim() !== '' ? item.thumbnail.trim() : null) ||
    (Array.isArray(item.sections) && item.sections.find((s: any) => typeof s?.imageUrl === 'string' && s.imageUrl.trim() !== '')?.imageUrl) ||
    'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800';
  const coverImage = typeof rawCover === 'string' ? rawCover : 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=800';

  const rawAuthor = item.author || item.creator || 'Guild Chronicler';
  const author = typeof rawAuthor === 'string' ? rawAuthor : 'Guild Chronicler';

  const rawCategory = (item.category && !['adult', 'kids', 'baby', 'youth'].includes(String(item.category).toLowerCase())) 
    ? item.category 
    : 'Blacksmithing';
  const category = typeof rawCategory === 'string' ? rawCategory : 'Blacksmithing';

  const date = safeDateString(item.date || item.createdAt);
  const readTime = typeof item.readTime === 'string' ? item.readTime : '5 min read';
  const rawStatus = String(item.status || '').toLowerCase().trim();
  const status: 'draft' | 'scheduled' | 'published' = (
    rawStatus === 'published' || rawStatus === 'live'
  ) && item.isDraft !== true && item.published !== false && item.isPublished !== false
    ? 'published'
    : (rawStatus === 'scheduled' ? 'scheduled' : 'draft');

  let sections = Array.isArray(item.sections) && item.sections.length > 0 ? item.sections.map((sec: any, idx: number) => {
    if ((idx === 0 || sec?.type === 'hero') && coverImage) {
      return { ...sec, imageUrl: coverImage };
    }
    return sec;
  }) : null;
  if (!sections) {
    const rawContent = item.content || item.body || item.text || excerpt;
    sections = [
      {
        id: `hero-${id}`,
        type: 'hero',
        title: title,
        subtitle: excerpt,
        imageUrl: coverImage,
        backgroundColor: '#1E1B18',
        textColor: '#FFFFFF'
      },
      {
        id: `text-${id}`,
        type: 'text',
        title: 'Lore & Revelations',
        content: typeof rawContent === 'string' ? rawContent : JSON.stringify(rawContent)
      }
    ];
  } else if (sections[0] && sections[0].type === 'hero' && coverImage) {
    sections[0] = { ...sections[0], imageUrl: coverImage };
  }

  const cleanedTags = sanitizeBlogTags(item.tags);
  const tags = cleanedTags.length > 0
    ? cleanedTags
    : [category.toLowerCase(), 'forge', 'chronicle'];

  const rawSlugSource = String(item.slug || title || id);
  const canonicalSlug = rawSlugSource
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || id;
  const legacySlugs = Array.isArray(item.legacySlugs)
    ? item.legacySlugs.map((s: any) => String(s).trim()).filter(Boolean)
    : undefined;

  return {
    id,
    slug: canonicalSlug,
    ...(legacySlugs && legacySlugs.length > 0 ? { legacySlugs } : {}),
    title,
    excerpt,
    coverImage,
    author,
    category,
    date,
    readTime,
    status,
    scheduledAt: item.scheduledAt ? safeIsoString(item.scheduledAt) : undefined,
    sections,
    tags,
    likes: typeof item.likes === 'number' ? item.likes : 0,
    views: typeof item.views === 'number' ? item.views : 0,
    createdAt: item.createdAt ? safeIsoString(item.createdAt) : safeIsoString(item.date),
    updatedAt: item.updatedAt ? safeIsoString(item.updatedAt) : (item.createdAt ? safeIsoString(item.createdAt) : undefined)
  };
}

/**
 * Scan dedicated blog localStorage keys for any previously created or cached blog posts
 * and return a unified deduplicated list of recovered posts.
 */
export function scanAndRecoverLocalPosts(): BlogPost[] {
  cleanupWebsitePagesFromBlogVault();
  const recoveredMap = new Map<string, BlogPost>();
  const deletedSet = getDeletedBlogPostIds();

  const processJson = (rawVal: string | null) => {
    if (!rawVal) return;
    try {
      const trimmed = rawVal.trim();
      if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return;
      const parsed = JSON.parse(trimmed);

      const inspectItem = (it: any) => {
        if (!it || isFamilyMemberItem(it) || isNonBlogPostItem(it) || isWebsitePageItem(it)) return;
        const norm = normalizeRecoveredPost(it);
        if (norm && !isFamilyMemberItem(norm) && !isNonBlogPostItem(norm) && !isWebsitePageItem(norm)) {
          const normId = String(norm.id || '').toLowerCase().trim();
          const normSlug = String(norm.slug || '').toLowerCase().trim();
          if (!deletedSet.has(normId) && !deletedSet.has(normSlug) && !recoveredMap.has(norm.id)) {
            recoveredMap.set(norm.id, norm);
          }
        }
      };

      if (Array.isArray(parsed)) {
        parsed.forEach(inspectItem);
      } else if (parsed && typeof parsed === 'object') {
        if (parsed.title && (parsed.id || parsed.sections || parsed.excerpt || parsed.content)) {
          inspectItem(parsed);
        }
        ['posts', 'blogPosts', 'articles', 'chronicles', 'drafts'].forEach(k => {
          if (Array.isArray(parsed[k])) {
            parsed[k].forEach(inspectItem);
          }
        });
      }
    } catch {}
  };

  // Only inspect dedicated blog storage keys — never scrape secret_links, promos, or unrelated app keys
  try {
    processJson(localStorage.getItem(PERMANENT_VAULT_KEY));
    processJson(localStorage.getItem(LEGACY_POSTS_KEY));
    processJson(localStorage.getItem(DRAFTS_BACKUP_KEY));
    processJson(localStorage.getItem(RECOVERED_ARCHIVE_KEY));
  } catch (e) {}

  const result = Array.from(recoveredMap.values()).filter(
    p => !isWebsitePageItem(p) && !isFamilyMemberItem(p) && !isNonBlogPostItem(p)
  );
  try {
    localStorage.setItem(PERMANENT_VAULT_KEY, JSON.stringify(result));
    localStorage.setItem(RECOVERED_ARCHIVE_KEY, JSON.stringify(result));
  } catch {}

  return result;
}

/**
 * IndexedDB recovery is disabled to prevent scraping non-blog Firestore collections
 * (such as secret_links, launch_pages, or promo codes) cached by the Firestore SDK.
 */
export async function recoverPostsFromIndexedDB(): Promise<BlogPost[]> {
  return [];
}

/**
 * Save a custom post permanently across all storage layers (localStorage + server)
 */
export async function savePostPermanently(post: BlogPost, customPages?: any[]): Promise<void> {
  if (!post || !post.id || isWebsitePageItem(post, customPages) || isFamilyMemberItem(post)) return;
  let normalized = normalizeRecoveredPost(post);
  if (!normalized || isWebsitePageItem(normalized, customPages) || isFamilyMemberItem(normalized)) return;

  // Ensure any custom cover image or section images on this blog post are saved into the Saved Media Library
  try {
    normalized = await syncBlogPostImagesToMediaLibrary(normalized);
  } catch (mediaErr) {
    console.warn('[BlogStorage] Media library sync notice on savePostPermanently:', mediaErr);
  }

  // Clear from deleted blacklist if user explicitly created or saved it
  clearDeletedBlogPostId(normalized.id);
  if (normalized.slug) clearDeletedBlogPostId(normalized.slug);

  // 1. Update Permanent Vault & Legacy keys
  try {
    const deletedSet = getDeletedBlogPostIds();
    const existing = scanAndRecoverLocalPosts().filter(p => !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !deletedSet.has(String(p.id).toLowerCase().trim()));
    const map = new Map<string, BlogPost>();
    existing.forEach(p => map.set(p.id, p));
    map.set(normalized.id, normalized);
    const updated = Array.from(map.values()).filter(p => !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !deletedSet.has(String(p.id).toLowerCase().trim()));
    localStorage.setItem(PERMANENT_VAULT_KEY, JSON.stringify(updated));
    localStorage.setItem(LEGACY_POSTS_KEY, JSON.stringify(updated));
    localStorage.setItem(RECOVERED_ARCHIVE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('[BlogStorage] Error saving to local vault:', e);
  }

  // 2. Sync to Server persistent storage
  try {
    const authHeaders = await getAuthHeaders();
    await fetch('/api/blog/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(normalized)
    });
  } catch (e) {
    // Non-fatal if server is unreachable
  }
}

/**
 * Directly update the cover image of a post across all persistence layers:
 * Saved Media Library (/uploads/ + saved_media), localStorage vault, Server persistent store, and Firestore.
 * Also updates sections[0] or any hero section, and dispatches the update event.
 */
export async function updatePostCoverImage(
  postId: string, 
  newCoverUrl: string, 
  customPages?: any[]
): Promise<BlogPost | null> {
  if (!postId || !newCoverUrl) return null;
  const cleanId = String(postId).trim();
  let trimmedUrl = String(newCoverUrl).trim();

  // 1. Locate post across storage
  const { allPosts } = await loadAllUnifiedPosts([], customPages);
  let target = allPosts.find(p => p.id === cleanId);
  if (!target) {
    const seed = SEED_POSTS.find(sp => sp.id === cleanId);
    if (seed) target = { ...seed };
  }
  if (!target) return null;

  // 1b. Ensure the cover image is saved in the Saved Media Library so it loads reliably everywhere
  try {
    const { url: libraryUrl } = await ensureImageSavedToLibrary(trimmedUrl, {
      title: `${target.title || 'Chronicle'} - Cover`,
      category: 'blog_covers',
      tags: ['blog-cover', (target.category || 'chronicle').toLowerCase()],
      postId: cleanId
    });
    if (libraryUrl) {
      trimmedUrl = libraryUrl;
    }
  } catch (mediaErr) {
    console.warn('[BlogStorage] Ensure cover image saved in library notice:', mediaErr);
  }

  // 2. Update sections: synchronize hero sections or first section
  const updatedSections = Array.isArray(target.sections)
    ? target.sections.map((sec: any, idx: number) => {
        if (sec && (sec.type === 'hero' || (idx === 0 && !sec.type))) {
          return { ...sec, imageUrl: trimmedUrl };
        }
        return sec;
      })
    : target.sections;

  const nowIso = new Date().toISOString();
  const updatedPost: BlogPost = {
    ...target,
    coverImage: trimmedUrl,
    imageUrl: trimmedUrl,
    image: trimmedUrl,
    thumbnail: trimmedUrl,
    sections: updatedSections,
    updatedAt: nowIso
  };

  // 3. Save permanently across local vaults & server
  await savePostPermanently(updatedPost, customPages);

  // 4. Update in Firestore if available
  try {
    const sanitized = await sanitizePostForFirestore(updatedPost);
    await setDoc(doc(db, 'posts', cleanId), {
      ...sanitized,
      coverImage: trimmedUrl,
      imageUrl: trimmedUrl,
      updatedAt: nowIso
    }, { merge: true }).catch((err) => {
      console.warn('[BlogStorage] Firestore cover update note:', err);
    });
  } catch (e) {
    console.warn('[BlogStorage] Firestore sync note:', e);
  }

  // 5. Notify all listeners
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('fantasy-forge-post-updated', { detail: updatedPost }));
  }

  return updatedPost;
}

/**
 * Permanently delete a blog post across ALL storage tiers:
 * LocalStorage vaults, SessionStorage, Server disk storage, and Firestore collections.
 * Also records the ID in the persistent deleted blacklist to prevent resurrection.
 */
export async function deletePostPermanently(postId: string): Promise<boolean> {
  if (!postId) return false;
  const cleanId = String(postId).trim();
  const lowerId = cleanId.toLowerCase();

  // 1. Record in persistent deleted blacklist
  addDeletedBlogPostId(cleanId);

  // 2. Remove immediately from all known localStorage keys
  try {
    [PERMANENT_VAULT_KEY, LEGACY_POSTS_KEY, DRAFTS_BACKUP_KEY, RECOVERED_ARCHIVE_KEY].forEach(k => {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter((p: any) => {
              if (!p) return false;
              const pId = String(p.id || '').toLowerCase().trim();
              const pSlug = String(p.slug || '').toLowerCase().trim();
              return pId !== lowerId && pSlug !== lowerId;
            });
            localStorage.setItem(k, JSON.stringify(filtered));
          }
        } catch {}
      }
    });
  } catch (e) {
    console.warn('[BlogStorage] Error clearing post from localStorage:', e);
  }

  // 3. Remove from sessionStorage if present
  try {
    if (typeof sessionStorage !== 'undefined') {
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (!key) continue;
        const val = sessionStorage.getItem(key);
        if (val && (val.includes(cleanId) || val.includes(lowerId))) {
          try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed)) {
              const filtered = parsed.filter((p: any) => p && String(p.id || '').toLowerCase() !== lowerId);
              sessionStorage.setItem(key, JSON.stringify(filtered));
            }
          } catch {}
        }
      }
    }
  } catch {}

  // 4. Send DELETE command to server persistent store (both DELETE and POST fallback)
  try {
    const authHeaders = await getAuthHeaders();
    await fetch(`/api/blog/posts/${encodeURIComponent(cleanId)}`, {
      method: 'DELETE',
      headers: authHeaders
    }).catch(() => {});

    await fetch('/api/blog/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ id: cleanId })
    }).catch(() => {});
  } catch (e) {
    console.warn('[BlogStorage] Server delete notice:', e);
  }

  // 5. Delete from Firestore database (both 'posts' and 'blog_posts' collections)
  try {
    await deleteDoc(doc(db, 'posts', cleanId)).catch((err) => {
      console.warn('[BlogStorage] Firestore posts deleteDoc note:', err);
    });
    await deleteDoc(doc(db, 'blog_posts', cleanId)).catch(() => {});
  } catch (e) {
    console.warn('[BlogStorage] Firestore SDK delete note:', e);
  }

  return true;
}

/**
 * Permanently purge all draft blog posts across all storage tiers
 */
export async function deleteAllDraftsPermanently(): Promise<number> {
  let count = 0;
  try {
    const current = scanAndRecoverLocalPosts();
    const draftIds: string[] = [];
    current.forEach(p => {
      if (p && (p.status || '').toLowerCase() === 'draft') {
        if (p.id) draftIds.push(p.id);
        if (p.slug) draftIds.push(p.slug);
        count++;
      }
    });

    draftIds.forEach(id => addDeletedBlogPostId(id));

    [PERMANENT_VAULT_KEY, LEGACY_POSTS_KEY, DRAFTS_BACKUP_KEY, RECOVERED_ARCHIVE_KEY].forEach(k => {
      try {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const nonDrafts = parsed.filter((p: any) => p && (p.status || '').toLowerCase() !== 'draft');
            localStorage.setItem(k, JSON.stringify(nonDrafts));
          }
        }
      } catch {}
    });

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/blog/delete-all-drafts', { method: 'POST', headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.deletedCount === 'number') {
          count = Math.max(count, data.deletedCount);
        }
      }
    } catch {}
  } catch (err) {
    console.warn('[BlogStorage] Delete all drafts notice:', err);
  }

  return count;
}

/**
 * Save a list of posts permanently (never allowing seeds to delete user posts)
 */
export async function savePostsPermanently(posts: BlogPost[], customPages?: any[]): Promise<void> {
  if (!Array.isArray(posts) || posts.length === 0) return;
  const deletedSet = getDeletedBlogPostIds();
  const cleanIncoming = posts.filter(p => !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !deletedSet.has(String(p.id).toLowerCase().trim()) && !deletedSet.has(String(p.slug || '').toLowerCase().trim()));
  if (cleanIncoming.length === 0) return;

  try {
    const existing = scanAndRecoverLocalPosts().filter(p => !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !deletedSet.has(String(p.id).toLowerCase().trim()));
    const map = new Map<string, BlogPost>();
    existing.forEach(p => map.set(p.id, p));
    cleanIncoming.forEach(p => {
      const norm = normalizeRecoveredPost(p);
      if (norm && !isWebsitePageItem(norm, customPages) && !isFamilyMemberItem(norm) && !deletedSet.has(String(norm.id).toLowerCase().trim())) {
        map.set(norm.id, norm);
      }
    });
    const combined = Array.from(map.values()).filter(p => !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !deletedSet.has(String(p.id).toLowerCase().trim()));
    localStorage.setItem(PERMANENT_VAULT_KEY, JSON.stringify(combined));
    localStorage.setItem(LEGACY_POSTS_KEY, JSON.stringify(combined));
    localStorage.setItem(RECOVERED_ARCHIVE_KEY, JSON.stringify(combined));

    // Sync to Server
    const authHeaders = await getAuthHeaders();
    fetch('/api/blog/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ posts: combined })
    }).catch(() => {});
  } catch (e) {
    console.warn('[BlogStorage] Error saving posts permanently:', e);
  }
}

/**
 * Load all merged posts from Firestore, Server storage, Local Vault, IndexedDB, and SEED_POSTS.
 * User posts are GUARANTEED to be preserved and will never be discarded.
 */
export async function loadAllUnifiedPosts(firestorePosts: BlogPost[] = [], customPages?: any[]): Promise<{
  allPosts: BlogPost[];
  customPostsCount: number;
  recoveredCount: number;
}> {
  const unifiedMap = new Map<string, BlogPost>();
  const deletedSet = getDeletedBlogPostIds();

  // 0. Sync server-side deleted IDs
  try {
    const delRes = await fetch('/api/blog/deleted-ids');
    if (delRes.ok) {
      const delData = await delRes.json();
      if (Array.isArray(delData.deletedIds)) {
        delData.deletedIds.forEach((id: string) => {
          if (id) {
            deletedSet.add(String(id).toLowerCase().trim());
            addDeletedBlogPostId(id);
          }
        });
      }
    }
  } catch {}

  // 1. Add Default SEED_POSTS as baseline (seeds are filtered against website pages, family items, and deleted blacklist)
  SEED_POSTS.forEach(p => {
    const pId = String(p.id || '').toLowerCase().trim();
    const pSlug = String(p.slug || '').toLowerCase().trim();
    if (!deletedSet.has(pId) && !deletedSet.has(pSlug) && !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !isNonBlogPostItem(p)) {
      unifiedMap.set(p.id, { ...p, status: 'draft' });
    }
  });

  const serverStatusMap = new Map<string, 'draft' | 'scheduled' | 'published'>();
  const firestoreStatusMap = new Map<string, 'draft' | 'scheduled' | 'published'>();

  // 2. Fetch Server Storage (/api/blog/posts)
  let serverPosts: BlogPost[] = [];
  try {
    const res = await fetch('/api/blog/posts');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.posts)) {
        serverPosts = data.posts;
        serverPosts.forEach(p => {
          const pId = String(p?.id || '').toLowerCase().trim();
          const pSlug = String(p?.slug || '').toLowerCase().trim();
          if (deletedSet.has(pId) || deletedSet.has(pSlug)) return;

          if (!isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !isNonBlogPostItem(p)) {
            const norm = normalizeRecoveredPost(p);
            if (norm && norm.id && !deletedSet.has(String(norm.id).toLowerCase().trim()) && !isWebsitePageItem(norm, customPages) && !isFamilyMemberItem(norm) && !isNonBlogPostItem(norm)) {
              serverStatusMap.set(norm.id, norm.status);
              const existing = unifiedMap.get(norm.id);
              if (!existing) {
                unifiedMap.set(norm.id, norm);
              } else {
                const timeNorm = norm.updatedAt ? new Date(norm.updatedAt).getTime() : 0;
                const timeExisting = existing.updatedAt ? new Date(existing.updatedAt).getTime() : -1;
                const base = timeNorm >= timeExisting ? { ...existing, ...norm } : { ...norm, ...existing };
                
                let chosenCover: string | undefined;
                if (timeNorm >= timeExisting && norm.coverImage) {
                  chosenCover = norm.coverImage;
                } else if (timeExisting > timeNorm && existing.coverImage) {
                  chosenCover = existing.coverImage;
                } else {
                  chosenCover = norm.coverImage || existing.coverImage;
                }
                unifiedMap.set(norm.id, { 
                  ...base,
                  status: norm.status,
                  coverImage: chosenCover || base.coverImage,
                  imageUrl: chosenCover || base.imageUrl,
                  image: chosenCover || base.image,
                  thumbnail: chosenCover || base.thumbnail
                });
              }
            }
          }
        });
      }
    }
  } catch (e) {
    // Server fetch fallback
  }

  // 3. Merge Live Firestore Documents (Authoritative source of truth for post status)
  const hasFirestoreSnapshot = Array.isArray(firestorePosts) && firestorePosts.length > 0;
  if (hasFirestoreSnapshot) {
    firestorePosts.forEach(p => {
      const pId = String(p?.id || '').toLowerCase().trim();
      const pSlug = String(p?.slug || '').toLowerCase().trim();
      if (deletedSet.has(pId) || deletedSet.has(pSlug)) return;

      const rawFsStatus = String(p?.status || '').toLowerCase().trim();
      const resolvedFsStatus: 'draft' | 'scheduled' | 'published' =
        (rawFsStatus === 'published' || rawFsStatus === 'live') && (p as any)?.isDraft !== true && (p as any)?.published !== false && (p as any)?.isPublished !== false
          ? 'published'
          : (rawFsStatus === 'scheduled' ? 'scheduled' : 'draft');

      if (p?.id) {
        firestoreStatusMap.set(String(p.id), resolvedFsStatus);
      }

      if (!isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !isNonBlogPostItem(p)) {
        const norm = normalizeRecoveredPost(p);
        if (norm && norm.id && !deletedSet.has(String(norm.id).toLowerCase().trim()) && !isWebsitePageItem(norm, customPages) && !isFamilyMemberItem(norm) && !isNonBlogPostItem(norm)) {
          firestoreStatusMap.set(norm.id, norm.status);
          const existing = unifiedMap.get(norm.id);
          if (!existing) {
            unifiedMap.set(norm.id, norm);
          } else {
            const timeNorm = norm.updatedAt ? new Date(norm.updatedAt).getTime() : 0;
            const timeExisting = existing.updatedAt ? new Date(existing.updatedAt).getTime() : -1;
            const base = timeNorm >= timeExisting ? { ...existing, ...norm } : { ...norm, ...existing };

            let chosenCover: string | undefined;
            if (timeNorm >= timeExisting && norm.coverImage) {
              chosenCover = norm.coverImage;
            } else if (timeExisting > timeNorm && existing.coverImage) {
              chosenCover = existing.coverImage;
            } else {
              chosenCover = norm.coverImage || existing.coverImage;
            }
            unifiedMap.set(norm.id, { 
              ...base,
              status: norm.status,
              scheduledAt: norm.scheduledAt ?? base.scheduledAt,
              coverImage: chosenCover || base.coverImage,
              imageUrl: chosenCover || base.imageUrl,
              image: chosenCover || base.image,
              thumbnail: chosenCover || base.thumbnail
            });
          }
        } else if (p?.id && unifiedMap.has(String(p.id))) {
          // Document exists in Firestore as a stub without full article fields; enforce its Firestore status
          const existing = unifiedMap.get(String(p.id))!;
          unifiedMap.set(String(p.id), {
            ...existing,
            status: resolvedFsStatus
          });
        }
      }
    });
  }

  // 4. Scan and Merge Local Storage Vaults (never allow local cache to promote a draft to published)
  const localRecovered = scanAndRecoverLocalPosts();
  let recoveredCount = 0;
  localRecovered.forEach(p => {
    const pId = String(p?.id || '').toLowerCase().trim();
    const pSlug = String(p?.slug || '').toLowerCase().trim();
    if (deletedSet.has(pId) || deletedSet.has(pSlug)) return;

    if (p && p.id && !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !isNonBlogPostItem(p)) {
      const existing = unifiedMap.get(p.id);
      if (!existing) {
        recoveredCount++;
        // If Firestore snapshot was provided and this local post is not published in Firestore, keep it as draft
        const safeStatus = hasFirestoreSnapshot
          ? (firestoreStatusMap.get(p.id) || 'draft')
          : (serverStatusMap.get(p.id) || p.status);
        unifiedMap.set(p.id, { ...p, status: safeStatus });
      } else {
        const timeP = p.updatedAt ? new Date(p.updatedAt).getTime() : 0;
        const timeExisting = existing.updatedAt ? new Date(existing.updatedAt).getTime() : -1;
        const base = timeP >= timeExisting ? { ...existing, ...p } : { ...p, ...existing };

        let customCover: string | undefined;
        if (timeP >= timeExisting && p.coverImage) {
          customCover = p.coverImage;
        } else if (timeExisting > timeP && existing.coverImage) {
          customCover = existing.coverImage;
        } else {
          customCover = p.coverImage || existing.coverImage;
        }

        // Authoritative status resolution: Firestore > Server > existing draft
        const authoritativeStatus = hasFirestoreSnapshot
          ? (firestoreStatusMap.get(p.id) || 'draft')
          : (serverStatusMap.get(p.id) || (existing.status === 'draft' ? 'draft' : base.status));

        unifiedMap.set(p.id, {
          ...base,
          status: authoritativeStatus,
          coverImage: customCover || base.coverImage,
          imageUrl: customCover || base.imageUrl,
          image: customCover || base.image,
          thumbnail: customCover || base.thumbnail
        });
      }
    }
  });

  // 5. Enforce Firestore/Server status authority across all unified posts
  for (const [id, post] of Array.from(unifiedMap.entries())) {
    if (hasFirestoreSnapshot) {
      const fsStatus = firestoreStatusMap.get(id) || 'draft';
      if (post.status !== fsStatus) {
        unifiedMap.set(id, { ...post, status: fsStatus });
      }
    } else if (serverStatusMap.has(id)) {
      const srvStatus = serverStatusMap.get(id)!;
      if (post.status !== srvStatus) {
        unifiedMap.set(id, { ...post, status: srvStatus });
      }
    }
  }

  // 6. Strictly remove any website pages, family members, secret links, and deleted posts from unifiedMap
  for (const id of Array.from(unifiedMap.keys())) {
    const post = unifiedMap.get(id);
    const idLower = String(id).toLowerCase().trim();
    const slugLower = String(post?.slug || '').toLowerCase().trim();
    if (
      deletedSet.has(idLower) ||
      deletedSet.has(slugLower) ||
      isWebsitePageItem(post, customPages) ||
      isWebsitePageItem({ id }, customPages) ||
      isFamilyMemberItem(post) ||
      isFamilyMemberItem({ id }) ||
      isNonBlogPostItem(post) ||
      isNonBlogPostItem({ id })
    ) {
      unifiedMap.delete(id);
    }
  }

  cleanupWebsitePagesFromBlogVault(customPages);
  const allPosts = Array.from(unifiedMap.values()).filter(p => {
    const pId = String(p?.id || '').toLowerCase().trim();
    const pSlug = String(p?.slug || '').toLowerCase().trim();
    return !deletedSet.has(pId) && !deletedSet.has(pSlug) && !isWebsitePageItem(p, customPages) && !isFamilyMemberItem(p) && !isNonBlogPostItem(p);
  });

  // Count posts that are not in the default seeds
  const seedIds = new Set(SEED_POSTS.map(s => s.id));
  const customPostsCount = allPosts.filter(p => !seedIds.has(p.id)).length;

  // Persist the clean unified state to local permanent vault & legacy keys
  try {
    localStorage.setItem(PERMANENT_VAULT_KEY, JSON.stringify(allPosts));
    localStorage.setItem(LEGACY_POSTS_KEY, JSON.stringify(allPosts));
  } catch {}

  return {
    allPosts,
    customPostsCount,
    recoveredCount
  };
}
