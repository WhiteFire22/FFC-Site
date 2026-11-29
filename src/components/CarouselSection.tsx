import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

export interface CarouselSlide {
  imageUrl: string;
  title?: string;
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  focalX?: number; // 0 to 100 (%)
  focalY?: number; // 0 to 100 (%)
  zoom?: number;   // 0.8 to 2.0
  objectFit?: 'cover' | 'contain';
  objectPosition?: string;
}

export interface CarouselSectionProps {
  title?: string;
  subtitle?: string;
  slides: CarouselSlide[];
  onCtaClick: (link: string) => void;
  primaryColor?: string;
  key?: any;
}

export default function CarouselSection({
  title,
  subtitle,
  slides = [],
  onCtaClick,
  primaryColor = '#75BDD0'
}: CarouselSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);

  // Touch swipe gesture refs
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const touchEndY = useRef<number | null>(null);
  const minSwipeDistance = 45; // Minimum distance in pixels required for a swipe

  const handleNext = useCallback(() => {
    if (slides.length <= 1) return;
    setDirection(1);
    setActiveIndex(prev => (prev + 1) % slides.length);
  }, [slides.length]);

  const handlePrev = useCallback(() => {
    if (slides.length <= 1) return;
    setDirection(-1);
    setActiveIndex(prev => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const goToSlide = useCallback((index: number) => {
    if (index === activeIndex) return;
    setDirection(index > activeIndex ? 1 : -1);
    setActiveIndex(index);
  }, [activeIndex]);

  // Auto-advance slides periodically when not hovered or touched
  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const interval = setInterval(() => {
      handleNext();
    }, 6000);
    return () => clearInterval(interval);
  }, [slides.length, isPaused, handleNext]);

  // Touch event handlers for mobile swipe navigation
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    setIsPaused(true);
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    touchEndX.current = e.touches[0].clientX;
    touchEndY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    touchEndX.current = e.touches[0].clientX;
    touchEndY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = () => {
    setIsPaused(false);
    if (touchStartX.current === null || touchEndX.current === null) return;

    const deltaX = touchStartX.current - touchEndX.current;
    const deltaY = (touchStartY.current ?? 0) - (touchEndY.current ?? 0);

    // Verify horizontal movement exceeds vertical movement to prevent hijacking vertical scroll
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > minSwipeDistance) {
      if (deltaX > 0) {
        // Swiped Left -> Navigate to next slide
        handleNext();
      } else {
        // Swiped Right -> Navigate to previous slide
        handlePrev();
      }
    }

    // Reset touch coordinates
    touchStartX.current = null;
    touchStartY.current = null;
    touchEndX.current = null;
    touchEndY.current = null;
  };

  const handleTouchCancel = () => {
    setIsPaused(false);
    touchStartX.current = null;
    touchStartY.current = null;
    touchEndX.current = null;
    touchEndY.current = null;
  };

  if (slides.length === 0) {
    return (
      <div className="py-12 bg-white text-center text-xs text-gray-400">
        Carousel configured with no slides
      </div>
    );
  }

  const activeSlide = slides[activeIndex];

  // Slide animation variants depending on swipe/navigation direction
  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 60 : -60,
      opacity: 0
    }),
    center: {
      x: 0,
      opacity: 1
    },
    exit: (dir: number) => ({
      x: dir > 0 ? -60 : 60,
      opacity: 0
    })
  };

  return (
    <section 
      id="carousel-section"
      aria-label={title || "Featured Carousel"}
      className="bg-white dark:bg-stone-900 py-16 px-4 transition-colors duration-300 animate-fadeIn"
    >
      <div className="max-w-7xl mx-auto">
        {(title || subtitle) && (
          <div className="text-center mb-10">
            {title && (
              <h2 className="text-3xl sm:text-4xl font-heading font-black mb-3 text-gray-900 dark:text-stone-100">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-gray-500 dark:text-stone-400 text-base sm:text-lg max-w-xl mx-auto">
                {subtitle}
              </p>
            )}
          </div>
        )}

        {/* Main Slider Container with Touch Swipe Support */}
        <div
          id="carousel-slider-container"
          role="region"
          aria-roledescription="carousel"
          aria-label="Interactive Slide Showcase"
          className="relative rounded-[2rem] sm:rounded-[2.5rem] overflow-hidden min-h-[440px] sm:min-h-[500px] flex items-center bg-gray-950 text-white shadow-2xl max-w-5xl mx-auto touch-pan-y select-none group"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Slide Transition Surface */}
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activeIndex}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="absolute inset-0 w-full h-full"
            >
              {/* Slide Background Image with Framing Adjustments */}
              <div 
                className="absolute inset-0 w-full h-full overflow-hidden"
                style={{
                  transformOrigin: `${activeSlide.focalX ?? 50}% ${activeSlide.focalY ?? 50}%`,
                  transform: activeSlide.zoom && activeSlide.zoom !== 1 ? `scale(${activeSlide.zoom})` : undefined
                }}
              >
                {/* Ambient blur backdrop for contain mode to eliminate empty black bars */}
                {activeSlide.objectFit === 'contain' && (
                  <img
                    src={activeSlide.imageUrl}
                    className="w-full h-full object-cover blur-2xl opacity-40 scale-110 pointer-events-none select-none absolute inset-0"
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                  />
                )}
                <img
                  src={activeSlide.imageUrl}
                  className={cn(
                    "w-full h-full z-0 absolute select-none transition-all duration-300",
                    activeSlide.objectFit === 'contain' ? "object-contain relative z-1" : "object-cover"
                  )}
                  style={{
                    objectPosition: activeSlide.objectPosition || `${activeSlide.focalX ?? 50}% ${activeSlide.focalY ?? 50}%`
                  }}
                  alt={activeSlide.title || "Slide image"}
                  referrerPolicy="no-referrer"
                  draggable={false}
                />
              </div>

              {/* Full-bleed subtle backdrop scrim for contrast */}
              <div className="absolute inset-0 bg-black/35 z-10 pointer-events-none" />

              {/* Subtle bottom-up black gradient scrim across the slide */}
              <div className="absolute inset-x-0 bottom-0 h-4/5 bg-gradient-to-t from-black/95 via-black/60 via-45% to-transparent z-15 pointer-events-none" />

              {/* Title, Subtitle, and CTA Button Overlay with Subtle Black Gradient Background */}
              <div className="relative z-20 h-full w-full flex flex-col justify-end p-5 sm:p-10 md:p-14 text-left">
                {(activeSlide.title || activeSlide.subtitle || activeSlide.buttonText) && (
                  <div className="w-full max-w-2xl bg-gradient-to-t from-black/85 via-black/55 to-black/30 backdrop-blur-sm rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-white/10 shadow-2xl space-y-3 sm:space-y-4">
                    {activeSlide.title && (
                      <h3 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-heading font-black tracking-tight text-white leading-tight drop-shadow-md">
                        {activeSlide.title}
                      </h3>
                    )}

                    {activeSlide.subtitle && (
                      <p className="text-xs sm:text-sm md:text-base lg:text-lg text-stone-200 opacity-95 leading-relaxed drop-shadow font-medium">
                        {activeSlide.subtitle}
                      </p>
                    )}

                    {activeSlide.buttonText && (
                      <div className="pt-1 sm:pt-2">
                        <button
                          id={`carousel-slide-cta-${activeIndex}`}
                          type="button"
                          onClick={() => onCtaClick(activeSlide.buttonLink || 'catalog')}
                          className="text-white px-5 sm:px-7 py-2.5 sm:py-3.5 rounded-xl font-black text-xs uppercase hover:scale-105 active:scale-95 transition-all max-w-fit shadow-xl shadow-black/30 flex items-center gap-2 cursor-pointer"
                          style={{ backgroundColor: primaryColor }}
                        >
                          <span>{activeSlide.buttonText}</span>
                          <ChevronRight size={14} className="stroke-[3]" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Previous Arrow Button (Minimum 44px touch target) */}
          {slides.length > 1 && (
            <button
              id="carousel-prev-btn"
              type="button"
              onClick={handlePrev}
              aria-label="Previous Slide"
              className="absolute left-2 sm:left-4 z-30 w-11 h-11 rounded-full bg-black/40 hover:bg-black/65 active:scale-90 transition-all flex items-center justify-center text-white backdrop-blur-md border border-white/15 shadow-xl cursor-pointer select-none"
            >
              <ChevronLeft size={22} className="stroke-[2.5]" />
            </button>
          )}

          {/* Next Arrow Button (Minimum 44px touch target) */}
          {slides.length > 1 && (
            <button
              id="carousel-next-btn"
              type="button"
              onClick={handleNext}
              aria-label="Next Slide"
              className="absolute right-2 sm:right-4 z-30 w-11 h-11 rounded-full bg-black/40 hover:bg-black/65 active:scale-90 transition-all flex items-center justify-center text-white backdrop-blur-md border border-white/15 shadow-xl cursor-pointer select-none"
            >
              <ChevronRight size={22} className="stroke-[2.5]" />
            </button>
          )}

          {/* Navigation Dots Indicator */}
          {slides.length > 1 && (
            <div 
              id="carousel-dots-nav"
              role="tablist"
              aria-label="Carousel slide dots"
              className="absolute bottom-3 sm:bottom-4 inset-x-0 flex justify-center items-center gap-2 z-30 pointer-events-auto"
            >
              {slides.map((_, sI) => {
                const isActive = sI === activeIndex;
                return (
                  <button
                    key={sI}
                    id={`carousel-dot-${sI}`}
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Go to slide ${sI + 1} of ${slides.length}`}
                    onClick={() => goToSlide(sI)}
                    className={`transition-all duration-300 rounded-full cursor-pointer h-2.5 ${
                      isActive 
                        ? "w-8 bg-white shadow-lg" 
                        : "w-2.5 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                );
              })}
            </div>
          )}

          {/* Subtle mobile swipe indicator badge */}
          {slides.length > 1 && (
            <div className="absolute top-4 right-4 z-30 sm:hidden bg-black/40 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-full text-[10px] font-bold text-white/80 pointer-events-none">
              {activeIndex + 1} / {slides.length} • Swipe
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
