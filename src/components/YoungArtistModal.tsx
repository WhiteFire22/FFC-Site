import React from 'react';
import { X, Heart, Sparkles, ShoppingBag, ExternalLink, ShieldCheck } from 'lucide-react';
import { YoungArtistProfile } from '../types/youngArtist';
import { SketchCompareSlider } from './SketchCompareSlider';

interface YoungArtistModalProps {
  artist: YoungArtistProfile;
  product?: {
    id: string;
    title: string;
    price: number;
    imageUrl: string;
    originalSketchUrl?: string;
    drawingBackstory?: string;
  };
  isOpen: boolean;
  onClose: () => void;
  onAddToCart?: (productId: string) => void;
}

export const YoungArtistModal: React.FC<YoungArtistModalProps> = ({
  artist,
  product,
  isOpen,
  onClose,
  onAddToCart
}) => {
  if (!isOpen) return null;

  const defaultSketch = product?.originalSketchUrl || 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=800&auto=format&fit=crop&q=80';
  const defaultProductImg = product?.imageUrl || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div
        className="relative w-full max-w-2xl bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 p-6 text-white">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/20 hover:bg-black/40 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-4">
            <img
              src={artist.avatarUrl || 'https://images.unsplash.com/photo-1595453703816-a938322228ce?w=150'}
              alt={artist.name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-white/80 shadow-md"
            />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-2xl font-black tracking-tight">{artist.name}</h3>
                <span className="bg-white/20 text-white font-mono font-bold text-xs px-2.5 py-0.5 rounded-full border border-white/30 backdrop-blur-xs">
                  Age {artist.age} 🎨
                </span>
              </div>
              <p className="text-amber-100 text-xs mt-0.5 flex items-center gap-1 font-medium">
                <Sparkles size={13} /> Young Creator at Fantasy Forge
              </p>
            </div>
          </div>
        </div>

        {/* Modal Scroll Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-stone-800 dark:text-stone-200">
          {/* Sketch vs Printed Product Comparison Slider */}
          <SketchCompareSlider
            sketchUrl={defaultSketch}
            productPrintUrl={defaultProductImg}
            sketchLabel={`${artist.name}'s Original Sketch`}
            printLabel="Printify Printed Product"
          />

          {/* Artist Story & Backstory */}
          <div className="space-y-3 bg-stone-50 dark:bg-stone-850 p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800">
            <h4 className="text-sm font-bold uppercase tracking-wider font-mono text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Sparkles size={15} /> Drawing Backstory
            </h4>
            <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300 italic">
              "{product?.drawingBackstory || artist.bio}"
            </p>
          </div>

          {/* Fund / Cause Note */}
          <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/50 flex items-start gap-3">
            <Heart size={20} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <span className="font-bold text-amber-900 dark:text-amber-200 block">
                {artist.fundTitle || 'Art Supplies & Savings Fund'}
              </span>
              <p className="text-amber-800/90 dark:text-amber-300/90">
                {artist.fundNote || `100% of profits from ${artist.name}'s designs support their art supplies, creative workshops, and future savings.`}
              </p>
            </div>
          </div>

          {/* Product Purchasing CTA */}
          {product && (
            <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
              <div>
                <span className="text-xs text-stone-400 font-mono block">Printify Craft Item</span>
                <span className="text-lg font-black text-stone-900 dark:text-white">
                  ${product.price.toFixed(2)}
                </span>
              </div>
              <button
                onClick={() => {
                  if (onAddToCart && product) onAddToCart(product.id);
                  onClose();
                }}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg hover:shadow-indigo-500/25 transition-all flex items-center gap-2 text-sm cursor-pointer"
              >
                <ShoppingBag size={16} />
                Support {artist.name} & Add to Cart
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
