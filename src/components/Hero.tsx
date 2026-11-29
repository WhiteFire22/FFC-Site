import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HeroProps {
  onShopNow: () => void;
  heroImage?: string;
  heroProductName?: string;
}

const HERO_SLIDES = [
  {
    image: "https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?q=80&w=1600&auto=format&fit=crop",
    title: "YOU DIDN'T OUTGROW THE HOBBY. YOU OUTGREW THE MERCH.",
    subtitle: "Original fantasy art on tees and hoodies, in your choice of fit, with youth sizes for the next generation of players. Designed by a DM who wears and washes every piece.",
    buttonText: "SHOP PARTY PACKS →",
    buttonLink: "party-kit"
  },
  {
    image: "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=1600&auto=format&fit=crop",
    title: "GUILD CERTIFIED APPAREL FOR EPIC CAMPAIGNS",
    subtitle: "Heavyweight 100% combed cotton, custom-printed and forged for dungeon crawls, tavern runs, and tabletop nights.",
    buttonText: "EXAMINE ARMORY →",
    buttonLink: "catalog"
  }
];

export default function Hero({ onShopNow, heroImage, heroProductName }: HeroProps) {
  const [slideIndex, setSlideIndex] = useState(0);

  const currentSlide = HERO_SLIDES[slideIndex] || HERO_SLIDES[0];
  const bgImg = heroImage || currentSlide.image;

  const handlePrev = () => {
    setSlideIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleNext = () => {
    setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  return (
    <div className="relative w-full min-h-[580px] sm:min-h-[640px] flex items-center justify-center overflow-hidden bg-[#0d0f14] text-white">
      {/* Background Image & Vignette */}
      <AnimatePresence mode="wait">
        <motion.div
          key={slideIndex}
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.7 }}
          className="absolute inset-0 z-0"
        >
          <img
            src={bgImg}
            alt="Hero background"
            className="w-full h-full object-cover object-center opacity-35 mix-blend-luminosity filter contrast-125"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0c0d12]/90 via-[#0d0f14]/80 to-[#0b0c10]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_40%,rgba(194,84,24,0.18),transparent)] pointer-events-none" />
        </motion.div>
      </AnimatePresence>

      {/* Left Carousel Arrow */}
      <button
        type="button"
        onClick={handlePrev}
        className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-stone-900/60 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700/60 flex items-center justify-center backdrop-blur-md transition-all hover:scale-110 active:scale-95 cursor-pointer shadow-2xl"
        aria-label="Previous Slide"
      >
        <ChevronLeft size={24} />
      </button>

      {/* Right Carousel Arrow */}
      <button
        type="button"
        onClick={handleNext}
        className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-stone-900/60 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700/60 flex items-center justify-center backdrop-blur-md transition-all hover:scale-110 active:scale-95 cursor-pointer shadow-2xl"
        aria-label="Next Slide"
      >
        <ChevronRight size={24} />
      </button>

      {/* Main Centered Content */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 py-20 text-center flex flex-col items-center">
        <motion.h1
          key={`title-${slideIndex}`}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-3xl sm:text-5xl md:text-[4rem] font-heading font-black tracking-tight text-stone-100 leading-[1.08] mb-6 uppercase drop-shadow-lg max-w-3xl"
        >
          {currentSlide.title}
        </motion.h1>

        <motion.p
          key={`sub-${slideIndex}`}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="text-base sm:text-lg text-stone-300 max-w-2xl mx-auto leading-relaxed mb-8 font-sans drop-shadow"
        >
          {currentSlide.subtitle}
        </motion.p>

        <motion.div
          key={`btn-${slideIndex}`}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex flex-col items-center gap-6"
        >
          <button
            type="button"
            onClick={onShopNow}
            className="bg-[#C25418] hover:bg-[#a64512] text-white px-8 sm:px-10 py-4 rounded-2xl font-black text-base sm:text-lg tracking-wide uppercase flex items-center gap-2 transition-all hover:scale-105 active:scale-95 shadow-xl shadow-orange-950/50 cursor-pointer"
          >
            <span>{currentSlide.buttonText}</span>
          </button>

          {/* Indicators */}
          <div className="flex items-center gap-2.5 pt-2">
            {HERO_SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`transition-all cursor-pointer rounded-full ${
                  slideIndex === idx 
                    ? 'w-7 h-2 bg-stone-200' 
                    : 'w-2 h-2 bg-stone-600 hover:bg-stone-400'
                }`}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
