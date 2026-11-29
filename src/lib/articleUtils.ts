import { doc, setDoc } from 'firebase/firestore';
import { db, auth } from './firebase';
import { PERMANENT_VAULT_KEY, LEGACY_POSTS_KEY } from '../utils/blogStorage';

// In-memory sets to guard against duplicate or flooding Firestore writes
const syncedPostIds = new Set<string>();
const inFlightSyncIds = new Set<string>();
let lastServerPublishDueCall = 0;

export function formatScheduledDate(isoString?: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

export function formatScheduledDateTime(isoString?: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

export function toDatetimeLocalString(dateInput?: string | Date): string {
  if (!dateInput) {
    return toDatetimeLocalString(new Date());
  }
  const dateObj = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(dateObj.getTime())) {
    return toDatetimeLocalString(new Date());
  }
  const pad = (n: number) => n.toString().padStart(2, '0');
  const yyyy = dateObj.getFullYear();
  const mm = pad(dateObj.getMonth() + 1);
  const dd = pad(dateObj.getDate());
  const hh = pad(dateObj.getHours());
  const min = pad(dateObj.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function getArticleTimingStatus(post?: { status?: string; scheduledAt?: string; date?: string; createdAt?: string } | null) {
  if (!post) {
    return {
      type: 'published' as const,
      label: 'Live',
      isLive: true,
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      dateText: '',
      description: 'Live in library'
    };
  }
  const now = Date.now();
  
  // Resolve scheduled timestamp
  let scheduledTime: number | null = null;
  if (post.scheduledAt) {
    const t = new Date(post.scheduledAt).getTime();
    if (!isNaN(t)) scheduledTime = t;
  }
  if (scheduledTime === null && post.date && post.status === 'scheduled') {
    const t = new Date(post.date).getTime();
    if (!isNaN(t)) scheduledTime = t;
  }

  const createdTime = post.createdAt ? new Date(post.createdAt).getTime() : now;
  const isFutureScheduled = scheduledTime !== null && scheduledTime > now;
  const isPastOrDue = scheduledTime !== null && scheduledTime <= now;
  const isBackdated = scheduledTime !== null && scheduledTime < (createdTime - 86400000);

  // 1. Explicit Draft or Unpublished status
  const normalizedStatus = (post.status || '').toLowerCase().trim();
  if (
    normalizedStatus === 'draft' ||
    normalizedStatus === 'unpublished' ||
    normalizedStatus === 'archived' ||
    normalizedStatus === 'private' ||
    normalizedStatus === 'pending' ||
    (post as any).isDraft === true ||
    (post as any).published === false ||
    (post as any).isPublished === false
  ) {
    return {
      type: 'draft' as const,
      label: 'Draft',
      isLive: false,
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
      description: 'Private draft (not published)'
    };
  }

  // 2. Future Scheduled Post (status is scheduled and not yet due, or future scheduledAt with non-published status)
  if ((normalizedStatus === 'scheduled' && !isPastOrDue) || (post.scheduledAt && normalizedStatus !== 'published' && normalizedStatus !== 'live' && isFutureScheduled)) {
    const formattedTime = scheduledTime ? formatScheduledDateTime(post.scheduledAt || post.date) : 'Future';
    return {
      type: 'scheduled' as const,
      label: 'Scheduled',
      isLive: false,
      badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
      scheduledText: formattedTime,
      scheduledTime: scheduledTime,
      description: `Scheduled to post on ${formattedTime}`
    };
  }

  // 3. Due / Past Scheduled Post (its scheduled time has arrived or passed -> LIVE!)
  if (normalizedStatus === 'scheduled' && isPastOrDue) {
    const formattedDate = formatScheduledDate(post.scheduledAt || post.date);
    const formattedTime = formatScheduledDateTime(post.scheduledAt || post.date);
    return {
      type: 'published' as const,
      label: 'Live',
      isLive: true,
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      dateText: formattedDate,
      description: `Published on schedule (${formattedTime})`
    };
  }

  // 4. Backdated Post
  if (isBackdated && normalizedStatus !== 'published' && normalizedStatus !== 'live') {
    const formattedDate = formatScheduledDate(post.scheduledAt || post.date);
    return {
      type: 'backdated' as const,
      label: 'Backdated',
      isLive: true,
      badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
      dateText: formattedDate,
      description: `Backdated post set for ${formattedDate}`
    };
  }

  // 5. Standard Published / Live
  const formattedDate = post.date || (post.scheduledAt ? formatScheduledDate(post.scheduledAt) : 'Live');
  return {
    type: 'published' as const,
    label: 'Live',
    isLive: true,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    dateText: formattedDate,
    description: 'Published live article'
  };
}

/**
 * Strictly determines whether a blog post has been published and is currently live.
 * Rejects drafts, unpublished/archived posts, and future scheduled posts.
 */
export function isArticlePublishedAndLive(post?: any): boolean {
  if (!post || typeof post !== 'object') return false;
  const rawStatus = String(post.status ?? '').toLowerCase().trim();
  if (
    rawStatus === 'draft' ||
    rawStatus === 'unpublished' ||
    rawStatus === 'archived' ||
    rawStatus === 'private' ||
    rawStatus === 'pending' ||
    post.isDraft === true ||
    post.published === false ||
    post.isPublished === false
  ) {
    return false;
  }

  const timing = getArticleTimingStatus(post);
  if (!timing.isLive || timing.type === 'draft' || timing.type === 'scheduled') {
    return false;
  }

  return rawStatus === 'published' || rawStatus === 'live' || (rawStatus === 'scheduled' && timing.isLive);
}

/**
 * Automatically syncs due scheduled posts to 'published' in Firestore
 * and returns updated in-memory posts array without overflowing the Firestore write stream.
 */
export async function syncDueScheduledPosts(posts: any[], updateDb: boolean = true): Promise<any[]> {
  if (!Array.isArray(posts) || posts.length === 0) return posts;
  const now = Date.now();
  let changed = false;
  const postsToPersistLocally: any[] = [];

  const updated = posts.map(post => {
    if (post && post.status === 'scheduled') {
      const scheduledTime = post.scheduledAt ? new Date(post.scheduledAt).getTime() : (post.date ? new Date(post.date).getTime() : null);
      if (scheduledTime !== null && !isNaN(scheduledTime) && scheduledTime <= now) {
        changed = true;
        const updatedPost = {
          ...post,
          status: 'published' as const,
          updatedAt: new Date().toISOString()
        };
        postsToPersistLocally.push(updatedPost);

        // Only attempt Firestore SDK write if user is authenticated AND admin,
        // and we haven't already synced or dispatched a write for this post during this session.
        const isAdminUser = auth?.currentUser?.email === 'sithknight2@gmail.com';
        const postId = String(post.id || '');
        if (updateDb && db && isAdminUser && postId && !syncedPostIds.has(postId) && !inFlightSyncIds.has(postId)) {
          inFlightSyncIds.add(postId);
          setDoc(doc(db, 'posts', postId), { status: 'published', updatedAt: new Date().toISOString() }, { merge: true })
            .then(() => {
              syncedPostIds.add(postId);
            })
            .catch(err => {
              console.warn("Auto-publish scheduled post error notice:", err);
            })
            .finally(() => {
              inFlightSyncIds.delete(postId);
            });
        }
        return updatedPost;
      }
    }
    return post;
  });

  // If any scheduled posts transitioned to published, update local permanent storage immediately
  // so future reads already see them as 'published' and don't re-trigger scheduling checks
  if (changed && postsToPersistLocally.length > 0) {
    try {
      [PERMANENT_VAULT_KEY, LEGACY_POSTS_KEY].forEach(k => {
        const raw = localStorage.getItem(k);
        if (raw) {
          try {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) {
              const updatedVault = arr.map((item: any) => {
                const match = postsToPersistLocally.find(p => p.id === item.id);
                return match ? { ...item, status: 'published', updatedAt: match.updatedAt } : item;
              });
              localStorage.setItem(k, JSON.stringify(updatedVault));
            }
          } catch {}
        }
      });
    } catch {}

    // Throttle server publish notification to at most once every 30 seconds
    if (now - lastServerPublishDueCall > 30000) {
      lastServerPublishDueCall = now;
      fetch('/api/blog/publish-due', { method: 'POST' }).catch(() => {});
    }
  }

  return changed ? updated : posts;
}

export function getCategoryCoverFallback(category?: string): string {
  const cat = (category || '').toLowerCase();
  if (cat.includes('blacksmith') || cat.includes('forge') || cat.includes('steel')) {
    return 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=1000&auto=format&fit=crop&q=80';
  }
  if (cat.includes('dm') || cat.includes('strateg') || cat.includes('dragon') || cat.includes('guide') || cat.includes('quest')) {
    return 'https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=1000&auto=format&fit=crop&q=80';
  }
  if (cat.includes('tavern')) {
    return 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=1000&auto=format&fit=crop&q=80';
  }
  if (cat.includes('enchant') || cat.includes('magic') || cat.includes('alchemy')) {
    return 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1000&auto=format&fit=crop&q=80';
  }
  if (cat.includes('size') || cat.includes('gear') || cat.includes('care') || cat.includes('apparel')) {
    return 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1000&auto=format&fit=crop&q=80';
  }
  return 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=1000&auto=format&fit=crop&q=80';
}

