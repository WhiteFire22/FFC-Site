import React, { useState } from 'react';
import { Sparkles, Heart, Palette, ShieldCheck, ArrowRight, Filter } from 'lucide-react';
import { SEED_YOUNG_ARTISTS, YoungArtistProfile } from '../types/youngArtist';
import { YoungArtistModal } from '../components/YoungArtistModal';
import { SketchCompareSlider } from '../components/SketchCompareSlider';

// Sample Printify products linked to Young Creators
const SEED_YOUNG_CREATOR_PRODUCTS = [
  {
    id: 'ya-prod-1',
    title: 'Starlight Dragon Lord Unisex Hoodie',
    price: 48.00,
    imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=80',
    originalSketchUrl: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=800&auto=format&fit=crop&q=80',
    artistId: 'artist-maya',
    artistName: 'Maya',
    artistAge: 8,
    drawingBackstory: 'Maya drew this Starlight Dragon after listening to a bed-time fairytale about dragons guarding galactic constellations.'
  },
  {
    id: 'ya-prod-2',
    title: 'Cyber T-Rex Sorcerer Canvas Print',
    price: 34.00,
    imageUrl: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&auto=format&fit=crop&q=80',
    originalSketchUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800&auto=format&fit=crop&q=80',
    artistId: 'artist-leo',
    artistName: 'Leo',
    artistAge: 6,
    drawingBackstory: 'Leo wanted a dinosaur that could throw lightning fireballs in outer space, so he sketched this neon battle armor T-Rex.'
  },
  {
    id: 'ya-prod-3',
    title: 'Enchanted Potion Bottle Ceramic Mug',
    price: 22.00,
    imageUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&auto=format&fit=crop&q=80',
    originalSketchUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80',
    artistId: 'artist-chloe',
    artistName: 'Chloe',
    artistAge: 10,
    drawingBackstory: 'Chloe spent two afternoons watercoloring intricate potion bottles with glowing starlight liquid and floral vines.'
  }
];

export const YoungArtistsPage: React.FC = () => {
  const [selectedArtistId, setSelectedArtistId] = useState<string | 'all'>('all');
  const [activeModalProduct, setActiveModalProduct] = useState<typeof SEED_YOUNG_CREATOR_PRODUCTS[0] | null>(null);

  const filteredProducts = selectedArtistId === 'all'
    ? SEED_YOUNG_CREATOR_PRODUCTS
    : SEED_YOUNG_CREATOR_PRODUCTS.filter(p => p.artistId === selectedArtistId);

  const currentArtist = SEED_YOUNG_ARTISTS.find(a => a.id === (activeModalProduct?.artistId || selectedArtistId)) || SEED_YOUNG_ARTISTS[0];

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Hero Section */}
        <div className="relative bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600 rounded-3xl p-8 sm:p-12 text-white shadow-2xl overflow-hidden">
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white font-mono font-bold text-xs uppercase tracking-widest border border-white/30">
              <Sparkles size={14} /> Young Creators Showcase
            </span>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-tight">
              Little Forgers. Big Imaginations.
            </h1>
            <p className="text-amber-100 text-sm sm:text-base leading-relaxed">
              Explore custom gear forged from raw kid drawings! Each design is printed via our Printify fulfillment connection. 100% of profits support the young artists' college funds, art tools, and workshops.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <div className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20 text-xs font-bold">
                <Heart size={16} className="text-rose-300" />
                100% Profits Support Their Savings
              </div>
              <div className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20 text-xs font-bold">
                <ShieldCheck size={16} className="text-amber-300" />
                Printify DTG Quality Guaranteed
              </div>
            </div>
          </div>
        </div>

        {/* Artist Filter Strip */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black tracking-tight flex items-center gap-2">
              <Palette size={20} className="text-amber-500" /> Our Young Artists
            </h2>
            <span className="text-xs font-mono text-stone-400">Select an artist to filter</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <button
              onClick={() => setSelectedArtistId('all')}
              className={`p-4 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer ${
                selectedArtistId === 'all'
                  ? 'bg-amber-500 text-white border-amber-500 shadow-md font-bold'
                  : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-amber-400'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-stone-800 flex items-center justify-center text-amber-700 font-bold text-sm">
                🎨
              </div>
              <div>
                <span className="block text-sm font-black">All Young Artists</span>
                <span className="text-[10px] opacity-80 font-mono">View full gallery</span>
              </div>
            </button>

            {SEED_YOUNG_ARTISTS.map(artist => (
              <button
                key={artist.id}
                onClick={() => setSelectedArtistId(artist.id)}
                className={`p-4 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer ${
                  selectedArtistId === artist.id
                    ? 'bg-amber-500 text-white border-amber-500 shadow-md font-bold'
                    : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-amber-400'
                }`}
              >
                <img
                  src={artist.avatarUrl}
                  alt={artist.name}
                  className="w-10 h-10 rounded-xl object-cover border border-white/40"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="block text-sm font-black">{artist.name}</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/20 font-mono font-bold">
                      Age {artist.age}
                    </span>
                  </div>
                  <span className="text-[10px] opacity-80 font-mono truncate block max-w-[120px]">
                    {artist.favoriteMedium}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Product Showcase Cards Grid */}
        <div className="space-y-4">
          <h2 className="text-xl font-black tracking-tight">
            Young Creator Product Gallery ({filteredProducts.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredProducts.map(prod => (
              <div
                key={prod.id}
                className="group bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col"
              >
                {/* Product Image preview with Young Artist Pill */}
                <div className="relative aspect-square overflow-hidden bg-stone-100 dark:bg-stone-850">
                  <img
                    src={prod.imageUrl}
                    alt={prod.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 bg-amber-500 text-white text-[11px] font-mono font-bold px-3 py-1 rounded-full shadow-md flex items-center gap-1.5">
                    <Sparkles size={12} /> {prod.artistName} (Age {prod.artistAge})
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="text-lg font-black text-stone-900 dark:text-white group-hover:text-amber-500 transition-colors">
                      {prod.title}
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 italic line-clamp-2 mt-1">
                      "{prod.drawingBackstory}"
                    </p>
                  </div>

                  <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-stone-400 font-mono block">Printify Craft Item</span>
                      <span className="text-xl font-black text-stone-900 dark:text-white">
                        ${prod.price.toFixed(2)}
                      </span>
                    </div>

                    <button
                      onClick={() => setActiveModalProduct(prod)}
                      className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-md hover:shadow-amber-500/25 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      View Story & Sketch <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Story & Sketch Compare Modal */}
      {activeModalProduct && (
        <YoungArtistModal
          artist={currentArtist}
          product={activeModalProduct}
          isOpen={!!activeModalProduct}
          onClose={() => setActiveModalProduct(null)}
          onAddToCart={(pId) => {
            alert(`Added Young Creator item ${pId} to cart!`);
          }}
        />
      )}
    </div>
  );
};
