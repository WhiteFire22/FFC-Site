import React, { useState, useRef, useCallback } from 'react';
import { 
  Move, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Check, 
  Crosshair, 
  Sliders, 
  Maximize2,
  Grid,
  Sparkles,
  Shirt,
  Image as ImageIcon,
  Crop,
  Layers,
  Smartphone,
  Monitor
} from 'lucide-react';
import { cn } from '../lib/utils';

export interface ImageFramingConfig {
  focalX: number; // 0 to 100 (%)
  focalY: number; // 0 to 100 (%)
  zoom: number;   // 0.8 to 2.0
  objectFit: 'cover' | 'contain';
}

interface CarouselImageAdjusterProps {
  imageUrl: string;
  framing?: Partial<ImageFramingConfig>;
  onChange: (framing: ImageFramingConfig) => void;
  onClose?: () => void;
  slideTitle?: string;
  aspectRatio?: 'banner' | 'card' | 'split' | 'square' | 'portrait';
}

export default function CarouselImageAdjuster({
  imageUrl,
  framing,
  onChange,
  onClose,
  slideTitle,
  aspectRatio = 'banner'
}: CarouselImageAdjusterProps) {
  const currentFocalX = framing?.focalX ?? 50;
  const currentFocalY = framing?.focalY ?? 50;
  const currentZoom = framing?.zoom ?? 1;
  const currentObjectFit = framing?.objectFit || 'cover';

  const [selectedRatio, setSelectedRatio] = useState<'banner' | 'card' | 'square' | 'portrait'>(
    aspectRatio === 'card' ? 'card' : aspectRatio === 'square' ? 'square' : aspectRatio === 'portrait' ? 'portrait' : 'banner'
  );
  const [showGrid, setShowGrid] = useState(true);
  const [showShirtGuide, setShowShirtGuide] = useState(false);
  const padRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Update focal coordinates
  const updateFocal = useCallback((x: number, y: number) => {
    const clampedX = Math.round(Math.max(0, Math.min(100, x)));
    const clampedY = Math.round(Math.max(0, Math.min(100, y)));
    onChange({
      focalX: clampedX,
      focalY: clampedY,
      zoom: currentZoom,
      objectFit: currentObjectFit
    });
  }, [currentZoom, currentObjectFit, onChange]);

  // Handle click or drag on interactive 2D pad
  const handlePointerCoord = (e: React.PointerEvent<HTMLDivElement> | PointerEvent) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    updateFocal(xPct, yPct);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    handlePointerCoord(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    handlePointerCoord(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Safe fallback
      }
    }
  };

  // 9-point alignment presets
  const presets = [
    { label: 'Top Left', x: 20, y: 20, icon: '↖' },
    { label: 'Top / Chest', x: 50, y: 20, icon: '↑', highlight: true, note: 'Ideal for T-shirt & Apparel designs' },
    { label: 'Top Right', x: 80, y: 20, icon: '↗' },
    { label: 'Mid Left', x: 20, y: 50, icon: '←' },
    { label: 'Center', x: 50, y: 50, icon: '•', highlight: true, note: 'Standard balanced alignment' },
    { label: 'Mid Right', x: 80, y: 50, icon: '→' },
    { label: 'Bottom Left', x: 20, y: 80, icon: '↙' },
    { label: 'Bottom', x: 50, y: 80, icon: '↓', note: 'Ground-level & hem alignment' },
    { label: 'Bottom Right', x: 80, y: 80, icon: '↘' }
  ];

  const resetFraming = () => {
    onChange({
      focalX: 50,
      focalY: 50,
      zoom: 1,
      objectFit: 'cover'
    });
  };

  return (
    <div className="bg-white dark:bg-stone-900 border border-amber-200/80 dark:border-stone-700 rounded-2xl p-4 shadow-xl space-y-4 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Crop size={16} />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-stone-100 font-heading flex items-center gap-1.5">
              <span>Robust Image Framing & Design Alignment</span>
              {slideTitle && <span className="text-[10px] font-normal text-gray-400 lowercase">({slideTitle})</span>}
            </h4>
            <p className="text-[10px] text-gray-500 dark:text-stone-400">
              Shift focal point, zoom, or fit so t-shirts, artwork graphics, and product features are never cut off.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetFraming}
            className="px-2 py-1 text-[10px] font-bold text-gray-500 hover:text-gray-900 dark:text-stone-400 dark:hover:text-stone-200 rounded-lg hover:bg-gray-100 dark:hover:bg-stone-800 flex items-center gap-1 transition-colors cursor-pointer"
            title="Reset to 50% / 50% Center"
          >
            <RotateCcw size={11} />
            <span>Reset</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black uppercase rounded-lg shadow-xs transition-all cursor-pointer flex items-center gap-1"
            >
              <Check size={12} />
              <span>Apply Framing</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Left interactive stage + Right adjustment controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Left Column: Live Interactive Viewport & 2D Focal Pad */}
        <div className="md:col-span-6 space-y-3">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-gray-700 dark:text-stone-300 font-mono flex items-center gap-1">
              <Crosshair size={12} className="text-amber-500" />
              Framing Simulation Preview
            </span>
            
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowShirtGuide(!showShirtGuide)}
                className={cn(
                  "flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer transition-colors",
                  showShirtGuide ? "bg-amber-500 text-slate-950 font-black" : "bg-gray-100 dark:bg-stone-800 text-gray-500"
                )}
                title="Toggle T-Shirt Chest Graphic Focal Overlay"
              >
                <Shirt size={10} />
                <span>Chest Overlay</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGrid(!showGrid)}
                className={cn(
                  "flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer transition-colors",
                  showGrid ? "bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300" : "bg-gray-100 dark:bg-stone-800 text-gray-500"
                )}
              >
                <Grid size={10} />
                <span>{showGrid ? 'Grid On' : 'Grid Off'}</span>
              </button>
            </div>
          </div>

          {/* Ratio Viewport Toggles */}
          <div className="flex items-center gap-1 p-1 bg-gray-100 dark:bg-stone-800 rounded-xl border border-gray-200 dark:border-stone-700 text-[9px] font-mono font-bold">
            <span className="text-stone-400 px-1 text-[8px] uppercase">Shape:</span>
            {[
              { id: 'banner', label: 'Banner 2.4:1', class: 'aspect-[2.4/1]' },
              { id: 'card', label: 'Hero 16:9', class: 'aspect-[16/9]' },
              { id: 'square', label: 'Square 1:1', class: 'aspect-square' },
              { id: 'portrait', label: 'Portrait 3:4', class: 'aspect-[3/4]' }
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRatio(r.id as any)}
                className={cn(
                  "flex-1 py-1 rounded-lg text-center transition-all cursor-pointer",
                  selectedRatio === r.id
                    ? "bg-amber-500 text-slate-950 font-black shadow-xs"
                    : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Interactive Preview Surface */}
          <div 
            ref={padRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={cn(
              "relative w-full rounded-xl overflow-hidden bg-stone-950 border-2 border-dashed transition-all select-none touch-none",
              isDragging ? "border-amber-400 shadow-lg ring-2 ring-amber-400/20 cursor-grabbing" : "border-gray-200 dark:border-stone-700 hover:border-amber-300 cursor-grab",
              selectedRatio === 'banner' ? "aspect-[2.4/1]" :
              selectedRatio === 'card' ? "aspect-[16/9]" :
              selectedRatio === 'square' ? "aspect-square max-h-[260px] mx-auto" :
              "aspect-[3/4] max-h-[280px] mx-auto"
            )}
            title="Click or drag anywhere to shift focal point"
          >
            {/* Ambient blurred backdrop for contain mode */}
            {currentObjectFit === 'contain' && (
              <img
                src={imageUrl}
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover blur-md opacity-35 absolute inset-0 scale-110 pointer-events-none"
              />
            )}

            {/* Main image with applied focal point, zoom, and fit */}
            <div 
              className="w-full h-full relative overflow-hidden pointer-events-none"
              style={{
                transformOrigin: `${currentFocalX}% ${currentFocalY}%`,
                transform: currentZoom !== 1 ? `scale(${currentZoom})` : undefined
              }}
            >
              <img
                src={imageUrl}
                alt="Framing preview"
                className={cn(
                  "w-full h-full select-none pointer-events-none transition-all duration-150",
                  currentObjectFit === 'contain' ? "object-contain relative z-10" : "object-cover"
                )}
                style={{
                  objectPosition: `${currentFocalX}% ${currentFocalY}%`
                }}
                referrerPolicy="no-referrer"
              />
            </div>

            {/* T-Shirt Chest Graphic Focal Guide */}
            {showShirtGuide && (
              <div className="absolute inset-x-12 top-2 h-20 border-2 border-amber-400/80 border-dashed rounded-2xl bg-amber-400/10 pointer-events-none z-20 flex items-center justify-center">
                <span className="text-[8px] font-mono font-black uppercase text-amber-300 bg-black/70 px-2 py-0.5 rounded-full border border-amber-400/30">
                  👕 T-Shirt Chest Print Focus Area
                </span>
              </div>
            )}

            {/* Rule-of-thirds grid */}
            {showGrid && (
              <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 border border-white/10 z-20">
                <div className="border-r border-b border-white/15" />
                <div className="border-r border-b border-white/15" />
                <div className="border-b border-white/15" />
                <div className="border-r border-b border-white/15" />
                <div className="border-r border-b border-white/15" />
                <div className="border-b border-white/15" />
                <div className="border-r border-white/15" />
                <div className="border-r border-white/15" />
                <div />
              </div>
            )}

            {/* Visual Focal Point Crosshair Badge */}
            <div 
              className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-all duration-75 flex items-center justify-center"
              style={{ left: `${currentFocalX}%`, top: `${currentFocalY}%` }}
            >
              <div className="w-8 h-8 rounded-full border-2 border-amber-400 bg-amber-500/20 backdrop-blur-[1px] flex items-center justify-center shadow-lg animate-pulse">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              </div>
            </div>

            {/* Interactive Drag Hint */}
            <div className="absolute bottom-2 left-2 z-25 pointer-events-none px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[8px] font-mono text-white/90 flex items-center gap-1.5 border border-white/10">
              <Move size={9} className="text-amber-400 animate-pulse" />
              <span>Drag / Click image to shift focus ({currentFocalX}%, {currentFocalY}%)</span>
            </div>
          </div>
        </div>

        {/* Right Column: Controls & Presets */}
        <div className="md:col-span-6 space-y-3.5">
          {/* Fit Mode Selector: Cover vs Contain */}
          <div className="space-y-1.5">
            <label className="block text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono">
              Framing & Fit Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ focalX: currentFocalX, focalY: currentFocalY, zoom: currentZoom, objectFit: 'cover' })}
                className={cn(
                  "p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between",
                  currentObjectFit === 'cover' 
                    ? "bg-amber-500/10 border-amber-500 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500/30 font-bold" 
                    : "bg-gray-50 dark:bg-stone-800 border-gray-200 dark:border-stone-700 text-gray-600 dark:text-stone-400 hover:bg-gray-100"
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-black uppercase tracking-tight">Fill & Crop (Cover)</span>
                  <Maximize2 size={12} className={currentObjectFit === 'cover' ? 'text-amber-500' : 'text-gray-400'} />
                </div>
                <span className="text-[8px] opacity-75">Fills the whole slide frame using your custom focal point.</span>
              </button>

              <button
                type="button"
                onClick={() => onChange({ focalX: currentFocalX, focalY: currentFocalY, zoom: currentZoom, objectFit: 'contain' })}
                className={cn(
                  "p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between",
                  currentObjectFit === 'contain' 
                    ? "bg-amber-500/10 border-amber-500 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500/30 font-bold" 
                    : "bg-gray-50 dark:bg-stone-800 border-gray-200 dark:border-stone-700 text-gray-600 dark:text-stone-400 hover:bg-gray-100"
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-black uppercase tracking-tight">Full Design (Contain)</span>
                  <ImageIcon size={12} className={currentObjectFit === 'contain' ? 'text-amber-500' : 'text-gray-400'} />
                </div>
                <span className="text-[8px] opacity-75">Never crops any artwork; shows 100% of graphic with ambient backdrop.</span>
              </button>
            </div>
          </div>

          {/* 9-Point Alignment Grid Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[9px] font-black uppercase text-gray-400 tracking-wider font-mono flex items-center gap-1">
                <span>Quick Alignment Presets</span>
              </label>
              <button
                type="button"
                onClick={() => updateFocal(50, 20)}
                className="text-[9px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Shirt size={10} />
                <span>Focus Chest Graphic</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-gray-50 dark:bg-stone-800/60 p-2 rounded-xl border border-gray-200 dark:border-stone-700">
              {presets.map((p, pIdx) => {
                const isSelected = Math.abs(currentFocalX - p.x) <= 8 && Math.abs(currentFocalY - p.y) <= 8;
                return (
                  <button
                    key={pIdx}
                    type="button"
                    onClick={() => updateFocal(p.x, p.y)}
                    className={cn(
                      "py-1.5 px-2 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 text-[9px] font-bold border",
                      isSelected 
                        ? "bg-amber-500 text-slate-950 border-amber-500 shadow-xs font-black scale-102" 
                        : "bg-white dark:bg-stone-800 text-gray-700 dark:text-stone-300 border-gray-200 dark:border-stone-700 hover:border-amber-300 hover:bg-amber-50/50"
                    )}
                    title={p.note || p.label}
                  >
                    <span className="font-mono text-xs">{p.icon}</span>
                    <span className="truncate">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Precision Sliders: Horizontal Shift, Vertical Shift, Zoom */}
          <div className="space-y-2.5 bg-gray-50/80 dark:bg-stone-800/40 p-3 rounded-xl border border-gray-100 dark:border-stone-800">
            {/* Horizontal (X) Shift */}
            <div>
              <div className="flex items-center justify-between text-[9px] mb-1 font-mono">
                <span className="font-bold text-gray-600 dark:text-stone-300">Horizontal Shift (X)</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateFocal(currentFocalX - 5, currentFocalY)}
                    className="px-1.5 bg-white dark:bg-stone-700 border border-gray-200 dark:border-stone-600 rounded text-[8px] font-bold cursor-pointer hover:bg-amber-50"
                  >
                    -5%
                  </button>
                  <span className="font-black text-amber-600 dark:text-amber-400 w-8 text-right">{currentFocalX}%</span>
                  <button
                    type="button"
                    onClick={() => updateFocal(currentFocalX + 5, currentFocalY)}
                    className="px-1.5 bg-white dark:bg-stone-700 border border-gray-200 dark:border-stone-600 rounded text-[8px] font-bold cursor-pointer hover:bg-amber-50"
                  >
                    +5%
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={currentFocalX}
                onChange={(e) => updateFocal(Number(e.target.value), currentFocalY)}
                className="w-full accent-amber-500 cursor-pointer h-1.5 bg-gray-200 dark:bg-stone-700 rounded-lg"
              />
              <div className="flex justify-between text-[7px] text-gray-400 font-mono mt-0.5">
                <span>Left (0%)</span>
                <span>Center (50%)</span>
                <span>Right (100%)</span>
              </div>
            </div>

            {/* Vertical (Y) Shift */}
            <div>
              <div className="flex items-center justify-between text-[9px] mb-1 font-mono">
                <span className="font-bold text-gray-600 dark:text-stone-300">Vertical Shift (Y)</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateFocal(currentFocalX, currentFocalY - 5)}
                    className="px-1.5 bg-white dark:bg-stone-700 border border-gray-200 dark:border-stone-600 rounded text-[8px] font-bold cursor-pointer hover:bg-amber-50"
                  >
                    -5%
                  </button>
                  <span className="font-black text-amber-600 dark:text-amber-400 w-8 text-right">{currentFocalY}%</span>
                  <button
                    type="button"
                    onClick={() => updateFocal(currentFocalX, currentFocalY + 5)}
                    className="px-1.5 bg-white dark:bg-stone-700 border border-gray-200 dark:border-stone-600 rounded text-[8px] font-bold cursor-pointer hover:bg-amber-50"
                  >
                    +5%
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={currentFocalY}
                onChange={(e) => updateFocal(currentFocalX, Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer h-1.5 bg-gray-200 dark:bg-stone-700 rounded-lg"
              />
              <div className="flex justify-between text-[7px] text-gray-400 font-mono mt-0.5">
                <span>Top (0%)</span>
                <span>Chest/Center (50%)</span>
                <span>Bottom (100%)</span>
              </div>
            </div>

            {/* Zoom / Scale */}
            <div>
              <div className="flex items-center justify-between text-[9px] mb-1 font-mono">
                <span className="font-bold text-gray-600 dark:text-stone-300">Zoom / Scale Factor</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChange({ focalX: currentFocalX, focalY: currentFocalY, zoom: Math.max(0.8, Math.round((currentZoom - 0.1) * 10) / 10), objectFit: currentObjectFit })}
                    className="px-1.5 bg-white dark:bg-stone-700 border border-gray-200 dark:border-stone-600 rounded text-[8px] font-bold cursor-pointer hover:bg-amber-50"
                  >
                    -
                  </button>
                  <span className="font-black text-amber-600 dark:text-amber-400 w-10 text-right">{Math.round(currentZoom * 100)}%</span>
                  <button
                    type="button"
                    onClick={() => onChange({ focalX: currentFocalX, focalY: currentFocalY, zoom: Math.min(2.0, Math.round((currentZoom + 0.1) * 10) / 10), objectFit: currentObjectFit })}
                    className="px-1.5 bg-white dark:bg-stone-700 border border-gray-200 dark:border-stone-600 rounded text-[8px] font-bold cursor-pointer hover:bg-amber-50"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="0.8"
                max="2.0"
                step="0.05"
                value={currentZoom}
                onChange={(e) => onChange({ focalX: currentFocalX, focalY: currentFocalY, zoom: Number(e.target.value), objectFit: currentObjectFit })}
                className="w-full accent-amber-500 cursor-pointer h-1.5 bg-gray-200 dark:bg-stone-700 rounded-lg"
              />
              <div className="flex justify-between text-[7px] text-gray-400 font-mono mt-0.5">
                <span>80% (Zoom Out)</span>
                <span>100% (Normal)</span>
                <span>150%</span>
                <span>200% (Close-up)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
