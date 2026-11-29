import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Sparkles, 
  Upload, 
  Download, 
  Copy, 
  Check, 
  RefreshCw, 
  Sliders, 
  FileText, 
  Zap, 
  TrendingDown, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Eye, 
  Search, 
  Filter, 
  Settings, 
  Maximize2, 
  Layers,
  ArrowRight,
  HardDrive,
  Cpu,
  Info,
  ExternalLink,
  Save,
  Image as ImageIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { 
  compressImage, 
  auditImage, 
  optimizeImage, 
  formatBytes, 
  estimateBase64Bytes, 
  isWebPSupported, 
  getImagePolicy, 
  saveImagePolicy, 
  ImageAuditMetrics, 
  ImageOptimizationResult, 
  ImageOptimizationPolicy 
} from '../utils/imageCompressor';
import { KNOWN_SITE_FILLER_IMAGES } from './AdminFillerMediaManager';
import { SEED_POSTS } from '../data/seedPosts';
import { FAVICON_PRESETS } from '../data/faviconPresets';

export interface AdminImageOptimizerProps {
  availableProducts?: any[];
  brandSettings?: any;
  onUpdateBranding?: (updated: any) => Promise<void> | void;
  onNavigateToTab?: (tabId: string) => void;
}

interface AuditedImageItem {
  id: string;
  name: string;
  sourceType: 'product' | 'gallery' | 'blog' | 'brand' | 'filler';
  sourceLabel: string;
  url: string;
  metrics: ImageAuditMetrics | null;
  isLoadingMetrics: boolean;
  optimizedResult?: ImageOptimizationResult | null;
}

export const AdminImageOptimizer: React.FC<AdminImageOptimizerProps> = ({
  availableProducts = [],
  brandSettings,
  onUpdateBranding,
  onNavigateToTab
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'audit' | 'workbench' | 'batch' | 'policy'>('audit');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'needs_optimization' | 'heavy' | 'optimal'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'product' | 'gallery' | 'blog' | 'brand' | 'filler'>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | 'png' | 'jpeg' | 'webp' | 'svg'>('all');

  // Interactive Workbench States
  const [workbenchInputUrl, setWorkbenchInputUrl] = useState<string>('');
  const [workbenchSourceName, setWorkbenchSourceName] = useState<string>('Custom Upload');
  const [workbenchQuality, setWorkbenchQuality] = useState<number>(82);
  const [workbenchFormat, setWorkbenchFormat] = useState<'webp' | 'jpeg' | 'png'>('webp');
  const [workbenchMaxDim, setWorkbenchMaxDim] = useState<number>(1600);
  const [isOptimizingWorkbench, setIsOptimizingWorkbench] = useState<boolean>(false);
  const [workbenchResult, setWorkbenchResult] = useState<ImageOptimizationResult | null>(null);
  const [workbenchAudit, setWorkbenchAudit] = useState<ImageAuditMetrics | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [previewZoomModal, setPreviewZoomModal] = useState<{ url: string; title: string } | null>(null);

  // Policy Settings
  const [policy, setPolicy] = useState<ImageOptimizationPolicy>(getImagePolicy);
  const [policySavedToast, setPolicySavedToast] = useState(false);

  // Batch Optimization State
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchTotal, setBatchTotal] = useState(0);
  const [batchCurrentName, setBatchCurrentName] = useState('');
  const [batchSavedBytes, setBatchSavedBytes] = useState(0);
  const [batchSuccessCount, setBatchSuccessCount] = useState(0);

  // Master Audited Items list
  const [auditedItems, setAuditedItems] = useState<AuditedImageItem[]>([]);
  const [isAuditingSite, setIsAuditingSite] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initial Assembly of all site images
  useEffect(() => {
    buildSiteImageCatalog();
  }, [availableProducts, brandSettings]);

  const buildSiteImageCatalog = async () => {
    setIsAuditingSite(true);
    const items: AuditedImageItem[] = [];

    // 1. Brand & Site Builder Assets
    if (brandSettings?.logoUrl) {
      items.push({
        id: 'brand-logo',
        name: brandSettings.companyName ? `${brandSettings.companyName} Guild Crest Logo` : 'Guild Crest Logo',
        sourceType: 'brand',
        sourceLabel: 'Brand Header Logo',
        url: brandSettings.logoUrl,
        metrics: null,
        isLoadingMetrics: true
      });
    }

    if (brandSettings?.faviconUrl) {
      items.push({
        id: 'brand-favicon',
        name: 'Browser Tab Favicon & App Icon',
        sourceType: 'brand',
        sourceLabel: 'Favicon & App Icon',
        url: brandSettings.faviconUrl,
        metrics: null,
        isLoadingMetrics: true
      });
    }

    if (brandSettings?.heroBannerUrl) {
      items.push({
        id: 'brand-hero',
        name: 'Homepage Hero Showcase Banner',
        sourceType: 'brand',
        sourceLabel: 'Hero Main Banner',
        url: brandSettings.heroBannerUrl,
        metrics: null,
        isLoadingMetrics: true
      });
    }

    if (Array.isArray(brandSettings?.heroSlides)) {
      brandSettings.heroSlides.forEach((slide: any, idx: number) => {
        if (slide?.imageUrl) {
          items.push({
            id: `brand-slide-${idx}`,
            name: slide.title || `Hero Carousel Slide #${idx + 1}`,
            sourceType: 'brand',
            sourceLabel: 'Carousel Slide',
            url: slide.imageUrl,
            metrics: null,
            isLoadingMetrics: true
          });
        }
      });
    }

    // 2. Catalog Products & Printify/Gelato Mockups
    availableProducts.forEach((prod: any, idx: number) => {
      const img = prod.image || prod.imageUrl || (Array.isArray(prod.images) ? prod.images[0] : null);
      if (img && typeof img === 'string') {
        items.push({
          id: `prod-${prod.id || idx}`,
          name: prod.title || prod.name || `Catalog Miniature Artifact #${idx + 1}`,
          sourceType: 'product',
          sourceLabel: 'Catalog Product',
          url: img,
          metrics: null,
          isLoadingMetrics: true
        });
      }

      // Check additional variant images
      if (Array.isArray(prod.images) && prod.images.length > 1) {
        prod.images.slice(1, 3).forEach((extraImg: string, eIdx: number) => {
          if (extraImg && typeof extraImg === 'string' && extraImg !== img) {
            items.push({
              id: `prod-extra-${prod.id || idx}-${eIdx}`,
              name: `${prod.title || 'Product'} (Angle View #${eIdx + 2})`,
              sourceType: 'product',
              sourceLabel: 'Variant Mockup',
              url: extraImg,
              metrics: null,
              isLoadingMetrics: true
            });
          }
        });
      }
    });

    // 3. Blog Post Hero Banners
    SEED_POSTS.forEach((post) => {
      if (post.heroImage) {
        items.push({
          id: `blog-${post.id}`,
          name: post.title,
          sourceType: 'blog',
          sourceLabel: 'Chronicle Banner',
          url: post.heroImage,
          metrics: null,
          isLoadingMetrics: true
        });
      }
    });

    // Check localStorage custom blog posts
    try {
      const localPosts = localStorage.getItem('fantasy_forge_vault_posts');
      if (localPosts) {
        const parsed = JSON.parse(localPosts);
        if (Array.isArray(parsed)) {
          parsed.forEach((p: any) => {
            if (p.heroImage) {
              items.push({
                id: `blog-local-${p.id}`,
                name: p.title || 'Custom Chronicle Post',
                sourceType: 'blog',
                sourceLabel: 'Custom Chronicle',
                url: p.heroImage,
                metrics: null,
                isLoadingMetrics: true
              });
            }
          });
        }
      }
    } catch {
      // ignore
    }

    // 4. Known Site Filler & Showcase Media
    KNOWN_SITE_FILLER_IMAGES.forEach((filler) => {
      items.push({
        id: `filler-${filler.id}`,
        name: filler.name,
        sourceType: 'filler',
        sourceLabel: filler.location,
        url: filler.url,
        metrics: null,
        isLoadingMetrics: true
      });
    });

    // Set initial items list
    setAuditedItems(items);

    // Audit images in chunks to avoid blocking main thread
    const updated = [...items];
    for (let i = 0; i < updated.length; i++) {
      try {
        const metrics = await auditImage(updated[i].url);
        updated[i].metrics = metrics;
        updated[i].isLoadingMetrics = false;
        // update incrementally
        if (i % 3 === 0 || i === updated.length - 1) {
          setAuditedItems([...updated]);
        }
      } catch (e) {
        updated[i].isLoadingMetrics = false;
      }
    }
    setIsAuditingSite(false);
  };

  // Re-run audit for single item
  const handleReauditItem = async (itemId: string) => {
    setAuditedItems(prev => prev.map(item => item.id === itemId ? { ...item, isLoadingMetrics: true } : item));
    const target = auditedItems.find(i => i.id === itemId);
    if (!target) return;
    const metrics = await auditImage(target.url);
    setAuditedItems(prev => prev.map(item => item.id === itemId ? { ...item, metrics, isLoadingMetrics: false } : item));
  };

  // Quick Optimize Item from Audit Table
  const handleQuickOptimizeItem = async (item: AuditedImageItem) => {
    setAuditedItems(prev => prev.map(i => i.id === item.id ? { ...i, isLoadingMetrics: true } : i));
    const res = await optimizeImage(item.url, {
      format: 'webp',
      quality: 0.82,
      maxWidth: 1600,
      maxHeight: 1600
    });
    const newMetrics = await auditImage(res.dataUrl);
    setAuditedItems(prev => prev.map(i => i.id === item.id ? { 
      ...i, 
      optimizedResult: res, 
      metrics: newMetrics, 
      isLoadingMetrics: false 
    } : i));
  };

  // Load into Workbench
  const handleLoadIntoWorkbench = (item: AuditedImageItem) => {
    setWorkbenchInputUrl(item.url);
    setWorkbenchSourceName(item.name);
    setActiveSubTab('workbench');
    triggerWorkbenchOptimization(item.url, workbenchFormat, workbenchQuality, workbenchMaxDim);
  };

  // Workbench Optimization Runner
  const triggerWorkbenchOptimization = async (
    url: string, 
    fmt: 'webp' | 'jpeg' | 'png', 
    q: number, 
    maxDim: number
  ) => {
    if (!url) return;
    setIsOptimizingWorkbench(true);
    try {
      const [audit, res] = await Promise.all([
        auditImage(url),
        optimizeImage(url, {
          format: fmt,
          quality: q / 100,
          maxWidth: maxDim,
          maxHeight: maxDim
        })
      ]);
      setWorkbenchAudit(audit);
      setWorkbenchResult(res);
    } catch (err) {
      console.error('Workbench optimization error:', err);
    } finally {
      setIsOptimizingWorkbench(false);
    }
  };

  // Handle Drag & Drop in Workbench
  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processUploadedFile(e.dataTransfer.files[0]);
    }
  };

  const processUploadedFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setWorkbenchInputUrl(dataUrl);
      setWorkbenchSourceName(file.name);
      triggerWorkbenchOptimization(dataUrl, workbenchFormat, workbenchQuality, workbenchMaxDim);
    };
    reader.readAsDataURL(file);
  };

  // 1-Click Batch Optimizer
  const handleRunBatchOptimization = async () => {
    const candidates = auditedItems.filter(i => {
      if (!i.metrics) return false;
      return i.metrics.sizeBytes > 250 * 1024 || (i.metrics.format === 'png' && !i.metrics.hasAlpha) || i.metrics.format === 'jpeg';
    });

    if (candidates.length === 0) {
      alert('All site images are already well-optimized! No heavy assets found.');
      return;
    }

    setIsBatchRunning(true);
    setBatchTotal(candidates.length);
    setBatchProgress(0);
    setBatchSavedBytes(0);
    setBatchSuccessCount(0);

    let totalSaved = 0;
    let successful = 0;

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      setBatchCurrentName(candidate.name);
      try {
        const res = await optimizeImage(candidate.url, {
          format: 'webp',
          quality: 0.82,
          maxWidth: 1600,
          maxHeight: 1600
        });

        totalSaved += res.savingsBytes;
        successful++;
        setBatchSavedBytes(totalSaved);
        setBatchSuccessCount(successful);

        // Update in master state
        const newMetrics = await auditImage(res.dataUrl);
        setAuditedItems(prev => prev.map(item => item.id === candidate.id ? {
          ...item,
          optimizedResult: res,
          metrics: newMetrics
        } : item));
      } catch (err) {
        console.warn(`Failed optimizing ${candidate.name}:`, err);
      }
      setBatchProgress(i + 1);
      // Brief pause to allow UI repainting
      await new Promise(r => setTimeout(r, 60));
    }

    setIsBatchRunning(false);
  };

  // Filtered Items for Audit Table
  const filteredItems = useMemo(() => {
    return auditedItems.filter(item => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchSource = item.sourceLabel.toLowerCase().includes(q);
        if (!matchName && !matchSource) return false;
      }

      // Status
      if (statusFilter === 'needs_optimization' && item.metrics && item.metrics.isOptimal) return false;
      if (statusFilter === 'heavy' && item.metrics && item.metrics.sizeBytes <= 350 * 1024) return false;
      if (statusFilter === 'optimal' && item.metrics && !item.metrics.isOptimal) return false;

      // Source
      if (sourceFilter !== 'all' && item.sourceType !== sourceFilter) return false;

      // Format
      if (formatFilter !== 'all' && item.metrics && item.metrics.format !== formatFilter) return false;

      return true;
    });
  }, [auditedItems, searchQuery, statusFilter, sourceFilter, formatFilter]);

  // Global Aggregate Metrics
  const aggregateMetrics = useMemo(() => {
    let totalBytes = 0;
    let potentialSavings = 0;
    let heavyCount = 0;
    let optimalCount = 0;
    let webpCount = 0;
    let totalAudited = 0;
    let totalScoreSum = 0;

    auditedItems.forEach(item => {
      if (item.metrics) {
        totalAudited++;
        totalBytes += item.metrics.sizeBytes;
        totalScoreSum += item.metrics.optimizationScore;
        if (item.metrics.sizeBytes > 350 * 1024) heavyCount++;
        if (item.metrics.isOptimal) optimalCount++;
        if (item.metrics.format === 'webp' || item.metrics.format === 'avif' || item.metrics.format === 'svg') webpCount++;
        
        if (item.metrics.potentialSavingsPercent > 0) {
          potentialSavings += item.metrics.sizeBytes * (item.metrics.potentialSavingsPercent / 100);
        }
      }
    });

    const avgScore = totalAudited > 0 ? Math.round(totalScoreSum / totalAudited) : 100;
    const modernFormatRate = totalAudited > 0 ? Math.round((webpCount / totalAudited) * 100) : 0;

    return {
      totalBytes,
      totalBytesFormatted: formatBytes(totalBytes),
      potentialSavings,
      potentialSavingsFormatted: formatBytes(potentialSavings),
      heavyCount,
      optimalCount,
      totalAudited,
      avgScore,
      modernFormatRate
    };
  }, [auditedItems]);

  const handleSavePolicy = () => {
    saveImagePolicy(policy);
    if (onUpdateBranding) {
      onUpdateBranding({ imagePolicy: policy });
    }
    setPolicySavedToast(true);
    setTimeout(() => setPolicySavedToast(false), 3000);
  };

  const handleDownloadOptimized = (result: ImageOptimizationResult, filename: string) => {
    const a = document.createElement('a');
    a.href = result.dataUrl;
    const ext = result.format === 'jpeg' ? 'jpg' : result.format;
    const cleanName = filename.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    a.download = `${cleanName}-optimized.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyBase64 = (dataUrl: string) => {
    navigator.clipboard.writeText(dataUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-300">
      {/* Top Banner & Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-stone-850 to-amber-950/40 border border-amber-500/20 p-6 md:p-8 text-white shadow-2xl">
        <div className="absolute -right-16 -top-16 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5 animate-pulse text-amber-400" />
              <span>Core Web Vitals & Image Engine</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight font-serif text-amber-50">
              Image Optimizer & Health Audit Studio
            </h1>
            <p className="text-stone-300 text-sm md:text-base leading-relaxed">
              Audit image weight, convert heavy PNGs and JPEGs into next-gen <strong className="text-amber-300">WebP</strong>, 
              eliminate mobile lag, and dramatically improve Google Core Web Vitals (LCP) for your store.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => buildSiteImageCatalog()}
              disabled={isAuditingSite}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            >
              <RefreshCw className={cn("w-4 h-4 text-amber-400", isAuditingSite && "animate-spin")} />
              <span>{isAuditingSite ? 'Scanning Assets...' : 'Rescan Images'}</span>
            </button>

            <button
              onClick={() => setActiveSubTab('batch')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Sparkles className="w-4 h-4" />
              <span>1-Click Bulk Optimize</span>
            </button>
          </div>
        </div>

        {/* Global KPI Metrics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-6 border-t border-stone-800">
          <div className="bg-stone-800/60 backdrop-blur-md rounded-2xl p-4 border border-stone-700/50">
            <div className="flex items-center justify-between text-stone-400 text-xs font-semibold mb-1">
              <span>Health Score</span>
              <ShieldCheck className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className={cn(
                "text-2xl md:text-3xl font-black font-serif",
                aggregateMetrics.avgScore >= 85 ? "text-emerald-400" :
                aggregateMetrics.avgScore >= 70 ? "text-amber-400" : "text-rose-400"
              )}>
                {aggregateMetrics.avgScore}/100
              </span>
              <span className="text-[11px] text-stone-400 font-medium">
                {aggregateMetrics.avgScore >= 85 ? 'Grade A' : aggregateMetrics.avgScore >= 70 ? 'Grade B' : 'Needs Care'}
              </span>
            </div>
            <div className="w-full bg-stone-700/50 h-1.5 rounded-full mt-2 overflow-hidden">
              <div 
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  aggregateMetrics.avgScore >= 85 ? "bg-emerald-500" :
                  aggregateMetrics.avgScore >= 70 ? "bg-amber-500" : "bg-rose-500"
                )}
                style={{ width: `${aggregateMetrics.avgScore}%` }}
              />
            </div>
          </div>

          <div className="bg-stone-800/60 backdrop-blur-md rounded-2xl p-4 border border-stone-700/50">
            <div className="flex items-center justify-between text-stone-400 text-xs font-semibold mb-1">
              <span>Potential Savings</span>
              <TrendingDown className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl md:text-3xl font-black text-emerald-400 font-serif">
                {aggregateMetrics.potentialSavingsFormatted}
              </span>
            </div>
            <p className="text-[11px] text-stone-400 mt-1 truncate">
              From {aggregateMetrics.totalBytesFormatted} total bandwidth
            </p>
          </div>

          <div className="bg-stone-800/60 backdrop-blur-md rounded-2xl p-4 border border-stone-700/50">
            <div className="flex items-center justify-between text-stone-400 text-xs font-semibold mb-1">
              <span>Heavy Images</span>
              <AlertTriangle className={cn("w-4 h-4", aggregateMetrics.heavyCount > 0 ? "text-amber-400" : "text-emerald-400")} />
            </div>
            <div className="flex items-baseline gap-2">
              <span className={cn(
                "text-2xl md:text-3xl font-black font-serif",
                aggregateMetrics.heavyCount > 0 ? "text-amber-400" : "text-emerald-400"
              )}>
                {aggregateMetrics.heavyCount}
              </span>
              <span className="text-[11px] text-stone-400">
                assets &gt;350KB
              </span>
            </div>
            <p className="text-[11px] text-stone-400 mt-1 truncate">
              {aggregateMetrics.optimalCount} of {aggregateMetrics.totalAudited} optimal
            </p>
          </div>

          <div className="bg-stone-800/60 backdrop-blur-md rounded-2xl p-4 border border-stone-700/50">
            <div className="flex items-center justify-between text-stone-400 text-xs font-semibold mb-1">
              <span>Next-Gen Adoption</span>
              <Cpu className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl md:text-3xl font-black text-indigo-300 font-serif">
                {aggregateMetrics.modernFormatRate}%
              </span>
              <span className="text-[11px] text-stone-400">
                WebP / SVG
              </span>
            </div>
            <p className="text-[11px] text-stone-400 mt-1 truncate">
              {isWebPSupported() ? 'Browser WebP Ready' : 'Canvas Standard'}
            </p>
          </div>
        </div>
      </div>

      {/* Sub Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveSubTab('audit')}
            className={cn(
              "px-4 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeSubTab === 'audit'
                ? "bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20"
                : "bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
            )}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Site Image Audit</span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-black/10 dark:bg-white/10">
              {filteredItems.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab('workbench')}
            className={cn(
              "px-4 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeSubTab === 'workbench'
                ? "bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20"
                : "bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
            )}
          >
            <Sliders className="w-4 h-4" />
            <span>Optimizer Workbench</span>
          </button>

          <button
            onClick={() => setActiveSubTab('batch')}
            className={cn(
              "px-4 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeSubTab === 'batch'
                ? "bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20"
                : "bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
            )}
          >
            <Sparkles className="w-4 h-4" />
            <span>Bulk Optimizer</span>
          </button>

          <button
            onClick={() => setActiveSubTab('policy')}
            className={cn(
              "px-4 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap",
              activeSubTab === 'policy'
                ? "bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20"
                : "bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
            )}
          >
            <Settings className="w-4 h-4" />
            <span>Optimization Policies</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: SITE IMAGE HEALTH AUDIT                                           */}
      {/* ========================================================================= */}
      {activeSubTab === 'audit' && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl p-4 border border-stone-200 dark:border-stone-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search images by name or source..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Statuses</option>
                <option value="needs_optimization">Needs Optimization</option>
                <option value="heavy">Heavy (&gt;350 KB)</option>
                <option value="optimal">Already Optimal</option>
              </select>

              {/* Source Filter */}
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Sources</option>
                <option value="product">Catalog Products</option>
                <option value="blog">Chronicles & Blog</option>
                <option value="brand">Brand & Theme Assets</option>
                <option value="filler">Filler & Showcase</option>
              </select>

              {/* Format Filter */}
              <select
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Formats</option>
                <option value="png">PNG Only</option>
                <option value="jpeg">JPEG Only</option>
                <option value="webp">WebP Only</option>
                <option value="svg">SVG Only</option>
              </select>
            </div>
          </div>

          {/* Table / Grid View of Items */}
          <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between bg-stone-50/50 dark:bg-stone-800/30">
              <div className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                Audited Store Assets ({filteredItems.length})
              </div>
              <div className="text-xs text-stone-500">
                Click <strong className="text-amber-600 dark:text-amber-400">Optimize</strong> to convert heavy assets to WebP
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-12 text-center text-stone-500">
                <ImageIcon className="w-12 h-12 mx-auto stroke-1 text-stone-400 mb-3 opacity-50" />
                <p className="font-semibold text-stone-700 dark:text-stone-300">No images match your current filters</p>
                <p className="text-xs text-stone-400 mt-1">Try clearing your search query or selecting a different status.</p>
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {filteredItems.map((item) => {
                  const m = item.metrics;
                  const isHeavy = m ? m.sizeBytes > 350 * 1024 : false;
                  const isPngNonAlpha = m?.format === 'png' && !m.hasAlpha;

                  return (
                    <div 
                      key={item.id} 
                      className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/60 dark:hover:bg-stone-850/50 transition-colors"
                    >
                      {/* Left: Thumbnail & Details */}
                      <div className="flex items-start md:items-center gap-4 min-w-0">
                        {/* Thumbnail with Zoom button */}
                        <div className="relative group shrink-0 w-16 h-16 rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center">
                          <img 
                            src={item.optimizedResult ? item.optimizedResult.dataUrl : item.url} 
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform group-hover:scale-110"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <button
                            onClick={() => setPreviewZoomModal({ url: item.url, title: item.name })}
                            className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
                            title="Inspect Image"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Text info */}
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate max-w-xs md:max-w-md">
                              {item.name}
                            </h4>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                              {item.sourceLabel}
                            </span>
                            {item.optimizedResult && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                <span>Optimized ({item.optimizedResult.savingsPercent}% saved)</span>
                              </span>
                            )}
                          </div>

                          {/* Dimensions & Formats */}
                          <div className="flex items-center gap-3 text-xs text-stone-500 flex-wrap">
                            {item.isLoadingMetrics ? (
                              <span className="flex items-center gap-1.5 text-stone-400">
                                <RefreshCw className="w-3 h-3 animate-spin" />
                                <span>Measuring byte weight...</span>
                              </span>
                            ) : m ? (
                              <>
                                <span className="font-mono">{m.width} × {m.height} px</span>
                                <span>•</span>
                                <span className={cn(
                                  "font-bold uppercase tracking-wider px-1.5 py-0.5 rounded text-[10px]",
                                  m.format === 'webp' ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300" :
                                  m.format === 'svg' ? "bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300" :
                                  m.format === 'png' ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300" :
                                  "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300"
                                )}>
                                  {m.format}
                                </span>
                                <span>•</span>
                                <span className={cn(
                                  "font-bold font-mono",
                                  isHeavy ? "text-rose-600 dark:text-rose-400" :
                                  m.sizeBytes > 200 * 1024 ? "text-amber-600 dark:text-amber-400" :
                                  "text-emerald-600 dark:text-emerald-400"
                                )}>
                                  {m.sizeFormatted}
                                </span>
                                {m.hasAlpha && (
                                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">
                                    [Alpha Transparency]
                                  </span>
                                )}
                              </>
                            ) : (
                              <span>Metrics unavailable</span>
                            )}
                          </div>

                          {/* Warnings / Recommendations */}
                          {m && m.issues.length > 0 && !item.optimizedResult && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1.5 font-medium">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span className="truncate">{m.issues[0]}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                        <button
                          onClick={() => handleLoadIntoWorkbench(item)}
                          className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Tune in Workbench</span>
                        </button>

                        <button
                          onClick={() => handleQuickOptimizeItem(item)}
                          disabled={item.isLoadingMetrics || m?.format === 'webp'}
                          className={cn(
                            "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm",
                            m?.format === 'webp'
                              ? "bg-stone-100 dark:bg-stone-800 text-stone-400 cursor-not-allowed"
                              : "bg-amber-500 hover:bg-amber-400 text-stone-950 active:scale-95"
                          )}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>{item.optimizedResult ? 'Re-Optimize' : 'Optimize to WebP'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INTERACTIVE OPTIMIZER WORKBENCH                                   */}
      {/* ========================================================================= */}
      {activeSubTab === 'workbench' && (
        <div className="space-y-8">
          {/* Drag & Drop File Ingest Box */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleFileDrop}
            className={cn(
              "border-2 border-dashed rounded-3xl p-8 md:p-12 text-center transition-all duration-300 relative cursor-pointer",
              dragActive 
                ? "border-amber-500 bg-amber-500/10 scale-[1.01]" 
                : "border-stone-300 dark:border-stone-700 hover:border-amber-400 bg-stone-50 dark:bg-stone-900/60"
            )}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  processUploadedFile(e.target.files[0]);
                }
              }}
              accept="image/*"
              className="hidden"
            />
            <div className="max-w-md mx-auto space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto shadow-inner">
                <Upload className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 font-serif">
                Drag and drop any image file to optimize
              </h3>
              <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400 leading-relaxed">
                Supports PNG, JPEG, WebP, AVIF, and SVG. Inspect exact byte reduction, resize dimensions, and convert to modern WebP in real time.
              </p>
              <div className="pt-2">
                <span className="px-4 py-2 rounded-xl bg-amber-500 text-stone-950 text-xs font-bold shadow-md shadow-amber-500/20 inline-block">
                  Browse From Device
                </span>
              </div>
            </div>
          </div>

          {/* Workbench Controls & Split Viewer */}
          {workbenchInputUrl ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Visual Comparison (8 Cols) */}
              <div className="lg:col-span-8 space-y-6">
                <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                      <Eye className="w-4 h-4 text-amber-500" />
                      <span>Side-by-Side Comparison</span>
                    </h3>
                    {workbenchResult && (
                      <div className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-300 dark:border-emerald-800 flex items-center gap-1.5">
                        <TrendingDown className="w-3.5 h-3.5" />
                        <span>Saved {workbenchResult.savingsPercent}% ({formatBytes(workbenchResult.savingsBytes)})</span>
                      </div>
                    )}
                  </div>

                  {/* Visual Side-by-Side Container */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Left: Original */}
                    <div className="rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden bg-stone-100 dark:bg-stone-950 flex flex-col">
                      <div className="p-3 bg-stone-200/60 dark:bg-stone-900 text-xs font-bold flex items-center justify-between text-stone-700 dark:text-stone-300 border-b border-stone-200 dark:border-stone-800">
                        <span>Original Asset</span>
                        {workbenchAudit && (
                          <span className="font-mono text-stone-500">
                            {workbenchAudit.sizeFormatted} • {workbenchAudit.width}×{workbenchAudit.height}
                          </span>
                        )}
                      </div>
                      <div className="p-4 flex-1 flex items-center justify-center min-h-[260px] max-h-[360px] bg-checkered">
                        <img
                          src={workbenchInputUrl}
                          alt="Original Preview"
                          className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
                        />
                      </div>
                      {workbenchAudit && (
                        <div className="p-3 bg-stone-50 dark:bg-stone-900/60 text-[11px] text-stone-500 border-t border-stone-200 dark:border-stone-800">
                          Format: <strong className="uppercase">{workbenchAudit.format}</strong> • Ratio: {workbenchAudit.aspectRatioLabel}
                        </div>
                      )}
                    </div>

                    {/* Right: Optimized Result */}
                    <div className="rounded-2xl border-2 border-emerald-500/40 dark:border-emerald-500/30 overflow-hidden bg-stone-100 dark:bg-stone-950 flex flex-col relative">
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-bold flex items-center justify-between text-emerald-800 dark:text-emerald-300 border-b border-emerald-200 dark:border-emerald-800/50">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Optimized Output</span>
                        </span>
                        {workbenchResult && (
                          <span className="font-mono font-bold">
                            {formatBytes(workbenchResult.optimizedSize)} • {workbenchResult.width}×{workbenchResult.height}
                          </span>
                        )}
                      </div>

                      <div className="p-4 flex-1 flex items-center justify-center min-h-[260px] max-h-[360px] bg-checkered">
                        {isOptimizingWorkbench ? (
                          <div className="text-center space-y-2">
                            <RefreshCw className="w-8 h-8 animate-spin text-amber-500 mx-auto" />
                            <p className="text-xs text-stone-500 font-medium">Compressing & re-encoding...</p>
                          </div>
                        ) : workbenchResult ? (
                          <img
                            src={workbenchResult.dataUrl}
                            alt="Optimized Preview"
                            className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
                          />
                        ) : null}
                      </div>

                      {workbenchResult && (
                        <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 text-[11px] text-emerald-700 dark:text-emerald-400 border-t border-emerald-200 dark:border-emerald-800/50 flex items-center justify-between">
                          <span>Output: <strong className="uppercase font-bold">{workbenchResult.format}</strong> ({workbenchQuality}% quality)</span>
                          <span className="font-mono">{workbenchResult.durationMs}ms speed</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions under preview */}
                  {workbenchResult && (
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-stone-500">
                        Ready to deploy or export for your web store.
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopyBase64(workbenchResult.dataUrl)}
                          className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedUrl ? 'Copied Data URL!' : 'Copy Base64 URL'}</span>
                        </button>

                        <button
                          onClick={() => handleDownloadOptimized(workbenchResult, workbenchSourceName)}
                          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download .WebP File</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Tuning Controls (4 Cols) */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-sm space-y-6">
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-500" />
                    <span>Optimization Tuning</span>
                  </h3>

                  {/* Target Format */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                      Target Format
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => {
                          setWorkbenchFormat('webp');
                          triggerWorkbenchOptimization(workbenchInputUrl, 'webp', workbenchQuality, workbenchMaxDim);
                        }}
                        className={cn(
                          "py-2 rounded-xl text-xs font-bold transition-all border",
                          workbenchFormat === 'webp'
                            ? "bg-amber-500 text-stone-950 border-amber-600 shadow-sm"
                            : "bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700"
                        )}
                      >
                        WebP (Best)
                      </button>
                      <button
                        onClick={() => {
                          setWorkbenchFormat('jpeg');
                          triggerWorkbenchOptimization(workbenchInputUrl, 'jpeg', workbenchQuality, workbenchMaxDim);
                        }}
                        className={cn(
                          "py-2 rounded-xl text-xs font-bold transition-all border",
                          workbenchFormat === 'jpeg'
                            ? "bg-amber-500 text-stone-950 border-amber-600 shadow-sm"
                            : "bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700"
                        )}
                      >
                        JPEG
                      </button>
                      <button
                        onClick={() => {
                          setWorkbenchFormat('png');
                          triggerWorkbenchOptimization(workbenchInputUrl, 'png', workbenchQuality, workbenchMaxDim);
                        }}
                        className={cn(
                          "py-2 rounded-xl text-xs font-bold transition-all border",
                          workbenchFormat === 'png'
                            ? "bg-amber-500 text-stone-950 border-amber-600 shadow-sm"
                            : "bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700"
                        )}
                      >
                        PNG
                      </button>
                    </div>
                  </div>

                  {/* Quality Presets & Slider */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                        Compression Quality
                      </label>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        {workbenchQuality}%
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <button
                        onClick={() => {
                          setWorkbenchQuality(65);
                          triggerWorkbenchOptimization(workbenchInputUrl, workbenchFormat, 65, workbenchMaxDim);
                        }}
                        className={cn(
                          "py-1.5 rounded-lg font-semibold transition-colors border",
                          workbenchQuality === 65 
                            ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-400" 
                            : "bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700"
                        )}
                      >
                        Fast (65%)
                      </button>
                      <button
                        onClick={() => {
                          setWorkbenchQuality(82);
                          triggerWorkbenchOptimization(workbenchInputUrl, workbenchFormat, 82, workbenchMaxDim);
                        }}
                        className={cn(
                          "py-1.5 rounded-lg font-semibold transition-colors border",
                          workbenchQuality === 82 
                            ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-400" 
                            : "bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700"
                        )}
                      >
                        Balanced (82%)
                      </button>
                      <button
                        onClick={() => {
                          setWorkbenchQuality(92);
                          triggerWorkbenchOptimization(workbenchInputUrl, workbenchFormat, 92, workbenchMaxDim);
                        }}
                        className={cn(
                          "py-1.5 rounded-lg font-semibold transition-colors border",
                          workbenchQuality === 92 
                            ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-400" 
                            : "bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700"
                        )}
                      >
                        High (92%)
                      </button>
                    </div>

                    <input
                      type="range"
                      min="20"
                      max="100"
                      value={workbenchQuality}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setWorkbenchQuality(val);
                      }}
                      onMouseUp={() => triggerWorkbenchOptimization(workbenchInputUrl, workbenchFormat, workbenchQuality, workbenchMaxDim)}
                      onTouchEnd={() => triggerWorkbenchOptimization(workbenchInputUrl, workbenchFormat, workbenchQuality, workbenchMaxDim)}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  {/* Max Dimension Presets */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                      Max Resolution Bounds
                    </label>
                    <select
                      value={workbenchMaxDim}
                      onChange={(e) => {
                        const dim = parseInt(e.target.value);
                        setWorkbenchMaxDim(dim);
                        triggerWorkbenchOptimization(workbenchInputUrl, workbenchFormat, workbenchQuality, dim);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="1920">1920px (Full HD Display)</option>
                      <option value="1600">1600px (Retina Standard - Recommended)</option>
                      <option value="1200">1200px (Article & Hero Banner)</option>
                      <option value="800">800px (E-Commerce Product Card)</option>
                      <option value="400">400px (Avatar / Thumbnail)</option>
                    </select>
                  </div>

                  {/* Core Web Vitals Note */}
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-300 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>WebP Advantage</span>
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90">
                      WebP maintains full alpha channel transparency while shrinking file sizes by 30-80% compared to legacy PNG and JPEG.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-stone-900 rounded-3xl p-8 border border-stone-200 dark:border-stone-800 text-center text-stone-500">
              <p className="text-sm font-semibold">Select an image above or click "Tune in Workbench" from the Audit table.</p>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: BULK BATCH OPTIMIZER                                               */}
      {/* ========================================================================= */}
      {activeSubTab === 'batch' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 md:p-8 border border-stone-200 dark:border-stone-800 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  <span>1-Click Full Site Bulk Optimizer</span>
                </h3>
                <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400">
                  Process all unoptimized custom images, banners, and catalog thumbnails across the store into lightweight WebP format.
                </p>
              </div>

              <button
                onClick={handleRunBatchOptimization}
                disabled={isBatchRunning}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-sm shadow-xl shadow-amber-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 flex items-center gap-2 self-start md:self-center"
              >
                <Zap className={cn("w-4 h-4", isBatchRunning && "animate-spin")} />
                <span>{isBatchRunning ? 'Optimizing Live...' : 'Start Full Site Batch'}</span>
              </button>
            </div>

            {/* Batch Progress Bar */}
            {isBatchRunning && (
              <div className="p-5 rounded-2xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-stone-700 dark:text-stone-300">
                    Optimizing: <strong className="text-amber-500">{batchCurrentName}</strong>
                  </span>
                  <span className="font-mono text-stone-500">
                    {batchProgress} / {batchTotal} ({Math.round((batchProgress / batchTotal) * 100)}%)
                  </span>
                </div>

                <div className="w-full bg-stone-200 dark:bg-stone-700 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-amber-500 h-full rounded-full transition-all duration-300"
                    style={{ width: `${(batchProgress / batchTotal) * 100}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-stone-500 pt-1">
                  <span>Processed {batchSuccessCount} images</span>
                  <span className="text-emerald-500 font-bold font-mono">
                    +{formatBytes(batchSavedBytes)} Bandwidth Saved
                  </span>
                </div>
              </div>
            )}

            {/* Success Summary if completed */}
            {!isBatchRunning && batchSuccessCount > 0 && (
              <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span>Batch Optimization Complete!</span>
                </div>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  Successfully converted <strong>{batchSuccessCount}</strong> assets to WebP, saving <strong>{formatBytes(batchSavedBytes)}</strong> of store bandwidth and accelerating mobile loading!
                </p>
              </div>
            )}

            {/* Candidate List preview */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                Unoptimized Target Assets ({auditedItems.filter(i => i.metrics && (!i.metrics.isOptimal || i.metrics.sizeBytes > 300 * 1024)).length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {auditedItems
                  .filter(i => i.metrics && (!i.metrics.isOptimal || i.metrics.sizeBytes > 300 * 1024))
                  .slice(0, 9)
                  .map(item => (
                    <div 
                      key={item.id}
                      className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 flex items-center gap-3"
                    >
                      <img 
                        src={item.url} 
                        alt={item.name} 
                        className="w-10 h-10 object-cover rounded-lg bg-stone-200 shrink-0" 
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-stone-800 dark:text-stone-200 truncate">{item.name}</p>
                        <p className="text-[11px] text-stone-500 font-mono">
                          {item.metrics?.sizeFormatted} • {item.metrics?.format.toUpperCase()}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: AUTOMATION POLICIES & CORE WEB VITALS RULES                       */}
      {/* ========================================================================= */}
      {activeSubTab === 'policy' && (
        <div className="space-y-6 max-w-4xl">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 md:p-8 border border-stone-200 dark:border-stone-800 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Settings className="w-5 h-5 text-amber-500" />
                <span>Storefront Image Optimization Policies</span>
              </h3>
              <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400 mt-1">
                Configure automated rules that trigger whenever users or administrators upload pictures, products, banners, or reviews.
              </p>
            </div>

            <div className="space-y-4 divide-y divide-stone-100 dark:divide-stone-800">
              {/* Toggle 1: Auto-optimize on upload */}
              <div className="pt-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-stone-800 dark:text-stone-200">
                    Auto-Optimize on Client Upload
                  </div>
                  <div className="text-xs text-stone-500">
                    Automatically downscale and compress new photos before saving to the database or storage.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={policy.autoOptimizeOnUpload}
                  onChange={(e) => setPolicy(prev => ({ ...prev, autoOptimizeOnUpload: e.target.checked }))}
                  className="w-5 h-5 accent-amber-500 rounded"
                />
              </div>

              {/* Toggle 2: Auto WebP Conversion */}
              <div className="pt-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-stone-800 dark:text-stone-200">
                    Automatic WebP Transcoding
                  </div>
                  <div className="text-xs text-stone-500">
                    Transcode uploaded JPEG and PNG assets directly to high-efficiency WebP.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={policy.autoWebPConversion}
                  onChange={(e) => setPolicy(prev => ({ ...prev, autoWebPConversion: e.target.checked }))}
                  className="w-5 h-5 accent-amber-500 rounded"
                />
              </div>

              {/* Toggle 3: Strip EXIF metadata */}
              <div className="pt-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-stone-800 dark:text-stone-200">
                    Strip Camera & GPS Metadata
                  </div>
                  <div className="text-xs text-stone-500">
                    Remove embedded EXIF geolocation and camera metadata to protect customer privacy and save bytes.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={policy.stripMetadata}
                  onChange={(e) => setPolicy(prev => ({ ...prev, stripMetadata: e.target.checked }))}
                  className="w-5 h-5 accent-amber-500 rounded"
                />
              </div>

              {/* Toggle 4: Enforce Native Lazy Loading */}
              <div className="pt-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-stone-800 dark:text-stone-200">
                    Enforce Native Lazy Loading & Async Decoding
                  </div>
                  <div className="text-xs text-stone-500">
                    Inject <code className="text-amber-500">loading="lazy"</code> and <code className="text-amber-500">decoding="async"</code> into all catalog and blog images.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={policy.enforceLazyLoading}
                  onChange={(e) => setPolicy(prev => ({ ...prev, enforceLazyLoading: e.target.checked }))}
                  className="w-5 h-5 accent-amber-500 rounded"
                />
              </div>

              {/* Dropdown: Max Upload Dimension */}
              <div className="pt-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-stone-800 dark:text-stone-200">
                    Default Upload Max Dimension
                  </div>
                  <div className="text-xs text-stone-500">
                    Images larger than this will be proportionally scaled down.
                  </div>
                </div>
                <select
                  value={policy.maxUploadDimension}
                  onChange={(e) => setPolicy(prev => ({ ...prev, maxUploadDimension: parseInt(e.target.value) }))}
                  className="px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs font-semibold"
                >
                  <option value="1920">1920px (Full HD)</option>
                  <option value="1600">1600px (Retina Standard)</option>
                  <option value="1200">1200px (Compact Standard)</option>
                </select>
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-6 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between">
              {policySavedToast ? (
                <span className="text-xs font-bold text-emerald-500 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>Policies saved and active!</span>
                </span>
              ) : <span />}

              <button
                onClick={handleSavePolicy}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Save Optimization Policies</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox / Zoom Modal */}
      {previewZoomModal && (
        <div 
          onClick={() => setPreviewZoomModal(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-stone-900 border border-stone-800 rounded-3xl max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="p-4 border-b border-stone-800 flex items-center justify-between text-white">
              <span className="font-bold text-sm truncate">{previewZoomModal.title}</span>
              <button 
                onClick={() => setPreviewZoomModal(null)}
                className="p-1 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-stone-950">
              <img 
                src={previewZoomModal.url} 
                alt={previewZoomModal.title} 
                className="max-h-[75vh] max-w-full object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminImageOptimizer;
