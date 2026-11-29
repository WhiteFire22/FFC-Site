import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  ChevronLeft, 
  ChevronRight, 
  Maximize2, 
  Minimize2,
  Sparkles,
  Layers,
  Move
} from 'lucide-react';
import { getHighResImageUrl } from '../utils/variantUtils';
import { cn } from '../lib/utils';

export interface ProductImageLightboxProps {
  isOpen: boolean;
  images: string[];
  initialIndex?: number;
  productName?: string;
  selectedColor?: string;
  onClose: () => void;
  onIndexChange?: (newIndex: number) => void;
}

export default function ProductImageLightbox({
  isOpen,
  images = [],
  initialIndex = 0,
  productName = 'Fantasy Forge Shirt',
  selectedColor,
  onClose,
  onIndexChange
}: ProductImageLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showThumbnails, setShowThumbnails] = useState(true);
  const [isMaximized, setIsMaximized] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const lastTouchDistRef = useRef<number | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapTimeRef = useRef<number>(0);

  // Sync initialIndex when lightbox opens or props update
  useEffect(() => {
    if (isOpen) {
      const validIndex = Math.max(0, Math.min(initialIndex, images.length - 1));
      setCurrentIndex(validIndex);
      resetTransform();
    }
  }, [isOpen, initialIndex, images.length]);

  // Lock body scroll while open
  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  const resetTransform = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleNext = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentIndex(prev => {
      const next = (prev + 1) % images.length;
      if (onIndexChange) onIndexChange(next);
      return next;
    });
    resetTransform();
  }, [images.length, onIndexChange, resetTransform]);

  const handlePrev = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentIndex(prev => {
      const next = (prev - 1 + images.length) % images.length;
      if (onIndexChange) onIndexChange(next);
      return next;
    });
    resetTransform();
  }, [images.length, onIndexChange, resetTransform]);

  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(Number((prev + 0.5).toFixed(1)), 4));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => {
      const next = Math.max(Number((prev - 0.5).toFixed(1)), 1);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const setPresetZoom = useCallback((level: number) => {
    setZoom(level);
    if (level === 1) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === '+' || e.key === '=') {
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        handleZoomOut();
      } else if (e.key === '0' || e.key.toLowerCase() === 'r') {
        resetTransform();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleNext, handlePrev, handleZoomIn, handleZoomOut, resetTransform]);

  // Double-click or double-tap to toggle zoom
  const handleDoubleAction = useCallback((clientX: number, clientY: number) => {
    if (zoom > 1) {
      resetTransform();
    } else {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const offsetX = clientX - (rect.left + rect.width / 2);
        const offsetY = clientY - (rect.top + rect.height / 2);
        // Pan towards the clicked point
        setPan({ x: -offsetX * 0.7, y: -offsetY * 0.7 });
      }
      setZoom(2.5);
    }
  }, [zoom, resetTransform]);

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      e.preventDefault();
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && zoom > 1) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch handlers for mobile swipe & pinch-to-zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const now = Date.now();
      const touch = e.touches[0];
      if (now - lastTapTimeRef.current < 300) {
        // Double-tap
        handleDoubleAction(touch.clientX, touch.clientY);
        lastTapTimeRef.current = 0;
        return;
      }
      lastTapTimeRef.current = now;

      touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
      if (zoom > 1) {
        setIsDragging(true);
        setDragStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
      }
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      lastTouchDistRef.current = dist;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDragging && zoom > 1) {
      const touch = e.touches[0];
      setPan({
        x: touch.clientX - dragStart.x,
        y: touch.clientY - dragStart.y
      });
    } else if (e.touches.length === 2 && lastTouchDistRef.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const delta = dist - lastTouchDistRef.current;
      setZoom(prev => {
        const next = Math.max(1, Math.min(4, prev + delta * 0.008));
        return Number(next.toFixed(2));
      });
      lastTouchDistRef.current = dist;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (zoom === 1 && touchStartPosRef.current && e.changedTouches.length === 1) {
      const touch = e.changedTouches[0];
      const deltaX = touch.clientX - touchStartPosRef.current.x;
      const deltaY = touch.clientY - touchStartPosRef.current.y;
      
      // Horizontal swipe detected (threshold 50px, mostly horizontal)
      if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
        if (deltaX < 0) {
          handleNext();
        } else {
          handlePrev();
        }
      }
    }

    setIsDragging(false);
    lastTouchDistRef.current = null;
    touchStartPosRef.current = null;
  };

  // Wheel zoom handler
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      handleZoomIn();
    } else {
      handleZoomOut();
    }
  };

  const rawActiveImage = images[currentIndex] || images[0] || '';
  const highResActiveImage = getHighResImageUrl(rawActiveImage);

  if (!isOpen || images.length === 0) return null;

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-[200] flex flex-col justify-between bg-stone-950/95 backdrop-blur-xl text-stone-100 select-none overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label={`Enlarged image preview for ${productName}`}
      >
        {/* Top Header Bar */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-20 flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-stone-900/80 border-b border-stone-800/80 backdrop-blur-md"
        >
          {/* Title and metadata */}
          <div className="flex items-center gap-3 max-w-[50%] sm:max-w-[65%]">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-400">
              <Sparkles size={16} />
            </div>
            <div className="truncate">
              <h3 className="text-sm sm:text-base font-bold text-stone-100 font-heading truncate">
                {productName}
              </h3>
              <div className="flex items-center gap-2 text-xs text-stone-400">
                <span>View {currentIndex + 1} of {images.length}</span>
                {selectedColor && (
                  <>
                    <span className="w-1 h-1 rounded-full bg-stone-600" />
                    <span className="text-amber-400 font-medium">{selectedColor}</span>
                  </>
                )}
                <span className="hidden md:inline-flex text-[11px] text-stone-500 ml-2">
                  (Double-click or pinch to zoom)
                </span>
              </div>
            </div>
          </div>

          {/* Controls Bar: Zoom controls, presets, thumbnails toggle, close button */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Quick Zoom Presets (Desktop) */}
            <div className="hidden lg:flex items-center gap-1 bg-stone-800/80 p-1 rounded-xl border border-stone-700/60 text-xs">
              {[
                { label: 'Fit', val: 1 },
                { label: '1.5x', val: 1.5 },
                { label: '2.5x', val: 2.5 },
                { label: '4x', val: 4 }
              ].map(preset => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPresetZoom(preset.val)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer",
                    zoom === preset.val
                      ? "bg-amber-500 text-stone-950 font-bold shadow-sm"
                      : "text-stone-300 hover:text-white hover:bg-stone-700/60"
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Zoom In / Out Buttons */}
            <div className="flex items-center bg-stone-800/80 rounded-xl border border-stone-700/60 p-0.5">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="p-2 text-stone-300 hover:text-white hover:bg-stone-700/60 rounded-lg disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-colors"
                title="Zoom Out (-)"
              >
                <ZoomOut size={16} />
              </button>

              <span className="px-2 text-xs font-mono font-bold text-amber-400 min-w-[42px] text-center">
                {Math.round(zoom * 100)}%
              </span>

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 4}
                aria-label="Zoom in"
                className="p-2 text-stone-300 hover:text-white hover:bg-stone-700/60 rounded-lg disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-colors"
                title="Zoom In (+)"
              >
                <ZoomIn size={16} />
              </button>
            </div>

            {/* Reset Zoom */}
            {zoom > 1 && (
              <button
                type="button"
                onClick={resetTransform}
                className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-800/80 border border-stone-700/60 text-xs text-stone-300 hover:text-white hover:bg-stone-700/60 cursor-pointer transition-colors"
                title="Reset zoom to 100% (R or 0)"
              >
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
            )}

            {/* Thumbnails toggle */}
            {images.length > 1 && (
              <button
                type="button"
                onClick={() => setShowThumbnails(!showThumbnails)}
                className={cn(
                  "p-2 rounded-xl border transition-colors cursor-pointer",
                  showThumbnails 
                    ? "bg-amber-500/20 border-amber-500/40 text-amber-400" 
                    : "bg-stone-800/80 border-stone-700/60 text-stone-400 hover:text-white"
                )}
                title={showThumbnails ? "Hide thumbnail strip" : "Show thumbnail strip"}
                aria-label="Toggle thumbnails"
              >
                <Layers size={18} />
              </button>
            )}

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 sm:p-2.5 rounded-xl bg-stone-800 hover:bg-rose-900/40 hover:text-rose-400 border border-stone-700/80 text-stone-200 transition-all cursor-pointer hover:scale-105 active:scale-95 shadow-md ml-1"
              aria-label="Close enlarged image view"
              title="Close (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </motion.div>

        {/* Central Image Canvas Area */}
        <div 
          ref={containerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onWheel={handleWheel}
          onDoubleClick={(e) => handleDoubleAction(e.clientX, e.clientY)}
          className={cn(
            "relative flex-1 flex items-center justify-center p-4 overflow-hidden select-none",
            zoom > 1 
              ? (isDragging ? "cursor-grabbing" : "cursor-grab") 
              : "cursor-zoom-in"
          )}
        >
          {/* Previous image button */}
          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-stone-900/80 hover:bg-stone-800 text-stone-200 hover:text-amber-400 border border-stone-700/80 shadow-2xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 backdrop-blur-md cursor-pointer"
              title="Previous Angle (Left Arrow)"
              aria-label="Previous image"
            >
              <ChevronLeft size={24} />
            </button>
          )}

          {/* Active Image with smooth Pan/Zoom transform */}
          <div 
            className="w-full h-full flex items-center justify-center"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoom})`,
              transition: isDragging ? 'none' : 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <img
              ref={imageRef}
              src={highResActiveImage}
              alt={`${productName} - View ${currentIndex + 1}`}
              className="max-w-[92vw] max-h-[75vh] object-contain drop-shadow-2xl pointer-events-none select-none rounded-lg"
              draggable={false}
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Next image button */}
          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-stone-900/80 hover:bg-stone-800 text-stone-200 hover:text-amber-400 border border-stone-700/80 shadow-2xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 backdrop-blur-md cursor-pointer"
              title="Next Angle (Right Arrow)"
              aria-label="Next image"
            >
              <ChevronRight size={24} />
            </button>
          )}

          {/* Zoom Instruction Floating Pill */}
          {zoom > 1 && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-stone-900/90 border border-stone-700/80 text-stone-300 text-xs font-medium flex items-center gap-1.5 shadow-xl backdrop-blur-md">
              <Move size={12} className="text-amber-400" />
              <span>Click &amp; drag to pan • Double-click to reset</span>
            </div>
          )}
        </div>

        {/* Bottom Filmstrip Thumbnails Tray */}
        <AnimatePresence>
          {showThumbnails && images.length > 1 && (
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              className="relative z-20 px-4 py-3 bg-stone-900/80 border-t border-stone-800/80 backdrop-blur-md"
            >
              <div className="flex items-center justify-center gap-2.5 overflow-x-auto scrollbar-none py-1 max-w-full">
                {images.map((imgUrl, idx) => {
                  const isActive = idx === currentIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        if (onIndexChange) onIndexChange(idx);
                        resetTransform();
                      }}
                      className={cn(
                        "relative shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-white p-1",
                        isActive
                          ? "border-amber-500 ring-2 ring-amber-500/40 scale-105 shadow-lg"
                          : "border-stone-700/60 opacity-60 hover:opacity-100 hover:border-stone-500"
                      )}
                      title={`Jump to angle ${idx + 1}`}
                      aria-label={`Jump to image ${idx + 1}`}
                    >
                      <img 
                        src={getHighResImageUrl(imgUrl)} 
                        alt={`Angle thumbnail ${idx + 1}`}
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                      {isActive && (
                        <div className="absolute bottom-0 inset-x-0 bg-amber-500 text-stone-950 font-bold text-[8px] py-0.2 text-center">
                          ACTIVE
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatePresence>
  );
}
