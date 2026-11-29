import React, { useState } from 'react';
import { Download, Check, Copy, ExternalLink, ZoomIn, X, Loader2, Sparkles, Map, Image as ImageIcon, Shield, Grid } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { downloadAssetFile } from '../utils/downloadHelper';

export interface DownloadAssetData {
  id?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  downloadUrl?: string;
  url?: string;
  downloadFileName?: string;
  filename?: string;
  buttonText?: string;
  assetType?: 'battlemap' | 'map' | 'image' | 'handout' | 'artwork' | string;
  resolution?: string;
  fileSize?: string;
  licenseNote?: string;
  gridInfo?: string;
  backgroundColor?: string;
  textColor?: string;
}

interface DownloadAssetWidgetProps {
  widget?: DownloadAssetData;
  asset?: DownloadAssetData;
  isDark?: boolean;
  brandSettings?: any;
  standaloneCard?: boolean;
}

export default function DownloadAssetWidget({
  widget,
  asset,
  isDark = false,
  brandSettings,
  standaloneCard = false
}: DownloadAssetWidgetProps) {
  const data = widget || asset || {};

  const title = data.title || 'Free Campaign Battlemap & Asset';
  const subtitle = data.subtitle || data.description || 'Download our high-resolution predetermined digital map. Free for your home games, virtual tabletops, or physical printouts.';
  const previewUrl = data.imageUrl || data.url || 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1600&auto=format&fit=crop&q=80';
  const downloadUrl = data.downloadUrl || previewUrl;
  
  const rawFileName = data.downloadFileName || data.filename || `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign-map'}.png`;
  const filename = rawFileName.includes('.') ? rawFileName : `${rawFileName}.png`;
  
  const buttonText = data.buttonText || (data.assetType === 'battlemap' ? 'Download Battlemap (Free)' : data.assetType === 'map' ? 'Download Map (Free)' : 'Download Image');
  const assetType = data.assetType || (title.toLowerCase().includes('map') ? 'battlemap' : 'image');
  const resolution = data.resolution || '4096 × 4096 (4K UHD)';
  const fileSize = data.fileSize || 'High Resolution';
  const gridInfo = data.gridInfo || (assetType === 'battlemap' ? '30 × 30 Square Grid' : undefined);
  const licenseNote = data.licenseNote || 'Free for personal & TTRPG campaign use';

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);

  const handleDownload = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (isDownloading) return;

    setIsDownloading(true);
    setDownloadSuccess(false);

    try {
      const success = await downloadAssetFile(downloadUrl, filename);
      if (success) {
        setDownloadSuccess(true);
        setTimeout(() => setDownloadSuccess(false), 4000);
      }
    } catch (err) {
      console.error("Error initiating asset download:", err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyLink = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const fullUrl = downloadUrl.startsWith('http') ? downloadUrl : `${window.location.origin}${downloadUrl.startsWith('/') ? '' : '/'}${downloadUrl}`;
      navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      setCopiedLink(false);
    }
  };

  const getBadgeIcon = () => {
    switch (assetType) {
      case 'battlemap':
      case 'map':
        return <Map size={13} className="text-amber-500" />;
      case 'handout':
        return <Sparkles size={13} className="text-purple-500" />;
      default:
        return <ImageIcon size={13} className="text-emerald-500" />;
    }
  };

  const primaryColor = brandSettings?.primaryColor || '#D97706';

  return (
    <>
      <div 
        className={cn(
          "w-full rounded-3xl transition-all duration-300 overflow-hidden text-left relative",
          standaloneCard 
            ? "bg-gradient-to-br from-stone-900 via-stone-925 to-stone-950 text-white border border-amber-500/30 shadow-xl my-8 p-6 sm:p-8"
            : "bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-sm p-6 sm:p-8 my-8"
        )}
      >
        {/* Glow Accent Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-stone-200/60 dark:border-stone-800/80">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
              {getBadgeIcon()}
              <span>{assetType.toUpperCase()} • DOWNLOADABLE ASSET</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
              <Shield size={10} />
              <span>FREE TO USE</span>
            </span>
          </div>

          <div className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
            {filename}
          </div>
        </div>

        {/* Content Body Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center pt-6">
          {/* Visual Preview (7 Cols) */}
          <div className="lg:col-span-7 relative group">
            <div className="relative aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-stone-950 shadow-md">
              <img
                src={previewUrl}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500 filter brightness-[0.95]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-4" />
              
              {/* Quick Lightbox / Zoom Action */}
              <button
                type="button"
                onClick={() => setShowLightbox(true)}
                className="absolute bottom-3 right-3 bg-black/75 hover:bg-black text-white px-3 py-1.5 rounded-xl text-xs font-bold font-mono flex items-center gap-1.5 backdrop-blur-md border border-white/20 transition-all shadow-md cursor-pointer hover:scale-105"
                title="Preview full image / map in high resolution"
              >
                <ZoomIn size={13} />
                <span>Full Size</span>
              </button>

              {/* Grid or Resolution Indicator Overlay */}
              <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-md text-amber-300 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border border-white/10 flex items-center gap-1.5">
                <Grid size={11} />
                <span>{resolution}</span>
              </div>
            </div>
          </div>

          {/* Details & Download CTA (5 Cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
            <div className="space-y-2.5">
              <h3 className="text-xl sm:text-2xl font-black font-heading tracking-tight leading-snug text-stone-900 dark:text-stone-100">
                {title}
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed font-sans">
                {subtitle}
              </p>
            </div>

            {/* Technical Specifications Pills */}
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-stone-50 dark:bg-stone-800/50 p-3.5 rounded-2xl border border-stone-200/80 dark:border-stone-700/60">
              <div>
                <span className="text-stone-400 dark:text-stone-500 block text-[9px] uppercase tracking-wider font-bold">Resolution</span>
                <span className="font-bold text-stone-800 dark:text-stone-200">{resolution}</span>
              </div>
              <div>
                <span className="text-stone-400 dark:text-stone-500 block text-[9px] uppercase tracking-wider font-bold">File Format</span>
                <span className="font-bold text-stone-800 dark:text-stone-200">Lossless PNG</span>
              </div>
              {gridInfo && (
                <div>
                  <span className="text-stone-400 dark:text-stone-500 block text-[9px] uppercase tracking-wider font-bold">Grid Spec</span>
                  <span className="font-bold text-amber-700 dark:text-amber-400">{gridInfo}</span>
                </div>
              )}
              <div>
                <span className="text-stone-400 dark:text-stone-500 block text-[9px] uppercase tracking-wider font-bold">Licensing</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">Personal & RPG Use</span>
              </div>
            </div>

            {/* License Note Disclaimer */}
            <p className="text-[11px] text-stone-500 dark:text-stone-400 italic">
              ℹ️ {licenseNote}
            </p>

            {/* Actions: Download Button & Secondary Actions */}
            <div className="space-y-2.5 pt-1">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleDownload}
                disabled={isDownloading}
                className={cn(
                  "w-full min-h-[48px] py-3 px-5 rounded-2xl font-heading font-black text-sm flex items-center justify-center gap-2.5 shadow-lg transition-all cursor-pointer",
                  downloadSuccess
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30 ring-2 ring-emerald-400"
                    : "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/25 active:bg-amber-700"
                )}
                style={!downloadSuccess ? { backgroundColor: primaryColor } : undefined}
                title="Download this predetermined file directly to your device"
              >
                {isDownloading ? (
                  <>
                    <Loader2 size={18} className="animate-spin text-white" />
                    <span>Preparing Download...</span>
                  </>
                ) : downloadSuccess ? (
                  <>
                    <Check size={18} className="text-white" />
                    <span>Downloaded Successfully!</span>
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    <span>{buttonText}</span>
                  </>
                )}
              </motion.button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLightbox(true)}
                  className="flex-1 py-2 px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ZoomIn size={14} />
                  <span>Preview Full</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex-1 py-2 px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Copy direct download link"
                >
                  {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  <span>{copiedLink ? "Link Copied!" : "Copy Link"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {showLightbox && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
            {/* Top Toolbar */}
            <div className="w-full max-w-6xl flex items-center justify-between pb-3 text-white border-b border-white/10 mb-4">
              <div className="space-y-0.5">
                <h4 className="text-base font-bold font-heading">{title}</h4>
                <p className="text-xs text-stone-400 font-mono">{resolution} • {filename}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  <span>{buttonText}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLightbox(false)}
                  className="bg-stone-800 hover:bg-stone-700 text-white p-2 rounded-xl transition-colors cursor-pointer"
                  title="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Full Image Container */}
            <div className="relative max-w-6xl max-h-[80vh] overflow-auto rounded-2xl border border-white/15 bg-stone-950 flex items-center justify-center">
              <img
                src={previewUrl}
                alt={title}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[78vh] object-contain"
              />
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
