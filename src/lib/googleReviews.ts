import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy,
  onSnapshot 
} from 'firebase/firestore';
import { db } from './firebase';

export interface GoogleReview {
  id: string;
  authorName: string;
  authorPhotoUrl?: string;
  rating: number; // 1 to 5
  text: string;
  relativeTimeDescription: string;
  publishDate: string; // ISO date
  isLocalGuide?: boolean;
  localGuideLevel?: number;
  reviewCountByAuthor?: number;
  verifiedCustomer: boolean;
  googleReviewUrl?: string;
  featured: boolean;
  responseFromOwner?: {
    text: string;
    date: string;
  };
  productMentioned?: string;
  photos?: string[];
  platformSource?: 'google' | 'etsy' | 'trustpilot' | 'facebook' | 'store' | 'other';
  sourceUrl?: string;
  createdAt: string;
}

export interface GoogleReviewsSettings {
  businessName: string;
  googlePlaceId: string;
  googleRating: number;
  totalReviewCount: number;
  googleReviewDirectUrl: string;
  showcaseTitle: string;
  showcaseSubtitle: string;
  enabled: boolean;
  connectionMode?: 'place_id' | 'business_search' | 'url_link' | 'online_store';
  googleBusinessUrl?: string;
  lastSyncTimestamp?: string;
  autoSyncEnabled?: boolean;
  syncSource?: string;
  fiveStarPercentage?: number;
  fourStarPercentage?: number;
  threeStarPercentage?: number;
  lastUpdated?: string;
}

export const DEFAULT_GOOGLE_REVIEWS_SETTINGS: GoogleReviewsSettings = {
  businessName: 'Fantasy Forge Creations',
  googlePlaceId: '',
  googleRating: 4.9,
  totalReviewCount: 6,
  googleReviewDirectUrl: 'https://search.google.com/local/writereview',
  showcaseTitle: 'Chronicled on Google',
  showcaseSubtitle: 'Read authentic experiences from tabletop guilds, cosplayers, and legendary travelers across the realm.',
  enabled: true,
  connectionMode: 'online_store',
  googleBusinessUrl: '',
  lastSyncTimestamp: new Date().toISOString(),
  autoSyncEnabled: true,
  syncSource: 'online_store',
  fiveStarPercentage: 92,
  fourStarPercentage: 7,
  threeStarPercentage: 1,
  lastUpdated: new Date().toISOString()
};

export const INITIAL_SEED_GOOGLE_REVIEWS: GoogleReview[] = [
  {
    id: 'gr_1',
    authorName: 'Marcus Vance',
    authorPhotoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    rating: 5,
    text: 'Ordered custom embroidered guild hoodies for our entire 6-person D&D campaign before our anniversary one-shot. The fabric weight is incredible—thick, warm, and the metallic copper thread shines under tavern light. Shipping was 3 days faster than estimated.',
    relativeTimeDescription: '2 days ago',
    publishDate: new Date(Date.now() - 2 * 86400000).toISOString(),
    isLocalGuide: true,
    localGuideLevel: 6,
    reviewCountByAuthor: 42,
    verifiedCustomer: true,
    featured: true,
    productMentioned: 'Elder Wyrm Heavyweight Hoodie',
    responseFromOwner: {
      text: 'Hail Marcus! May your party roll with advantage on every constitution save in those hoodies. Honored to forge gear for your campaign!',
      date: '1 day ago'
    },
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString()
  },
  {
    id: 'gr_2',
    authorName: 'Elena Rostova',
    authorPhotoUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
    rating: 5,
    text: 'Fantasy Forge is the real deal. Most fantasy merch uses cheap vinyl that peels after two washes. Their DTF dye technique bonds right into the fabric weave. I washed my Bloomguard Sorceress tee 15+ times and it looks brand new. 10/10 recommend.',
    relativeTimeDescription: '5 days ago',
    publishDate: new Date(Date.now() - 5 * 86400000).toISOString(),
    isLocalGuide: true,
    localGuideLevel: 4,
    reviewCountByAuthor: 19,
    verifiedCustomer: true,
    featured: true,
    productMentioned: 'Bloomguard Sorceress Oversized Tee',
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString()
  },
  {
    id: 'gr_3',
    authorName: 'Kaelen Thorne',
    authorPhotoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    rating: 5,
    text: 'The Leather-Bound Bag of Holding Tote surpassed all expectations. Easily fits my Player’s Handbook, DM Screen, two dice trays, and a laptop. Customer service responded within an hour when I had a sizing question.',
    relativeTimeDescription: '1 week ago',
    publishDate: new Date(Date.now() - 7 * 86400000).toISOString(),
    isLocalGuide: false,
    reviewCountByAuthor: 8,
    verifiedCustomer: true,
    featured: true,
    productMentioned: 'Bag of Holding Canvas & Leather Tote',
    createdAt: new Date(Date.now() - 7 * 86400000).toISOString()
  },
  {
    id: 'gr_4',
    authorName: 'Dr. Sarah Jenkins',
    authorPhotoUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    rating: 5,
    text: 'Gifted the Celestial Constellation mug and matching hoodie to my husband for his birthday. The unboxing experience felt like opening a magical vault with custom parchment certificates. Fantastic attention to detail!',
    relativeTimeDescription: '2 weeks ago',
    publishDate: new Date(Date.now() - 14 * 86400000).toISOString(),
    isLocalGuide: true,
    localGuideLevel: 7,
    reviewCountByAuthor: 64,
    verifiedCustomer: true,
    featured: true,
    productMentioned: 'Celestial Map Stoneware Tavern Stein',
    createdAt: new Date(Date.now() - 14 * 86400000).toISOString()
  },
  {
    id: 'gr_5',
    authorName: 'Tobias & Liam (Dungeon Dudes Guild)',
    authorPhotoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    rating: 5,
    text: 'Our podcast crew ordered 12 matching cloaks and tees for our live show at GenCon. We had hundreds of people asking where we bought them. Super soft, authentic medieval aesthetic, and zero shrinkage.',
    relativeTimeDescription: '3 weeks ago',
    publishDate: new Date(Date.now() - 21 * 86400000).toISOString(),
    isLocalGuide: false,
    reviewCountByAuthor: 11,
    verifiedCustomer: true,
    featured: true,
    productMentioned: 'Shadow Weaver Hooded Cloak & Tee Set',
    responseFromOwner: {
      text: 'Loved tuning into the live stream from GenCon! You all rocked the stage. Thanks for flying the Forge flag!',
      date: '3 weeks ago'
    },
    createdAt: new Date(Date.now() - 21 * 86400000).toISOString()
  },
  {
    id: 'gr_6',
    authorName: 'Aurelia Dawnseeker',
    authorPhotoUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
    rating: 4,
    text: 'Quality is breathtaking. The obsidian black fabric is deep and rich. Took 4 days for custom fulfillment because of high seasonal demand, but they kept me notified via tracker emails every step of the way.',
    relativeTimeDescription: '1 month ago',
    publishDate: new Date(Date.now() - 30 * 86400000).toISOString(),
    isLocalGuide: true,
    localGuideLevel: 5,
    reviewCountByAuthor: 27,
    verifiedCustomer: true,
    featured: false,
    productMentioned: 'Runic Obsidian Pullover',
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString()
  }
];

const LOCAL_STORAGE_REVIEWS_KEY = 'fantasy_forge_google_reviews_cache';
const LOCAL_STORAGE_SETTINGS_KEY = 'fantasy_forge_google_reviews_settings_cache';

// Fetch Google Reviews from Firestore with local fallback
export async function getGoogleReviews(): Promise<GoogleReview[]> {
  try {
    const qSnap = await getDocs(collection(db, 'google_reviews'));
    if (!qSnap.empty) {
      const list: GoogleReview[] = [];
      qSnap.forEach(docSnap => {
        list.push({ id: docSnap.id, ...(docSnap.data() as any) });
      });
      list.sort((a, b) => new Date(b.publishDate || b.createdAt).getTime() - new Date(a.publishDate || a.createdAt).getTime());
      
      try {
        localStorage.setItem(LOCAL_STORAGE_REVIEWS_KEY, JSON.stringify(list));
      } catch {
        // storage ignored
      }
      return list;
    }
  } catch (err) {
    console.warn("Could not fetch google_reviews from Firestore, checking cache or defaults:", err);
  }

  // Check LocalStorage cache
  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_REVIEWS_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }

  return INITIAL_SEED_GOOGLE_REVIEWS;
}

// Fetch Google Reviews Settings from Firestore
export async function getGoogleReviewsSettings(): Promise<GoogleReviewsSettings> {
  try {
    const snap = await getDoc(doc(db, 'google_reviews_settings', 'config'));
    if (snap.exists()) {
      const data = snap.data() as GoogleReviewsSettings;
      try {
        localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(data));
      } catch {
        // ignore
      }
      return { ...DEFAULT_GOOGLE_REVIEWS_SETTINGS, ...data };
    }
  } catch (err) {
    console.warn("Could not fetch google_reviews_settings from Firestore:", err);
  }

  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_SETTINGS_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      return { ...DEFAULT_GOOGLE_REVIEWS_SETTINGS, ...parsed };
    }
  } catch {
    // ignore
  }

  return DEFAULT_GOOGLE_REVIEWS_SETTINGS;
}

export const fetchGoogleReviewsSettings = getGoogleReviewsSettings;
export const fetchGoogleReviewsFromFirestore = getGoogleReviews;

// Real-time subscriber for Google reviews
export function subscribeGoogleReviews(callback: (reviews: GoogleReview[]) => void): () => void {
  try {
    return onSnapshot(collection(db, 'google_reviews'), (qSnap) => {
      if (!qSnap.empty) {
        const list: GoogleReview[] = [];
        qSnap.forEach(docSnap => {
          list.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });
        list.sort((a, b) => new Date(b.publishDate || b.createdAt).getTime() - new Date(a.publishDate || a.createdAt).getTime());
        callback(list);
      } else {
        callback(INITIAL_SEED_GOOGLE_REVIEWS);
      }
    }, (err) => {
      console.warn("Real-time subscription to google_reviews had error, using defaults:", err);
      callback(INITIAL_SEED_GOOGLE_REVIEWS);
    });
  } catch {
    callback(INITIAL_SEED_GOOGLE_REVIEWS);
    return () => {};
  }
}

/**
 * Recursively cleans an object for Firestore by omitting any keys with `undefined` values.
 * Firestore setDoc/updateDoc strictly rejects `undefined` values with "Unsupported field value: undefined".
 */
export function sanitizeForFirestore<T extends Record<string, any>>(data: T): T {
  if (data === null || typeof data !== 'object') {
    return data;
  }
  if (Array.isArray(data)) {
    return data
      .filter(item => item !== undefined)
      .map(item => (typeof item === 'object' && item !== null ? sanitizeForFirestore(item) : item)) as any;
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) {
      continue;
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      clean[key] = sanitizeForFirestore(value);
    } else if (Array.isArray(value)) {
      clean[key] = value
        .filter(v => v !== undefined)
        .map(v => (typeof v === 'object' && v !== null ? sanitizeForFirestore(v) : v));
    } else {
      clean[key] = value;
    }
  }
  return clean as T;
}

// Save or Update Google Reviews Settings
export async function saveGoogleReviewsSettings(settings: Partial<GoogleReviewsSettings>): Promise<void> {
  const merged = {
    ...DEFAULT_GOOGLE_REVIEWS_SETTINGS,
    ...settings,
    lastUpdated: new Date().toISOString()
  };

  const cleanSettings = sanitizeForFirestore(merged);

  try {
    await setDoc(doc(db, 'google_reviews_settings', 'config'), cleanSettings, { merge: true });
  } catch (err) {
    console.error("Failed to write to google_reviews_settings in Firestore:", err);
  }

  try {
    localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(cleanSettings));
  } catch {
    // ignore
  }
}

// Save or Update a single Google Review
export async function saveGoogleReview(review: GoogleReview): Promise<void> {
  try {
    // Normalize optional fields: convert undefined/empty strings safely
    const prepared: Record<string, any> = {
      ...review,
      id: review.id,
      authorName: review.authorName || 'Verified Customer',
      authorPhotoUrl: review.authorPhotoUrl?.trim() || '',
      rating: Number(review.rating || 5),
      text: review.text || '',
      relativeTimeDescription: review.relativeTimeDescription || 'Recently',
      publishDate: review.publishDate || new Date().toISOString(),
      verifiedCustomer: Boolean(review.verifiedCustomer),
      featured: Boolean(review.featured),
      productMentioned: review.productMentioned?.trim() || '',
      photos: Array.isArray(review.photos) ? review.photos.filter(Boolean) : [],
      platformSource: review.platformSource || 'google',
      sourceUrl: review.sourceUrl?.trim() || '',
      createdAt: review.createdAt || new Date().toISOString()
    };

    if (review.isLocalGuide !== undefined) {
      prepared.isLocalGuide = Boolean(review.isLocalGuide);
    }
    if (review.localGuideLevel !== undefined) {
      prepared.localGuideLevel = Number(review.localGuideLevel);
    }
    if (review.reviewCountByAuthor !== undefined) {
      prepared.reviewCountByAuthor = Number(review.reviewCountByAuthor);
    }
    if (review.responseFromOwner) {
      prepared.responseFromOwner = {
        text: review.responseFromOwner.text || '',
        date: review.responseFromOwner.date || 'Recently'
      };
    }

    const cleanReview = sanitizeForFirestore(prepared);
    await setDoc(doc(db, 'google_reviews', review.id), cleanReview, { merge: true });

    // Also update local cache so updates appear instantly
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_REVIEWS_KEY);
      const list: GoogleReview[] = cached ? JSON.parse(cached) : [];
      const idx = list.findIndex(r => r.id === review.id);
      if (idx >= 0) {
        list[idx] = cleanReview as GoogleReview;
      } else {
        list.unshift(cleanReview as GoogleReview);
      }
      localStorage.setItem(LOCAL_STORAGE_REVIEWS_KEY, JSON.stringify(list));
    } catch {}
  } catch (err) {
    console.error("Failed to save google review:", err);
    throw err;
  }
}

// Delete a Google Review
export async function deleteGoogleReview(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'google_reviews', reviewId));
  } catch (err) {
    console.error("Failed to delete google review:", err);
    throw err;
  }
}

// Save multiple Google Reviews in bulk
export async function bulkSaveGoogleReviews(newReviews: GoogleReview[]): Promise<void> {
  for (const rev of newReviews) {
    await saveGoogleReview(rev);
  }
}

// Clear all initial sample/seed reviews (gr_1 through gr_6)
export async function clearAllSampleReviews(): Promise<number> {
  const sampleIds = ['gr_1', 'gr_2', 'gr_3', 'gr_4', 'gr_5', 'gr_6'];
  let deletedCount = 0;
  for (const id of sampleIds) {
    try {
      await deleteDoc(doc(db, 'google_reviews', id));
      deletedCount++;
    } catch (err) {
      console.warn(`Could not delete sample review ${id}:`, err);
    }
  }

  // Update local cache
  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_REVIEWS_KEY);
    if (cached) {
      const parsed: GoogleReview[] = JSON.parse(cached);
      const filtered = parsed.filter(r => !sampleIds.includes(r.id));
      localStorage.setItem(LOCAL_STORAGE_REVIEWS_KEY, JSON.stringify(filtered));
    }
  } catch {}

  return deletedCount;
}

// Clear all Google reviews from Firestore
export async function deleteAllGoogleReviews(): Promise<void> {
  const qSnap = await getDocs(collection(db, 'google_reviews'));
  for (const docSnap of qSnap.docs) {
    await deleteDoc(doc(db, 'google_reviews', docSnap.id));
  }
  try {
    localStorage.removeItem(LOCAL_STORAGE_REVIEWS_KEY);
  } catch {}
}

// Initialize seed data into Firestore if empty
export async function seedInitialGoogleReviewsIfEmpty(): Promise<boolean> {
  try {
    const qSnap = await getDocs(collection(db, 'google_reviews'));
    if (qSnap.empty) {
      for (const rev of INITIAL_SEED_GOOGLE_REVIEWS) {
        await setDoc(doc(db, 'google_reviews', rev.id), rev);
      }
      await setDoc(doc(db, 'google_reviews_settings', 'config'), DEFAULT_GOOGLE_REVIEWS_SETTINGS);
      return true;
    }
  } catch (err) {
    console.error("Failed to seed google reviews:", err);
  }
  return false;
}

