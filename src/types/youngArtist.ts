export interface YoungArtistProfile {
  id: string;
  name: string;
  age: number;
  avatarUrl?: string;
  bio: string;
  favoriteMedium?: string;
  fundTitle?: string; // e.g. "College & Art Supplies Fund"
  fundNote?: string;  // e.g. "100% of profits support Maya's college fund and young artist tools."
  creationsCount?: number;
}

export interface YoungCreatorProductMeta {
  isYoungCreatorItem?: boolean;
  artistId?: string;
  artistName?: string;
  artistAge?: number;
  originalSketchUrl?: string;
  drawingBackstory?: string;
  fundNote?: string;
}

export const SEED_YOUNG_ARTISTS: YoungArtistProfile[] = [
  {
    id: 'artist-maya',
    name: 'Maya',
    age: 8,
    avatarUrl: 'https://images.unsplash.com/photo-1595453703816-a938322228ce?w=300&auto=format&fit=crop&q=80',
    bio: 'Maya loves drawing mythical dragons, neon starlight cats, and cozy fairy cottages during weekend art sessions.',
    favoriteMedium: 'Colored Pencils & Watercolor',
    fundTitle: 'Art Supplies & College Fund',
    fundNote: '100% of profits from Maya\'s prints go directly to her future college fund and art academy classes.',
    creationsCount: 12
  },
  {
    id: 'artist-leo',
    name: 'Leo',
    age: 6,
    avatarUrl: 'https://images.unsplash.com/photo-1543332164-6e82f355badc?w=300&auto=format&fit=crop&q=80',
    bio: 'Leo is obsessed with space knights, roaring T-Rex sorcerers, and epic galaxy battlecraft drawings.',
    favoriteMedium: 'Markers & Digital Tablet',
    fundTitle: 'Leo\'s Creative Savings',
    fundNote: 'Profits support Leo\'s STEM robotics camp and creative art workshop fund.',
    creationsCount: 8
  },
  {
    id: 'artist-chloe',
    name: 'Chloe',
    age: 10,
    avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&auto=format&fit=crop&q=80',
    bio: 'Chloe creates intricate fantasy landscapes, enchanted forest spirits, and magical potion bottle illustrations.',
    favoriteMedium: 'Ink & Watercolor',
    fundTitle: 'Young Illustrator Fund',
    fundNote: 'Earnings go towards Chloe\'s digital illustration tablet and future art degree savings.',
    creationsCount: 15
  }
];
