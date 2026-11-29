import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Sparkles } from 'lucide-react';

interface SketchCompareSliderProps {
  sketchUrl: string;
  productPrintUrl: string;
  sketchLabel?: string;
  printLabel?: string;
  className?: string;
}

export const SketchCompareSlider: React.FC<SketchCompareSliderProps> = ({
  sketchUrl,
  productPrintUrl,
  sketchLabel = 'Original Kid Sketch ✏️',
  printLabel = 'Printify Printed Product 👕',
  className = ''
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback(
    (clientX: number) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = clientX - rect.left;
      let position = (x / rect.width) * 100;
      if (position < 0) position = 0;
      if (position > 100) position = 100;
      setSliderPosition(position);
    },
    []
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isDragging) return;
      handleMove(e.touches[0].clientX);
    },
    [isDragging, handleMove]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      handleMove(e.clientX);
    },
    [isDragging, handleMove]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove]);

  return (
    <div className={`space-y-2 select-none ${className}`}>
      <div className="flex items-center justify-between text-[11px] font-mono font-bold text-stone-500 dark:text-stone-400">
        <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-900/50">
          {sketchLabel}
        </span>
        <span className="text-[10px] text-stone-400 font-sans italic hidden sm:inline">
          Drag slider to compare
        </span>
        <span className="flex items-center gap-1 text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-900/50">
          {printLabel}
        </span>
      </div>

      <div
        ref={containerRef}
        onMouseDown={(e) => {
          setIsDragging(true);
          handleMove(e.clientX);
        }}
        onTouchStart={(e) => {
          setIsDragging(true);
          handleMove(e.touches[0].clientX);
        }}
        className="relative w-full aspect-square sm:aspect-[4/3] rounded-2xl overflow-hidden cursor-ew-resize border-2 border-stone-200 dark:border-stone-800 shadow-lg bg-stone-100 dark:bg-stone-900"
      >
        {/* Right Background: Printed Product */}
        <img
          src={productPrintUrl}
          alt={printLabel}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        {/* Left Layer: Original Kid Sketch clipped by slider percentage */}
        <div
          className="absolute inset-0 overflow-hidden pointer-events-none border-r-2 border-amber-400 dark:border-amber-500"
          style={{ width: `${sliderPosition}%` }}
        >
          <img
            src={sketchUrl}
            alt={sketchLabel}
            className="absolute inset-0 w-full h-full object-cover max-w-none"
            style={{
              width: containerRef.current ? `${containerRef.current.offsetWidth}px` : '100%',
              height: containerRef.current ? `${containerRef.current.offsetHeight}px` : '100%'
            }}
          />
        </div>

        {/* Vertical Drag Handle */}
        <div
          className="absolute top-0 bottom-0 pointer-events-none"
          style={{ left: `${sliderPosition}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-amber-500 dark:bg-amber-400 text-stone-900 shadow-xl border-2 border-white dark:border-stone-900 flex items-center justify-center cursor-ew-resize">
            <Sparkles size={14} className="animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
};
