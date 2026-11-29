import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Sparkles, ArrowRight, Play, Pause, Layers } from 'lucide-react';
import { Widget, BrandSettings } from './PageBuilder';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';

interface HeroCarouselProps {
  key?: React.Key;
  widget: Widget;
  brandSettings?: BrandSettings;
  onNavigate: (view: string) => void;
}

const DEFAULT_HERO_SLIDES = [
  {
    url: 'https://images.unsplash.com/photo-1534224039826-c7a0dea0e66a?w=1400&auto=format&fit=crop&q=80',
    title: "YOU DIDN'T OUTGROW THE HOBBY. YOU OUTGREW THE MERCH.",
    subtitle: "Original fantasy art on tees and hoodies, in your choice of fit, with youth sizes for the next generation of players. Designed by a DM who wears and washes every piece."
  },
  {
    url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1400&auto=format&fit=crop&q=80',
    title: 'Mystic Relics & Accessories',
    subtitle: 'Enchanted totes, drinkware, and armor accessories.'
  },
  {
    url: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1400&auto=format&fit=crop&q=80',
    title: 'Holiday Festival Exclusives',
    subtitle: 'Limited seasonal vault drops with bonus Forge Embers.'
  },
  {
    url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=1400&auto=format&fit=crop&q=80',
    title: 'Matching Party Sets',
    subtitle: 'Coordinate matching hoodies and tees for your entire party.'
  }
];

export default function HeroCarousel({ widget, brandSettings, onNavigate }: HeroCarouselProps) {
  // Collect images from widget.imageUrls, widget.slides, or widget.imageUrl, or fallback
  const rawImages: string[] = [];
  if (Array.isArray(widget.imageUrls) && widget.imageUrls.length > 0) {
    widget.imageUrls.forEach(url => {
      if (url && typeof url === 'string' && url.trim()) rawImages.push(url.trim());
    });
  } else if (Array.isArray(widget.slides) && widget.slides.length > 0) {
    widget.slides.forEach(s => {
      if (s.imageUrl && typeof s.imageUrl === 'string' && s.imageUrl.trim()) rawImages.push(s.imageUrl.trim());
    });
  }

  if (rawImages.length === 0 && widget.imageUrl) {
    rawImages.push(widget.imageUrl);
  }

  // Use custom configured/uploaded images if available, otherwise use default fantasy stock slides
  const slides = rawImages.length > 0 
    ? rawImages.map((url, idx) => {
        const slideObj = widget.slides?.[idx];
        const adj = (widget as any).slideAdjustments?.[idx];
        return {
          url,
          title: slideObj?.title || widget.title || DEFAULT_HERO_SLIDES[idx % DEFAULT_HERO_SLIDES.length].title,
          subtitle: slideObj?.subtitle || widget.subtitle || DEFAULT_HERO_SLIDES[idx % DEFAULT_HERO_SLIDES.length].subtitle,
          focalX: slideObj?.focalX ?? adj?.focalX ?? 50,
          focalY: slideObj?.focalY ?? adj?.focalY ?? 50,
          zoom: slideObj?.zoom ?? adj?.zoom ?? 1,
          objectFit: (slideObj?.objectFit ?? adj?.objectFit ?? 'cover') as 'cover' | 'contain'
        };
      })
    : DEFAULT_HERO_SLIDES.map(s => ({ ...s, focalX: 50, focalY: 50, zoom: 1, objectFit: 'cover' as const }));

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const cycleInterval = (widget as any).cycleInterval || 4500;
  const layoutStyle = widget.layoutStyle || 'carousel-fullbleed';

  // Auto-cycle timer
  useEffect(() => {
    if (isPaused || slides.length <= 1) return;

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, cycleInterval);

    return () => clearInterval(timer);
  }, [currentIndex, isPaused, slides.length, cycleInterval]);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const { isDark } = useTheme();

  const isLightColor = (hex?: string) => {
    if (!hex) return true;
    const clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      return (r * 299 + g * 587 + b * 114) / 1000 > 135;
    }
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return (r * 299 + g * 587 + b * 114) / 1000 > 135;
    }
    return true;
  };

  const currentSlide = slides[currentIndex] || slides[0];
  const primaryColor = brandSettings?.primaryColor || '#75BDD0';
  const secondaryColor = brandSettings?.secondaryColor || '#F17E65';

  // -------------------------------------------------------------
  // STYLE 1: Cinema Fullbleed Multi-Image Carousel (carousel-fullbleed)
  // Original full-bleed background cycling hero banner
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-fullbleed') {
    return (
      <div
        className="relative w-full h-[540px] sm:h-[640px] lg:h-[700px] min-h-[540px] overflow-hidden bg-stone-950 text-white group"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Full-bleed Background Image Carousel */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="absolute inset-0 overflow-hidden"
            style={{
              transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
            }}
          >
            {currentSlide.objectFit === 'contain' && (
              <img
                src={currentSlide.url}
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover blur-2xl opacity-45 scale-110 pointer-events-none select-none absolute inset-0"
                referrerPolicy="no-referrer"
              />
            )}
            <img
              src={currentSlide.url}
              alt={currentSlide.title}
              className={cn(
                "w-full h-full select-none pointer-events-none transition-all duration-300",
                currentSlide.objectFit === 'contain' ? "object-contain relative z-1" : "object-cover"
              )}
              style={{
                objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
              }}
              referrerPolicy="no-referrer"
            />
          </motion.div>
        </AnimatePresence>

        {/* Atmospheric Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/30 pointer-events-none z-10" />

        {/* Centered Hero Content */}
        <div className="relative z-20 h-full max-w-5xl mx-auto px-6 sm:px-10 pb-14 sm:pb-16 flex flex-col items-center justify-center text-center">
          <motion.h1
            key={`title-${currentIndex}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="text-3xl sm:text-5xl lg:text-6xl font-heading font-black tracking-tight text-white leading-[1.08] drop-shadow-lg max-w-4xl [text-wrap:balance]"
          >
            {widget.title || currentSlide.title}
          </motion.h1>

          <motion.p
            key={`sub-${currentIndex}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
            className="mt-4 sm:mt-5 text-sm sm:text-lg lg:text-xl text-stone-200 max-w-2xl leading-relaxed drop-shadow"
          >
            {widget.subtitle || currentSlide.subtitle}
          </motion.p>

          {widget.buttonText && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.22 }}
              className="mt-7 sm:mt-8 flex flex-wrap items-center justify-center gap-4"
            >
              <button
                type="button"
                onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                className="px-8 py-4 rounded-2xl font-black text-sm uppercase tracking-wider text-white hover:brightness-110 hover:scale-105 active:scale-95 transition-all shadow-2xl shadow-black/40 cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                style={{ backgroundColor: primaryColor }}
              >
                <span>{widget.buttonText}</span>
                <ArrowRight size={16} />
              </button>
            </motion.div>
          )}
        </div>

        {/* Left / Right Navigation Arrows */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous slide"
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer shadow-lg"
            >
              <ChevronLeft size={22} />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next slide"
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer shadow-lg"
            >
              <ChevronRight size={22} />
            </button>

            {/* Bottom Indicator Dots */}
            <div
              className="absolute bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5"
              role="tablist"
              aria-label="Hero slide indicators"
            >
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={currentIndex === idx}
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Jump to slide ${idx + 1}`}
                  className={cn(
                    "h-2.5 rounded-full transition-all duration-200 cursor-pointer",
                    currentIndex === idx
                      ? "w-8 bg-white shadow-md shadow-white/30"
                      : "w-2.5 bg-white/40 hover:bg-white/75"
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------
  // STYLE 1B: Editorial Split Showcase (carousel-editorial-split)
  // Unobstructed right-side apparel showcase + dark editorial left copy column
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-editorial-split') {
    return (
      <div
        className="relative w-full bg-[#0d0b0a] text-white overflow-hidden group lg:min-h-[600px] xl:min-h-[650px] flex flex-col lg:flex-row lg:items-stretch"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Ambient forge glow behind left editorial text */}
        <div
          className="absolute inset-0 pointer-events-none z-0 opacity-60"
          style={{
            background:
              'radial-gradient(ellipse 55% 65% at 18% 45%, rgba(194, 84, 24, 0.2), transparent 72%)'
          }}
        />

        {/* Visual Showcase Stage (Top on mobile/tablet, unobstructed Right 54% on desktop) */}
        <div className="relative order-1 lg:order-2 w-full lg:w-[54%] xl:w-[55%] aspect-square sm:aspect-[4/3] lg:aspect-auto max-h-[470px] sm:max-h-[520px] lg:max-h-none lg:min-h-[600px] xl:min-h-[650px] overflow-hidden bg-[#14110f] shrink-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="absolute inset-0 overflow-hidden"
              style={{
                transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 30}%`
              }}
            >
              {currentSlide.objectFit === 'contain' && (
                <img
                  src={currentSlide.url}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-cover blur-2xl opacity-40 scale-110 pointer-events-none select-none absolute inset-0"
                  referrerPolicy="no-referrer"
                />
              )}
              <img
                src={currentSlide.url}
                alt={currentSlide.title}
                className={cn(
                  "w-full h-full select-none pointer-events-none transition-all duration-300",
                  currentSlide.objectFit === 'contain' ? "object-contain relative z-1" : "object-cover"
                )}
                style={{
                  objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 25}%`
                }}
                referrerPolicy="no-referrer"
              />
            </motion.div>
          </AnimatePresence>

          {/* Soft seam blend into dark obsidian canvas */}
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0d0b0a] via-[#0d0b0a]/55 to-transparent lg:hidden pointer-events-none z-10" />
          <div className="hidden lg:block absolute inset-y-0 left-0 w-28 xl:w-36 bg-gradient-to-r from-[#0d0b0a] via-[#0d0b0a]/65 to-transparent pointer-events-none z-10" />
          <div className="hidden lg:block absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0d0b0a]/55 to-transparent pointer-events-none z-10" />

          {/* Previous / Next Arrow Controls anchored cleanly on the visual stage */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous slide"
                className="absolute left-3 sm:left-5 lg:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-85 hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer shadow-lg"
              >
                <ChevronLeft size={22} />
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Next slide"
                className="absolute right-3 sm:right-5 lg:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-85 hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer shadow-lg"
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </div>

        {/* Editorial Content Zone */}
        <div className="relative z-20 order-2 lg:order-1 w-full lg:w-[46%] xl:w-[45%] flex flex-col justify-center items-center lg:items-start text-center lg:text-left px-5 sm:px-8 lg:pl-12 xl:pl-16 2xl:pl-24 lg:pr-8 pt-4 pb-8 sm:pt-6 sm:pb-10 lg:py-14">
          <div className="w-full max-w-xl space-y-4 sm:space-y-5">
            <motion.h1
              key={`title-${currentIndex}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="text-3xl sm:text-4xl lg:text-[2.65rem] xl:text-[3.2rem] font-heading font-black tracking-tight text-white leading-[1.08] drop-shadow-md [text-wrap:balance]"
            >
              {widget.title || currentSlide.title}
            </motion.h1>

            <motion.p
              key={`sub-${currentIndex}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.14 }}
              className="text-sm sm:text-base lg:text-lg text-stone-300 max-w-lg mx-auto lg:mx-0 leading-relaxed"
            >
              {widget.subtitle || currentSlide.subtitle}
            </motion.p>

            {widget.buttonText && (
              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                  className="px-7 sm:px-8 py-3.5 sm:py-4 rounded-2xl font-black text-sm uppercase tracking-wider text-white hover:brightness-110 hover:scale-[1.03] active:scale-95 transition-all shadow-xl shadow-black/40 cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>{widget.buttonText}</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            )}

            {slides.length > 1 && (
              <div
                className="pt-4 sm:pt-5 flex items-center justify-center lg:justify-start gap-2.5"
                role="tablist"
                aria-label="Hero slide indicators"
              >
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={currentIndex === idx}
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Jump to slide ${idx + 1}`}
                    className={cn(
                      "h-2.5 rounded-full transition-all duration-200 cursor-pointer",
                      currentIndex === idx
                        ? "w-8 bg-white shadow-md shadow-white/30"
                        : "w-2.5 bg-white/35 hover:bg-white/65"
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // STYLE 1C: Lookbook Bento Mosaic (carousel-lookbook-mosaic)
  // Showcases 3 designs simultaneously: tall featured spotlight + 2 interactive side tiles
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-lookbook-mosaic') {
    const mosaicBg = isDark
      ? (isLightColor(widget.backgroundColor) ? '#110f0e' : widget.backgroundColor)
      : (widget.backgroundColor || '#F7F4EE');
    const mosaicIsDarkSurface = isDark || !isLightColor(mosaicBg);
    const secondIdx = (currentIndex + 1) % slides.length;
    const thirdIdx = (currentIndex + 2) % slides.length;

    return (
      <section
        className="w-full py-12 sm:py-16 lg:py-20 px-4 sm:px-8 transition-colors duration-300 overflow-hidden"
        style={{ backgroundColor: mosaicBg }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-5 text-left">
            <div className={cn(
              "flex items-center gap-2.5 text-xs font-medium tracking-wide tabular-nums",
              mosaicIsDarkSurface ? "text-stone-400" : "text-stone-500"
            )}>
              <span>Featured Lookbook</span>
              <span aria-hidden="true">·</span>
              <span>{String(currentIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</span>
            </div>

            <h1 className={cn(
              "text-3xl sm:text-4xl xl:text-[3.1rem] font-heading font-black tracking-tight leading-[1.08] [text-wrap:balance]",
              mosaicIsDarkSurface ? "text-stone-50" : "text-stone-950"
            )}>
              {widget.title || currentSlide.title}
            </h1>

            <p className={cn(
              "text-sm sm:text-base lg:text-lg leading-relaxed max-w-lg",
              mosaicIsDarkSurface ? "text-stone-300" : "text-stone-600"
            )}>
              {widget.subtitle || currentSlide.subtitle}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              {widget.buttonText && (
                <button
                  type="button"
                  onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                  className="px-7 py-3.5 rounded-xl font-black text-sm uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-all shadow-lg cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>{widget.buttonText}</span>
                  <ArrowRight size={16} />
                </button>
              )}

              {slides.length > 1 && (
                <div className={cn(
                  "inline-flex items-center gap-1 p-1 rounded-xl border",
                  mosaicIsDarkSurface
                    ? "bg-stone-900/90 border-stone-800 text-stone-200"
                    : "bg-white border-stone-200 text-stone-800"
                )}>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous design"
                    className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPaused(!isPaused)}
                    aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                    className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {isPaused ? <Play size={15} /> : <Pause size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next design"
                    className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>

            {/* Clean Hairline Slide Selector Strip */}
            {slides.length > 1 && (
              <div className={cn(
                "pt-4 border-t flex items-center gap-2",
                mosaicIsDarkSurface ? "border-stone-800" : "border-stone-200/80"
              )}>
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`View design ${idx + 1}`}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-200 cursor-pointer",
                      currentIndex === idx
                        ? "w-10"
                        : cn("w-3", mosaicIsDarkSurface ? "bg-stone-700 hover:bg-stone-500" : "bg-stone-300 hover:bg-stone-400")
                    )}
                    style={currentIndex === idx ? { backgroundColor: primaryColor } : undefined}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right Multi-Design Lookbook Bento Stage */}
          <div className="lg:col-span-7 grid grid-cols-12 gap-3 sm:gap-4 min-h-[380px] sm:min-h-[480px] lg:min-h-[540px]">
            {/* Primary Spotlight Tile */}
            <div className={cn(
              "relative rounded-2xl overflow-hidden border bg-stone-900",
              slides.length > 1 ? "col-span-8" : "col-span-12",
              mosaicIsDarkSurface ? "border-stone-800" : "border-stone-200/90"
            )}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentIndex}
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="absolute inset-0 overflow-hidden"
                  style={{
                    transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 30}%`
                  }}
                >
                  {currentSlide.objectFit === 'contain' && (
                    <img
                      src={currentSlide.url}
                      alt=""
                      aria-hidden="true"
                      className="w-full h-full object-cover blur-2xl opacity-40 scale-110 absolute inset-0 pointer-events-none select-none"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <img
                    src={currentSlide.url}
                    alt={currentSlide.title}
                    className={cn(
                      "w-full h-full select-none transition-all duration-300",
                      currentSlide.objectFit === 'contain' ? "object-contain relative z-1 p-2" : "object-cover"
                    )}
                    style={{
                      objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 25}%`
                    }}
                    referrerPolicy="no-referrer"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Stacked Secondary Design Previews (Clickable to spotlight) */}
            {slides.length > 1 && (
              <div className="col-span-4 flex flex-col gap-3 sm:gap-4">
                {[secondIdx, slides.length > 2 ? thirdIdx : secondIdx].map((slideIdx, stackPos) => {
                  const tileSlide = slides[slideIdx];
                  if (stackPos === 1 && slides.length === 2) {
                    return (
                      <button
                        key="cta-tile"
                        type="button"
                        onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                        className={cn(
                          "flex-1 rounded-2xl border p-4 sm:p-5 flex flex-col justify-between text-left transition-all cursor-pointer group/tile",
                          mosaicIsDarkSurface
                            ? "bg-stone-900 border-stone-800 hover:border-stone-600 text-stone-100"
                            : "bg-white border-stone-200 hover:border-stone-400 text-stone-900"
                        )}
                      >
                        <span className={cn(
                          "text-xs font-mono tabular-nums",
                          mosaicIsDarkSurface ? "text-stone-400" : "text-stone-500"
                        )}>
                          {String(slides.length).padStart(2, '0')} Looks
                        </span>
                        <div>
                          <p className="font-heading font-bold text-sm sm:text-base leading-snug">
                            Explore Full Collection
                          </p>
                          <span
                            className="inline-flex items-center gap-1.5 text-xs font-bold mt-2 group-hover/tile:translate-x-1 transition-transform"
                            style={{ color: primaryColor }}
                          >
                            <span>Browse All</span>
                            <ArrowRight size={14} />
                          </span>
                        </div>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={`${slideIdx}-${stackPos}`}
                      type="button"
                      onClick={() => setCurrentIndex(slideIdx)}
                      aria-label={`Spotlight design ${slideIdx + 1}`}
                      className={cn(
                        "relative flex-1 rounded-2xl overflow-hidden border bg-stone-900 cursor-pointer group/sub text-left transition-all",
                        mosaicIsDarkSurface
                          ? "border-stone-800 hover:border-stone-500"
                          : "border-stone-200 hover:border-stone-400"
                      )}
                    >
                      <img
                        src={tileSlide.url}
                        alt={tileSlide.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover/sub:scale-105"
                        style={{
                          objectPosition: `${tileSlide.focalX ?? 50}% ${tileSlide.focalY ?? 25}%`
                        }}
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-80 group-hover/sub:opacity-60 transition-opacity" />
                      <span className="absolute bottom-2.5 left-3 text-[11px] font-mono tabular-nums text-white/90 font-semibold">
                        Look {String(slideIdx + 1).padStart(2, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------
  // STYLE 1D: Triple-Panel Design Triptych (carousel-gallery-triptych)
  // Clean editorial header above a 3-up side-by-side apparel runway (zero text over art)
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-gallery-triptych') {
    const prevIdx = (currentIndex - 1 + slides.length) % slides.length;
    const nextIdx = (currentIndex + 1) % slides.length;
    const triptychBg = isDark
      ? (isLightColor(widget.backgroundColor) ? '#0e0c0b' : widget.backgroundColor)
      : (widget.backgroundColor || '#12100E');
    const triptychIsDark = isDark || !isLightColor(triptychBg);

    return (
      <section
        className="w-full py-12 sm:py-16 lg:py-20 px-4 sm:px-8 transition-colors duration-300 overflow-hidden"
        style={{ backgroundColor: triptychBg }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="max-w-7xl mx-auto space-y-8 sm:space-y-10">
          {/* Top Editorial Copy Row — completely separate from artwork below */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b pb-6 sm:pb-8"
            style={{ borderColor: triptychIsDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' }}
          >
            <div className="max-w-3xl space-y-3 text-left">
              <div className={cn(
                "flex items-center gap-2 text-xs font-medium tabular-nums",
                triptychIsDark ? "text-stone-400" : "text-stone-500"
              )}>
                <span>Design Showcase</span>
                <span aria-hidden="true">·</span>
                <span>{String(currentIndex + 1).padStart(2, '0')} of {String(slides.length).padStart(2, '0')}</span>
              </div>
              <h1 className={cn(
                "text-3xl sm:text-4xl lg:text-5xl font-heading font-black tracking-tight leading-[1.08] [text-wrap:balance]",
                triptychIsDark ? "text-white" : "text-stone-950"
              )}>
                {widget.title || currentSlide.title}
              </h1>
              <p className={cn(
                "text-sm sm:text-base lg:text-lg max-w-2xl leading-relaxed",
                triptychIsDark ? "text-stone-300" : "text-stone-600"
              )}>
                {widget.subtitle || currentSlide.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {widget.buttonText && (
                <button
                  type="button"
                  onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                  className="px-7 py-3.5 rounded-xl font-black text-sm uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-all shadow-lg cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>{widget.buttonText}</span>
                  <ArrowRight size={16} />
                </button>
              )}

              {slides.length > 1 && (
                <div className={cn(
                  "inline-flex items-center gap-1 p-1 rounded-xl border",
                  triptychIsDark
                    ? "bg-white/5 border-white/15 text-white"
                    : "bg-stone-100 border-stone-200 text-stone-900"
                )}>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous look"
                    className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next look"
                    className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3-Up Runway Triptych Stage */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {/* Left Side Look (Desktop/Tablet) */}
            {slides.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Focus previous design"
                className={cn(
                  "hidden md:block md:col-span-3 relative aspect-[3/4] rounded-2xl overflow-hidden border bg-stone-900 cursor-pointer group/side transition-all",
                  triptychIsDark ? "border-white/10 hover:border-white/30" : "border-stone-200 hover:border-stone-400"
                )}
              >
                <img
                  src={slides[prevIdx].url}
                  alt={slides[prevIdx].title}
                  className="w-full h-full object-cover opacity-75 group-hover/side:opacity-100 group-hover/side:scale-105 transition-all duration-300"
                  style={{
                    objectPosition: `${slides[prevIdx].focalX ?? 50}% ${slides[prevIdx].focalY ?? 25}%`
                  }}
                  referrerPolicy="no-referrer"
                />
              </button>
            )}

            {/* Center Featured Look */}
            <div className={cn(
              "relative rounded-2xl overflow-hidden border bg-stone-900 shadow-2xl",
              slides.length > 1 ? "md:col-span-6 aspect-[4/3] sm:aspect-[16/11] md:aspect-auto md:min-h-[430px]" : "md:col-span-12 aspect-[16/9] max-h-[540px]",
              triptychIsDark ? "border-white/20" : "border-stone-300"
            )}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentIndex}
                  initial={{ opacity: 0, scale: 1.03 }}
                  animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="absolute inset-0 overflow-hidden"
                  style={{
                    transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 30}%`
                  }}
                >
                  {currentSlide.objectFit === 'contain' && (
                    <img
                      src={currentSlide.url}
                      alt=""
                      aria-hidden="true"
                      className="w-full h-full object-cover blur-2xl opacity-40 scale-110 absolute inset-0 pointer-events-none select-none"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <img
                    src={currentSlide.url}
                    alt={currentSlide.title}
                    className={cn(
                      "w-full h-full select-none transition-all duration-300",
                      currentSlide.objectFit === 'contain' ? "object-contain relative z-1 p-2" : "object-cover"
                    )}
                    style={{
                      objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 25}%`
                    }}
                    referrerPolicy="no-referrer"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Right Side Look (Desktop/Tablet) */}
            {slides.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label="Focus next design"
                className={cn(
                  "hidden md:block md:col-span-3 relative aspect-[3/4] rounded-2xl overflow-hidden border bg-stone-900 cursor-pointer group/side transition-all",
                  triptychIsDark ? "border-white/10 hover:border-white/30" : "border-stone-200 hover:border-stone-400"
                )}
              >
                <img
                  src={slides[nextIdx].url}
                  alt={slides[nextIdx].title}
                  className="w-full h-full object-cover opacity-75 group-hover/side:opacity-100 group-hover/side:scale-105 transition-all duration-300"
                  style={{
                    objectPosition: `${slides[nextIdx].focalX ?? 50}% ${slides[nextIdx].focalY ?? 25}%`
                  }}
                  referrerPolicy="no-referrer"
                />
              </button>
            )}
          </div>

          {/* In-Flow Indicator Bar */}
          {slides.length > 1 && (
            <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Triptych slide indicators">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={currentIndex === idx}
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Jump to look ${idx + 1}`}
                  className={cn(
                    "h-2 rounded-full transition-all duration-200 cursor-pointer",
                    currentIndex === idx
                      ? "w-8"
                      : cn("w-2", triptychIsDark ? "bg-white/30 hover:bg-white/60" : "bg-stone-300 hover:bg-stone-500")
                  )}
                  style={currentIndex === idx ? { backgroundColor: primaryColor } : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------
  // STYLE 1E: Gallery Matte Framed Showcase (carousel-atelier-frame)
  // Left museum-mat framed artwork + thumbnail rail, right editorial copy
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-atelier-frame') {
    const atelierBg = isDark
      ? (isLightColor(widget.backgroundColor) ? '#151312' : widget.backgroundColor)
      : (widget.backgroundColor || '#F6F3EC');
    const atelierIsDark = isDark || !isLightColor(atelierBg);

    return (
      <section
        className="w-full py-12 sm:py-16 lg:py-24 px-4 sm:px-8 transition-colors duration-300 overflow-hidden"
        style={{ backgroundColor: atelierBg }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          {/* Left: Museum-Mat Framed Design Showcase */}
          <div className="lg:col-span-6 space-y-4">
            <div className={cn(
              "p-3 sm:p-4 rounded-3xl border shadow-xl transition-colors",
              atelierIsDark
                ? "bg-stone-900 border-stone-800"
                : "bg-white border-stone-200/90"
            )}>
              <div className="relative w-full aspect-square sm:aspect-[5/4] rounded-2xl overflow-hidden bg-stone-950">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentIndex}
                    initial={{ opacity: 0, scale: 1.02 }}
                    animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                    className="absolute inset-0 overflow-hidden"
                    style={{
                      transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 30}%`
                    }}
                  >
                    {currentSlide.objectFit === 'contain' && (
                      <img
                        src={currentSlide.url}
                        alt=""
                        aria-hidden="true"
                        className="w-full h-full object-cover blur-2xl opacity-35 scale-110 absolute inset-0 pointer-events-none select-none"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <img
                      src={currentSlide.url}
                      alt={currentSlide.title}
                      className={cn(
                        "w-full h-full select-none transition-all duration-300",
                        currentSlide.objectFit === 'contain' ? "object-contain relative z-1 p-3" : "object-cover"
                      )}
                      style={{
                        objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 25}%`
                      }}
                      referrerPolicy="no-referrer"
                    />
                  </motion.div>
                </AnimatePresence>

                {slides.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous artwork"
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all cursor-pointer"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next artwork"
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all cursor-pointer"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Thumbnail Selector Rail below the frame */}
            {slides.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                {slides.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Select artwork ${idx + 1}`}
                    className={cn(
                      "relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer bg-stone-900",
                      currentIndex === idx
                        ? "opacity-100 shadow-md"
                        : "opacity-55 hover:opacity-90 border-transparent"
                    )}
                    style={currentIndex === idx ? { borderColor: primaryColor } : undefined}
                  >
                    <img
                      src={s.url}
                      alt={`Artwork thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                      style={{ objectPosition: `${s.focalX ?? 50}% ${s.focalY ?? 25}%` }}
                      referrerPolicy="no-referrer"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Editorial Copy & CTA */}
          <div className="lg:col-span-6 space-y-5 text-left">
            <div className={cn(
              "flex items-center gap-2.5 text-xs font-medium tabular-nums",
              atelierIsDark ? "text-stone-400" : "text-stone-500"
            )}>
              <span>Original Artwork Edition</span>
              <span aria-hidden="true">·</span>
              <span>Plate {String(currentIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</span>
            </div>

            <h1 className={cn(
              "text-3xl sm:text-5xl xl:text-[3.35rem] font-heading font-black tracking-tight leading-[1.07] [text-wrap:balance]",
              atelierIsDark ? "text-stone-50" : "text-stone-950"
            )}>
              {widget.title || currentSlide.title}
            </h1>

            <p className={cn(
              "text-base sm:text-lg leading-relaxed max-w-xl",
              atelierIsDark ? "text-stone-300" : "text-stone-600"
            )}>
              {widget.subtitle || currentSlide.subtitle}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              {widget.buttonText && (
                <button
                  type="button"
                  onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                  className="px-8 py-4 rounded-xl font-black text-sm uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-all shadow-lg cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>{widget.buttonText}</span>
                  <ArrowRight size={16} />
                </button>
              )}

              {slides.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsPaused(!isPaused)}
                  className={cn(
                    "px-4 py-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap",
                    atelierIsDark
                      ? "bg-stone-900 border-stone-700 text-stone-200 hover:bg-stone-800"
                      : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
                  )}
                >
                  {isPaused ? <Play size={14} /> : <Pause size={14} />}
                  <span>{isPaused ? 'Resume Showcase' : 'Pause Showcase'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------
  // STYLE 1F: Wide Cinema Stage + Bottom Caption Dock (carousel-cinema-captionbar)
  // Full-width dramatic imagery with upper 70% completely clear for faces & shirt prints
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-cinema-captionbar') {
    return (
      <section
        className="relative w-full min-h-[580px] sm:min-h-[650px] lg:min-h-[720px] flex flex-col justify-end overflow-hidden bg-stone-950 text-white group"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Full-Width Unobstructed Photography Stage */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="absolute inset-0 overflow-hidden"
            style={{
              transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 25}%`
            }}
          >
            {currentSlide.objectFit === 'contain' && (
              <img
                src={currentSlide.url}
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover blur-2xl opacity-45 scale-110 pointer-events-none select-none absolute inset-0"
                referrerPolicy="no-referrer"
              />
            )}
            <img
              src={currentSlide.url}
              alt={currentSlide.title}
              className={cn(
                "w-full h-full select-none pointer-events-none transition-all duration-300",
                currentSlide.objectFit === 'contain' ? "object-contain relative z-1" : "object-cover"
              )}
              style={{
                objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 22}%`
              }}
              referrerPolicy="no-referrer"
            />
          </motion.div>
        </AnimatePresence>

        {/* Bottom-Only Measured Scrim — keeps faces & chest artwork in upper frame bright and clear */}
        <div className="absolute inset-x-0 bottom-0 h-[62%] sm:h-[52%] bg-gradient-to-t from-black/92 via-black/65 to-transparent pointer-events-none z-10" />

        {/* Left / Right Stage Arrows */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous slide"
              className="absolute left-3 sm:left-6 top-[40%] -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-85 hover:opacity-100 cursor-pointer shadow-lg"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next slide"
              className="absolute right-3 sm:right-6 top-[40%] -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-md transition-all opacity-85 hover:opacity-100 cursor-pointer shadow-lg"
            >
              <ChevronRight size={22} />
            </button>
          </>
        )}

        {/* Bottom Anchored Editorial Dock */}
        <div className="relative z-20 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pb-7 sm:pb-10 pt-24">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5 text-left">
              <motion.h1
                key={`title-${currentIndex}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="text-2xl sm:text-4xl lg:text-[2.85rem] font-heading font-black tracking-tight text-white leading-[1.08] drop-shadow-md [text-wrap:balance]"
              >
                {widget.title || currentSlide.title}
              </motion.h1>

              <motion.p
                key={`sub-${currentIndex}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.08 }}
                className="text-sm sm:text-base text-stone-200 max-w-xl leading-relaxed"
              >
                {widget.subtitle || currentSlide.subtitle}
              </motion.p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              {widget.buttonText && (
                <button
                  type="button"
                  onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                  className="px-7 sm:px-8 py-3.5 sm:py-4 rounded-xl font-black text-sm uppercase tracking-wider text-white hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-black/50 cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>{widget.buttonText}</span>
                  <ArrowRight size={16} />
                </button>
              )}

              {slides.length > 1 && (
                <div
                  className="flex items-center gap-2 bg-black/45 backdrop-blur-md border border-white/15 px-3.5 py-2.5 rounded-xl"
                  role="tablist"
                  aria-label="Hero slide indicators"
                >
                  {slides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={currentIndex === idx}
                      onClick={() => setCurrentIndex(idx)}
                      aria-label={`Jump to slide ${idx + 1}`}
                      className={cn(
                        "h-2 rounded-full transition-all duration-200 cursor-pointer",
                        currentIndex === idx
                          ? "w-7 bg-white"
                          : "w-2 bg-white/40 hover:bg-white/75"
                      )}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------
  // STYLE 2: Split Showcase Carousel with Filmstrip (carousel-split)
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-split') {
    const splitBg = isDark 
      ? (isLightColor(widget.backgroundColor) ? '#171514' : widget.backgroundColor)
      : (widget.backgroundColor || '#FAF8F0');
    const splitText = isDark
      ? (isLightColor(widget.backgroundColor) ? '#f5f5f4' : (widget.textColor || '#f5f5f4'))
      : (widget.textColor || '#254152');

    return (
      <div 
        className="py-16 sm:py-24 px-4 w-full relative overflow-hidden transition-colors duration-300"
        style={{ backgroundColor: splitBg, color: splitText }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-14 items-center relative z-10">
          {/* Left Column: Text & CTAs */}
          <div className="lg:col-span-6 space-y-6 text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-500/20 dark:border-amber-500/30 text-xs font-black uppercase tracking-wider">
              <Sparkles size={14} className="text-amber-600 dark:text-amber-400" />
              <span>Multi-Look Gallery • Slide {currentIndex + 1} of {slides.length}</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-black tracking-tight leading-tight text-gray-950 dark:text-stone-100">
              {widget.title || currentSlide.title}
            </h1>

            <p className="text-base sm:text-lg opacity-85 leading-relaxed text-gray-700 dark:text-stone-300">
              {widget.subtitle || currentSlide.subtitle}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              {widget.buttonText && (
                <button
                  onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                  className="px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider text-white shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>{widget.buttonText}</span>
                  <ArrowRight size={16} />
                </button>
              )}

              {/* Cycle Controls */}
              <div className="flex items-center gap-2 bg-white/80 dark:bg-stone-900/90 backdrop-blur-sm border border-black/10 dark:border-stone-700 rounded-2xl p-1.5 shadow-sm">
                <button
                  onClick={handlePrev}
                  className="p-2 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer text-stone-800 dark:text-stone-200"
                  title="Previous image"
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="text-xs font-mono font-black px-2 text-stone-800 dark:text-stone-200">
                  0{currentIndex + 1} / 0{slides.length}
                </span>
                <button
                  onClick={handleNext}
                  className="p-2 hover:bg-black/5 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer text-stone-800 dark:text-stone-200"
                  title="Next image"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            {/* Thumbnail Filmstrip */}
            <div className="pt-4 flex items-center gap-3 overflow-x-auto pb-2 scrollbar-none">
              {slides.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  className={cn(
                    "relative w-16 h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 bg-stone-100 dark:bg-stone-800",
                    currentIndex === idx 
                      ? "border-amber-500 scale-105 shadow-md ring-2 ring-amber-500/20" 
                      : "border-gray-200/80 dark:border-stone-700 opacity-60 hover:opacity-100"
                  )}
                >
                  <img src={s.url} alt={`Thumb ${idx}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  {currentIndex === idx && (
                    <div className="absolute inset-0 bg-amber-500/10" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Dynamic Cycling Card */}
          <div className="lg:col-span-6 relative flex justify-center">
            <div className="relative w-full max-w-lg aspect-square sm:aspect-[4/3] rounded-[2.5rem] overflow-hidden shadow-2xl border-4 border-white dark:border-stone-700 bg-stone-900">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentIndex}
                  initial={{ opacity: 0, x: 40, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: currentSlide.zoom || 1 }}
                  exit={{ opacity: 0, x: -40, scale: 0.95 }}
                  transition={{ duration: 0.5, ease: 'easeInOut' }}
                  className="w-full h-full relative overflow-hidden"
                  style={{
                    transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
                  }}
                >
                  {currentSlide.objectFit === 'contain' && (
                    <img
                      src={currentSlide.url}
                      alt=""
                      aria-hidden="true"
                      className="w-full h-full object-cover blur-xl opacity-35 scale-110 absolute inset-0 pointer-events-none select-none"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <img
                    src={currentSlide.url}
                    alt="Hero Showcase Slide"
                    className={cn(
                      "w-full h-full transition-all duration-300 select-none",
                      currentSlide.objectFit === 'contain' ? "object-contain relative z-1 p-2" : "object-cover"
                    )}
                    style={{
                      objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
                    }}
                    referrerPolicy="no-referrer"
                  />
                </motion.div>
              </AnimatePresence>

              {/* Floating Slide Details Chip */}
              <div className="absolute bottom-4 inset-x-4 p-4 rounded-2xl bg-black/60 dark:bg-stone-950/85 backdrop-blur-md border border-white/20 dark:border-stone-700/80 text-white flex items-center justify-between gap-4">
                <div className="truncate">
                  <p className="text-xs font-black uppercase tracking-wider text-amber-300 truncate">
                    {currentSlide.title}
                  </p>
                  <p className="text-[11px] text-stone-300 truncate mt-0.5">
                    {currentSlide.subtitle}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {slides.map((_, i) => (
                    <div
                      key={i}
                      className={cn(
                        "w-2 h-2 rounded-full transition-all",
                        currentIndex === i ? "bg-amber-400 w-4" : "bg-white/40 dark:bg-stone-600"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // STYLE 3: 3D Floating Multi-Image Deck (carousel-cards-deck)
  // -------------------------------------------------------------
  if (layoutStyle === 'carousel-cards-deck') {
    const prevIdx = (currentIndex - 1 + slides.length) % slides.length;
    const nextIdx = (currentIndex + 1) % slides.length;

    const deckBg = isDark 
      ? (isLightColor(widget.backgroundColor) ? '#0c0a09' : widget.backgroundColor)
      : (widget.backgroundColor || '#0F172A');
    const deckText = isDark ? '#f8fafc' : (widget.textColor || '#FFFFFF');

    return (
      <div 
        className="py-20 sm:py-28 px-4 w-full relative overflow-hidden text-center transition-colors duration-300"
        style={{ backgroundColor: deckBg, color: deckText }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Ambient background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto space-y-4 relative z-10 mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 dark:bg-stone-800/80 text-white dark:text-stone-200 border border-white/15 dark:border-stone-700 text-xs font-black uppercase tracking-wider backdrop-blur-md">
            <Layers size={14} className="text-cyan-400" />
            <span>Interactive Multi-Image Stack • {currentIndex + 1} / {slides.length}</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-heading font-black tracking-tight text-white leading-tight">
            {widget.title || currentSlide.title}
          </h1>

          <p className="text-base sm:text-lg text-stone-300 max-w-2xl mx-auto leading-relaxed">
            {widget.subtitle || currentSlide.subtitle}
          </p>
        </div>

        {/* 3D Stack Stage */}
        <div className="relative max-w-5xl mx-auto h-72 sm:h-96 flex items-center justify-center mb-8">
          {/* Left Preview Card */}
          {slides.length > 1 && (
            <div 
              onClick={handlePrev}
              className="absolute left-2 sm:left-12 w-48 sm:w-72 h-56 sm:h-80 rounded-3xl overflow-hidden shadow-xl -rotate-6 scale-85 opacity-50 hover:opacity-80 transition-all duration-300 cursor-pointer border-2 border-white/20 dark:border-stone-700/60 z-10 bg-stone-900"
            >
              <img src={slides[prevIdx].url} alt="Previous Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              <div className="absolute inset-0 bg-black/40" />
            </div>
          )}

          {/* Center Main Card */}
          <div className="relative w-64 sm:w-96 h-64 sm:h-96 rounded-3xl overflow-hidden shadow-2xl border-4 border-white/80 dark:border-stone-700 z-20 transition-all duration-500 bg-stone-900">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentIndex}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ duration: 0.4 }}
                className="w-full h-full relative overflow-hidden"
                style={{
                  transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
                }}
              >
                {currentSlide.objectFit === 'contain' && (
                  <img
                    src={currentSlide.url}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-full object-cover blur-xl opacity-35 scale-110 absolute inset-0 pointer-events-none select-none"
                    referrerPolicy="no-referrer"
                  />
                )}
                <img
                  src={currentSlide.url}
                  alt="Active Deck Slide"
                  className={cn(
                    "w-full h-full transition-all duration-300 select-none",
                    currentSlide.objectFit === 'contain' ? "object-contain relative z-1 p-2" : "object-cover"
                  )}
                  style={{
                    objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
                  }}
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            <div className="absolute bottom-4 inset-x-4 text-left text-white">
              <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold">Featured Look</span>
              <p className="font-heading font-black text-sm sm:text-base leading-snug">{currentSlide.title}</p>
            </div>
          </div>

          {/* Right Preview Card */}
          {slides.length > 1 && (
            <div 
              onClick={handleNext}
              className="absolute right-2 sm:right-12 w-48 sm:w-72 h-56 sm:h-80 rounded-3xl overflow-hidden shadow-xl rotate-6 scale-85 opacity-50 hover:opacity-80 transition-all duration-300 cursor-pointer border-2 border-white/20 dark:border-stone-700/60 z-10 bg-stone-900"
            >
              <img src={slides[nextIdx].url} alt="Next Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              <div className="absolute inset-0 bg-black/40" />
            </div>
          )}
        </div>

        {/* Buttons & Indicators */}
        <div className="relative z-20 flex flex-col sm:flex-row items-center justify-center gap-4">
          {widget.buttonText && (
            <button
              onClick={() => onNavigate(widget.buttonLink || 'catalog')}
              className="px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider text-slate-950 bg-cyan-400 hover:bg-cyan-300 transition-all shadow-lg cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              {widget.buttonText}
            </button>
          )}

          <div className="flex items-center gap-2 bg-white/10 dark:bg-stone-900/80 backdrop-blur-md px-3 py-2 rounded-2xl border border-white/15 dark:border-stone-700">
            <button onClick={handlePrev} className="p-1.5 text-white/70 hover:text-white cursor-pointer" aria-label="Previous">
              <ChevronLeft size={18} />
            </button>
            <div className="flex items-center gap-1.5 px-2">
              {slides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentIndex(i)}
                  className={cn(
                    "h-2 rounded-full transition-all cursor-pointer",
                    currentIndex === i ? "w-6 bg-cyan-400" : "w-2 bg-white/30 hover:bg-white/60"
                  )}
                />
              ))}
            </div>
            <button onClick={handleNext} className="p-1.5 text-white/70 hover:text-white cursor-pointer" aria-label="Next">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // STYLE 4: Ambient Spotlight Crossfade Hero (carousel-crossfade-glow)
  // -------------------------------------------------------------
  const crossfadeBg = isDark 
    ? (isLightColor(widget.backgroundColor) ? '#171514' : widget.backgroundColor)
    : (widget.backgroundColor || '#FAF8F5');
  const crossfadeText = isDark
    ? (isLightColor(widget.backgroundColor) ? '#f5f5f4' : (widget.textColor || '#f5f5f4'))
    : (widget.textColor || '#1C1917');

  return (
    <div 
      className="py-20 sm:py-28 px-4 w-full relative overflow-hidden transition-colors duration-300"
      style={{ backgroundColor: crossfadeBg, color: crossfadeText }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-8 items-center relative z-10">
        <div className="lg:col-span-7 space-y-6 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 dark:bg-stone-800 text-white dark:text-stone-200 text-xs font-black uppercase tracking-wider shadow border border-transparent dark:border-stone-700">
            <Sparkles size={13} className="text-amber-400 animate-spin-slow" />
            <span>Cycling Showcase • {currentIndex + 1} of {slides.length}</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-heading font-black tracking-tight leading-tight text-gray-950 dark:text-stone-100">
            {widget.title || currentSlide.title}
          </h1>

          <p className="text-base sm:text-lg opacity-85 leading-relaxed max-w-xl text-gray-700 dark:text-stone-300">
            {widget.subtitle || currentSlide.subtitle}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            {widget.buttonText && (
              <button
                onClick={() => onNavigate(widget.buttonLink || 'catalog')}
                className="px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider text-white shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
                style={{ backgroundColor: primaryColor }}
              >
                <span>{widget.buttonText}</span>
                <ArrowRight size={16} />
              </button>
            )}

            <button
              onClick={() => setIsPaused(!isPaused)}
              className="px-4 py-3 rounded-2xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-gray-50 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
              title={isPaused ? "Resume auto-cycling" : "Pause auto-cycling"}
            >
              {isPaused ? <Play size={14} /> : <Pause size={14} />}
              <span>{isPaused ? 'Resume' : 'Pause'}</span>
            </button>
          </div>

          {/* Progress bar */}
          <div className="w-full max-w-md h-1.5 bg-gray-200 dark:bg-stone-800 rounded-full overflow-hidden mt-4">
            <motion.div
              key={currentIndex}
              initial={{ width: '0%' }}
              animate={{ width: isPaused ? '100%' : '100%' }}
              transition={{ duration: cycleInterval / 1000, ease: 'linear' }}
              className="h-full bg-amber-500"
            />
          </div>
        </div>

        <div className="lg:col-span-5 relative flex justify-center">
          <div className="relative w-full max-w-md aspect-[4/5] rounded-[3rem] overflow-hidden shadow-2xl border-4 border-white dark:border-stone-700 bg-stone-900 group/img">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentIndex}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: currentSlide.zoom || 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.6 }}
                className="w-full h-full relative overflow-hidden"
                style={{
                  transformOrigin: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
                }}
              >
                {currentSlide.objectFit === 'contain' && (
                  <img
                    src={currentSlide.url}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-full object-cover blur-xl opacity-35 scale-110 absolute inset-0 pointer-events-none select-none"
                    referrerPolicy="no-referrer"
                  />
                )}
                <img
                  src={currentSlide.url}
                  alt="Crossfade Hero"
                  className={cn(
                    "w-full h-full transition-all duration-300 select-none",
                    currentSlide.objectFit === 'contain' ? "object-contain relative z-1 p-2" : "object-cover"
                  )}
                  style={{
                    objectPosition: `${currentSlide.focalX ?? 50}% ${currentSlide.focalY ?? 50}%`
                  }}
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            </AnimatePresence>

            {/* Ambient vignette */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

            <div className="absolute bottom-6 inset-x-6 text-white space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold">
                Look {currentIndex + 1}
              </span>
              <h3 className="font-heading font-black text-lg text-white">{currentSlide.title}</h3>
              <p className="text-xs text-stone-300">{currentSlide.subtitle}</p>
            </div>

            {/* Prev/Next overlay controls */}
            <button
              onClick={handlePrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/40 hover:bg-black/80 text-white backdrop-blur-md transition-all cursor-pointer"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={handleNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/40 hover:bg-black/80 text-white backdrop-blur-md transition-all cursor-pointer"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
