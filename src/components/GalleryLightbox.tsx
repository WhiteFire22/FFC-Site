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
  Share2, 
  Check, 
  Shirt, 
  Flame, 
  Star, 
  Users, 
  Info,
  Layers,
  Move,
  ShieldCheck,
  Sparkles,
  Zap,
  Shield,
  Instagram,
  Edit3,
  FileText
} from 'lucide-react';
import { GalleryItem } from '../types';
import { cn } from '../lib/utils';
import { getGalleryItemMetadata } from '../App';
import { buildGalleryItemProductSchema } from '../utils/gallerySchema';

interface GalleryLightboxProps {
  isOpen: boolean;
  items: GalleryItem[];
  availableProducts?: any[];
  initialIndex?: number;
  onClose: () => void;
  onSelectProduct?: (item: GalleryItem) => void;
  onShareInstagram?: (item: GalleryItem) => void;
  onEditUserImage?: (item: GalleryItem) => void;
  onEditAltText?: (item: GalleryItem) => void;
  currentUser?: any;
  isAdmin?: boolean;
}

export default function GalleryLightbox({
  isOpen,
  items,
  availableProducts = [],
  initialIndex = 0,
  onClose,
  onSelectProduct,
  onShareInstagram,
  onEditUserImage,
  onEditAltText,
  currentUser,
  isAdmin
}: GalleryLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showThumbnails, setShowThumbnails] = useState(true);
  const [showDetails, setShowDetails] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const lastTouchDist = useRef<number | null>(null);

  // Sync initialIndex when lightbox opens or initialIndex changes
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, items.length - 1)));
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [isOpen, initialIndex, items.length]);

  // Lock body scroll while lightbox is open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const activeItem = items[currentIndex] || items[0];

  // Inject Schema.org Product markup for the active individual gallery item
  useEffect(() => {
    if (!isOpen || !activeItem) return;

    const productSchema = buildGalleryItemProductSchema(activeItem, availableProducts, true);

    let scriptEl = document.getElementById('crawler-active-gallery-product-jsonld') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'crawler-active-gallery-product-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(productSchema, null, 2);

    return () => {
      if (scriptEl) scriptEl.remove();
    };
  }, [isOpen, activeItem, availableProducts]);

  const resetTransform = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleNext = useCallback(() => {
    if (items.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % items.length);
    resetTransform();
  }, [items.length, resetTransform]);

  const handlePrev = useCallback(() => {
    if (items.length <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
    resetTransform();
  }, [items.length, resetTransform]);

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 0.5, 4));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => {
      const next = Math.max(prev - 0.5, 1);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleSetZoomPreset = (newZoom: number) => {
    setZoom(newZoom);
    if (newZoom === 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  // Keyboard navigation & controls
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
          onClose();
          break;
        case 'ArrowRight':
          handleNext();
          break;
        case 'ArrowLeft':
          handlePrev();
          break;
        case '+':
        case '=':
          handleZoomIn();
          break;
        case '-':
        case '_':
          handleZoomOut();
          break;
        case '0':
        case 'r':
        case 'R':
          resetTransform();
          break;
        case 'f':
        case 'F':
          toggleFullscreen();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleNext, handlePrev, handleZoomIn, handleZoomOut, resetTransform, onClose]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      // Zoom in
      setZoom((prev) => Math.min(prev + 0.25, 4));
    } else {
      // Zoom out
      setZoom((prev) => {
        const next = Math.max(prev - 0.25, 1);
        if (next === 1) setPan({ x: 0, y: 0 });
        return next;
      });
    }
  };

  // Double click to zoom in/reset
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoom === 1) {
      // Zoom in towards 2.5x
      setZoom(2.5);
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left - rect.width / 2;
      const clickY = e.clientY - rect.top - rect.height / 2;
      setPan({ x: -clickX * 0.8, y: -clickY * 0.8 });
    } else {
      resetTransform();
    }
  };

  // Mouse drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || zoom <= 1) return;
    e.preventDefault();
    
    // Calculate new pan with boundary padding
    const maxPanX = (containerRef.current ? containerRef.current.clientWidth : 800) * (zoom - 1) * 0.5;
    const maxPanY = (containerRef.current ? containerRef.current.clientHeight : 600) * (zoom - 1) * 0.5;
    
    const newX = e.clientX - dragStart.x;
    const newY = e.clientY - dragStart.y;

    setPan({
      x: Math.max(-maxPanX, Math.min(maxPanX, newX)),
      y: Math.max(-maxPanY, Math.min(maxPanY, newY))
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch drag and pinch-to-zoom handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && zoom > 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - pan.x,
        y: e.touches[0].clientY - pan.y
      });
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      lastTouchDist.current = dist;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDragging && zoom > 1) {
      const maxPanX = (containerRef.current?.clientWidth || 800) * (zoom - 1) * 0.5;
      const maxPanY = (containerRef.current?.clientHeight || 600) * (zoom - 1) * 0.5;

      const newX = e.touches[0].clientX - dragStart.x;
      const newY = e.touches[0].clientY - dragStart.y;

      setPan({
        x: Math.max(-maxPanX, Math.min(maxPanX, newX)),
        y: Math.max(-maxPanY, Math.min(maxPanY, newY))
      });
    } else if (e.touches.length === 2 && lastTouchDist.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / lastTouchDist.current;
      setZoom((prev) => {
        const next = Math.max(1, Math.min(prev * factor, 4));
        if (next === 1) setPan({ x: 0, y: 0 });
        return next;
      });
      lastTouchDist.current = dist;
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    lastTouchDist.current = null;
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleCopyLink = () => {
    if (!activeItem) return;
    navigator.clipboard.writeText(activeItem.url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  if (!isOpen || !activeItem) return null;

  return (
    <AnimatePresence>
      <motion.div
        ref={containerRef}
        id="gallery-lightbox-modal"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-[100] bg-stone-950/95 backdrop-blur-md flex flex-col justify-between select-none overflow-hidden"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Top Control Header */}
        <div className="relative z-30 flex items-center justify-between px-4 sm:px-6 py-3.5 bg-gradient-to-b from-stone-950/90 via-stone-950/60 to-transparent border-b border-white/5">
          {/* Submitter & Item Identification */}
          <div className="flex items-center gap-3 min-w-0 pr-4">
            <img
              src={activeItem.userPhotoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${activeItem.userDisplayName}`}
              alt={activeItem.userDisplayName}
              className="w-8 h-8 rounded-full border border-amber-500/40 shrink-0 bg-stone-800"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-white text-xs font-black uppercase tracking-wider truncate">
                  {activeItem.userDisplayName}
                </span>
                {activeItem.featured && (
                  <span className="bg-yellow-400 text-stone-950 text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm shrink-0">
                    <Star size={10} fill="currentColor" />
                    Featured
                  </span>
                )}
                {activeItem.isUserSubmission ? (
                  <span className="bg-amber-600/30 text-amber-300 border border-amber-500/30 text-[9px] font-bold uppercase px-2 py-0.5 rounded-md hidden sm:flex items-center gap-1 shrink-0">
                    <Users size={10} />
                    Guild Member
                  </span>
                ) : (
                  <span className="bg-stone-800 text-stone-300 border border-stone-700 text-[9px] font-bold uppercase px-2 py-0.5 rounded-md hidden sm:inline-block shrink-0">
                    Armory Print
                  </span>
                )}
              </div>
              <p className="text-stone-400 text-[11px] truncate max-w-[200px] sm:max-w-md">
                {activeItem.caption || activeItem.name}
              </p>
            </div>
          </div>

          {/* Quick Info & Action Toolbars */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Index Counter */}
            <span className="text-xs font-mono font-bold text-stone-400 px-3 py-1 bg-white/5 border border-white/10 rounded-full hidden sm:inline-block">
              {currentIndex + 1} / {items.length}
            </span>

            {/* Toggle Details Card */}
            <button
              id="lightbox-toggle-details-btn"
              onClick={() => setShowDetails(!showDetails)}
              className={`p-2 rounded-xl text-stone-300 hover:text-white transition-all cursor-pointer ${
                showDetails ? 'bg-white/15 text-white' : 'bg-white/5 hover:bg-white/10'
              }`}
              title={showDetails ? 'Hide Print Details' : 'Show Print Details'}
              aria-label="Toggle details"
            >
              <Info size={18} />
            </button>

            {/* Toggle Thumbnails Strip */}
            <button
              id="lightbox-toggle-strip-btn"
              onClick={() => setShowThumbnails(!showThumbnails)}
              className={`p-2 rounded-xl text-stone-300 hover:text-white transition-all cursor-pointer ${
                showThumbnails ? 'bg-white/15 text-white' : 'bg-white/5 hover:bg-white/10'
              }`}
              title={showThumbnails ? 'Hide Thumbnails' : 'Show Thumbnails'}
              aria-label="Toggle thumbnails"
            >
              <Layers size={18} />
            </button>

            {/* Copy image URL */}
            <button
              id="lightbox-share-btn"
              onClick={handleCopyLink}
              className="p-2 bg-white/5 hover:bg-white/10 text-stone-300 hover:text-white rounded-xl transition-all cursor-pointer"
              title="Copy Image Link"
              aria-label="Copy image link"
            >
              {copiedLink ? <Check size={18} className="text-emerald-400" /> : <Share2 size={18} />}
            </button>

            {/* Share to Instagram with Caption Generator */}
            {onShareInstagram && (
              <button
                id="lightbox-instagram-share-btn"
                onClick={() => onShareInstagram(activeItem)}
                className="p-2 bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white hover:opacity-90 rounded-xl transition-all cursor-pointer shadow-md hover:scale-105 active:scale-95 flex items-center justify-center"
                title="Share to Instagram (Pre-filled caption generator)"
                aria-label="Share this artifact on Instagram"
              >
                <Instagram size={18} />
              </button>
            )}

            {/* Native Fullscreen Toggle */}
            <button
              id="lightbox-fullscreen-btn"
              onClick={toggleFullscreen}
              className="p-2 bg-white/5 hover:bg-white/10 text-stone-300 hover:text-white rounded-xl transition-all cursor-pointer hidden sm:flex"
              title={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
              aria-label="Toggle fullscreen"
            >
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>

            {/* Close Lightbox Button */}
            <button
              id="lightbox-close-btn"
              onClick={onClose}
              className="p-2 bg-white/10 hover:bg-red-500/80 text-white rounded-xl transition-colors cursor-pointer ml-1"
              title="Close (Esc)"
              aria-label="Close lightbox"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Central Inspection Viewport */}
        <div 
          className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden"
          onWheel={handleWheel}
          onDoubleClick={handleDoubleClick}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
        >
          {/* Previous Image Trigger */}
          {items.length > 1 && (
            <button
              id="lightbox-prev-btn"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-13 sm:h-13 bg-stone-900/80 hover:bg-stone-800 text-white rounded-full flex items-center justify-center shadow-xl border border-white/10 transition-all hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-sm"
              title="Previous Photo (Left Arrow)"
              aria-label="Previous photo"
            >
              <ChevronLeft size={24} />
            </button>
          )}

          {/* Next Image Trigger */}
          {items.length > 1 && (
            <button
              id="lightbox-next-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 sm:w-13 sm:h-13 bg-stone-900/80 hover:bg-stone-800 text-white rounded-full flex items-center justify-center shadow-xl border border-white/10 transition-all hover:scale-105 active:scale-95 cursor-pointer backdrop-blur-sm"
              title="Next Photo (Right Arrow)"
              aria-label="Next photo"
            >
              <ChevronRight size={24} />
            </button>
          )}

          {/* Active Image with Pan & Zoom Transform */}
          <div className="relative max-w-full max-h-full flex items-center justify-center p-4 sm:p-8 select-none">
            <img
              ref={imageRef}
              src={activeItem.url}
              alt={activeItem.caption || activeItem.name}
              referrerPolicy="no-referrer"
              draggable={false}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoom})`,
                transition: isDragging ? 'none' : 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                maxHeight: 'calc(100vh - 200px)',
                maxWidth: 'calc(100vw - 80px)',
              }}
              className={`object-contain rounded-lg shadow-2xl ${
                zoom > 1 
                  ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') 
                  : 'cursor-zoom-in'
              }`}
            />
          </div>

          {/* Zoom Level Floating Badge / Drag Hint */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2">
            {zoom > 1 && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="bg-stone-900/90 text-amber-300 border border-amber-500/30 px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-sm"
              >
                <Move size={12} />
                <span>Drag to pan print</span>
                <span className="text-white font-mono font-bold bg-white/10 px-1.5 py-0.5 rounded">
                  {Math.round(zoom * 100)}%
                </span>
              </motion.div>
            )}
          </div>

          {/* Interactive Floating Zoom Controls Toolbar */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-stone-900/90 backdrop-blur-md border border-white/10 p-1.5 rounded-2xl shadow-2xl">
            <button
              id="lightbox-zoom-out-btn"
              onClick={handleZoomOut}
              disabled={zoom <= 1}
              className="p-2 text-stone-300 hover:text-white disabled:text-stone-600 hover:bg-white/10 rounded-xl transition-all cursor-pointer disabled:cursor-not-allowed"
              title="Zoom Out (-)"
              aria-label="Zoom out"
            >
              <ZoomOut size={18} />
            </button>

            {/* Quick preset buttons */}
            <div className="flex items-center gap-1 px-1 border-x border-white/10">
              {[1, 2, 3].map((preset) => (
                <button
                  key={preset}
                  onClick={() => handleSetZoomPreset(preset)}
                  className={`px-2.5 py-1 text-xs font-mono font-black rounded-lg transition-all cursor-pointer ${
                    Math.abs(zoom - preset) < 0.15
                      ? 'bg-amber-500 text-stone-950 shadow-sm'
                      : 'text-stone-300 hover:text-white hover:bg-white/10'
                  }`}
                  aria-label={`Zoom to ${preset}x`}
                >
                  {preset}x
                </button>
              ))}
            </div>

            <button
              id="lightbox-zoom-in-btn"
              onClick={handleZoomIn}
              disabled={zoom >= 4}
              className="p-2 text-stone-300 hover:text-white disabled:text-stone-600 hover:bg-white/10 rounded-xl transition-all cursor-pointer disabled:cursor-not-allowed"
              title="Zoom In (+)"
              aria-label="Zoom in"
            >
              <ZoomIn size={18} />
            </button>

            {/* Reset Zoom Button */}
            <button
              id="lightbox-reset-zoom-btn"
              onClick={resetTransform}
              disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
              className="p-2 text-stone-300 hover:text-white disabled:text-stone-600 hover:bg-white/10 rounded-xl transition-all cursor-pointer disabled:cursor-not-allowed ml-0.5"
              title="Reset Zoom & Pan (R or 0)"
              aria-label="Reset zoom and pan"
            >
              <RotateCcw size={17} />
            </button>
          </div>
        </div>

        {/* Bottom Floating Details & Action Drawer */}
        <AnimatePresence>
          {showDetails && activeItem && (() => {
            const metadata = getGalleryItemMetadata(activeItem);

            return (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.2 }}
                className="relative z-20 px-4 sm:px-6 py-3.5 bg-stone-950/85 backdrop-blur-md border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-3.5"
              >
                <div className="flex items-start sm:items-center gap-3.5 text-center sm:text-left w-full md:w-auto">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 hidden sm:flex shadow-inner">
                    <Shirt size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 font-mono">
                        Tagged Armor:
                      </span>
                      <span className="text-white text-xs sm:text-sm font-black uppercase tracking-wide truncate">
                        {activeItem.name}
                      </span>

                      {metadata.verified && (
                        <span className="bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1">
                          <ShieldCheck size={10} className="text-emerald-400" />
                          <span>Verified Guild Order</span>
                        </span>
                      )}

                      <span 
                        className="bg-amber-950/80 text-amber-300 border border-amber-500/40 text-[9px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1 font-mono"
                        title="Schema.org Product structured data generated and indexed for Google search engines"
                      >
                        <Shield size={10} className="text-amber-400" />
                        <span>Schema.org Product</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-0.5 text-[11px] text-stone-300">
                      <span className="font-semibold text-stone-100">Base Garment: <strong className="text-amber-300 font-normal">{metadata.baseProduct}</strong></span>
                    </div>

                    <p className="text-stone-300 text-xs mt-1 italic max-w-xl line-clamp-1">
                      "{activeItem.caption}"
                    </p>

                    {activeItem.altText && (
                      <p className="text-stone-400 text-[10px] mt-0.5 flex items-center gap-1.5 line-clamp-1">
                        <span className="text-stone-500 font-mono uppercase text-[9px] font-bold">Alt Text:</span>
                        <span className="italic">{activeItem.altText}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions: Edit Photo, Edit Alt Text, Instagram Sharing & Shop Armor */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto shrink-0 justify-end">
                  {onEditUserImage && (isAdmin || (currentUser && (currentUser.uid === activeItem.userId || currentUser.email === activeItem.userId || currentUser.displayName === activeItem.uploadedBy))) && (
                    <button
                      id="lightbox-edit-user-image-btn"
                      type="button"
                      onClick={() => onEditUserImage(activeItem)}
                      className="bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all border border-stone-700 flex items-center gap-1.5 cursor-pointer w-full sm:w-auto justify-center"
                      title="Edit photo, caption, or orientation"
                    >
                      <Edit3 size={14} className="text-amber-400" />
                      <span>Edit Photo</span>
                    </button>
                  )}

                  {onEditAltText && isAdmin && (
                    <button
                      id="lightbox-edit-alt-text-btn"
                      type="button"
                      onClick={() => onEditAltText(activeItem)}
                      className="bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all border border-stone-700 flex items-center gap-1.5 cursor-pointer w-full sm:w-auto justify-center"
                      title="Admin: Edit image accessibility alt text"
                    >
                      <FileText size={14} className="text-indigo-400" />
                      <span>Alt Text</span>
                    </button>
                  )}

                  {onShareInstagram && (
                    <button
                      id="lightbox-instagram-share-drawer-btn"
                      type="button"
                      onClick={() => onShareInstagram(activeItem)}
                      className="bg-gradient-to-r from-purple-600 via-rose-600 to-amber-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md hover:scale-105 active:scale-95 flex items-center gap-2 cursor-pointer w-full sm:w-auto justify-center"
                      title="Open caption generator to share on Instagram"
                    >
                      <Instagram size={15} />
                      <span>Share on IG</span>
                    </button>
                  )}

                  {onSelectProduct && (
                    <button
                      id="lightbox-examine-gear-btn"
                      type="button"
                      onClick={() => {
                        onSelectProduct(activeItem);
                        onClose();
                      }}
                      className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs px-5 py-2.5 rounded-xl transition-all shadow-lg hover:scale-105 active:scale-95 flex items-center gap-2 shrink-0 cursor-pointer w-full sm:w-auto justify-center"
                    >
                      <Flame size={15} />
                      <span>Examine Armor</span>
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {/* Thumbnail Filmstrip Navigation Bar */}
        <AnimatePresence>
          {showThumbnails && items.length > 1 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="relative z-20 bg-stone-950 border-t border-white/5 px-4 py-2.5 overflow-x-auto no-scrollbar"
            >
              <div className="flex items-center justify-center gap-2 min-w-max mx-auto">
                {items.map((item, idx) => {
                  const isSelected = idx === currentIndex;
                  return (
                    <button
                      key={item.url + '_' + idx}
                      onClick={() => {
                        setCurrentIndex(idx);
                        resetTransform();
                      }}
                      className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                        isSelected 
                          ? 'border-amber-400 scale-105 shadow-md shadow-amber-500/20' 
                          : 'border-white/10 opacity-50 hover:opacity-100 hover:border-white/40'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {item.featured && (
                        <div className="absolute top-1 left-1 bg-yellow-400 text-stone-950 rounded-full p-0.5">
                          <Star size={8} fill="currentColor" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
