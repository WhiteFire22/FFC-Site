import React, { useState, useMemo } from 'react';
import { 
  Sparkles, 
  Check, 
  AlertTriangle, 
  XCircle, 
  CheckCircle2, 
  Copy, 
  RefreshCw, 
  Globe, 
  Tag, 
  Zap, 
  FileText, 
  ArrowRight, 
  Sliders,
  ChevronDown,
  ChevronUp,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { sanitizeBlogTags, stripHtmlForKeywordExtraction } from '../utils/blogTagSanitizer';

export interface SeoSuggestions {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  tags: string[];
  altText: string;
}

interface SeoAssistantWidgetProps {
  itemType: 'blog' | 'product' | 'page';
  title: string;
  description: string;
  content?: string;
  category?: string;
  currentMetaTitle?: string;
  currentMetaDescription?: string;
  currentKeywords?: string[];
  currentTags?: string[];
  currentAltText?: string;
  onApplySuggestions?: (suggestions: SeoSuggestions) => void;
  onAddTag?: (tag: string) => void;
  compact?: boolean;
  className?: string;
}

const COMMON_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'up', 'about', 'into', 'over', 'after', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
  'should', 'can', 'could', 'may', 'might', 'must', 'this', 'that', 'these', 'those',
  'your', 'our', 'my', 'their', 'its', 'how', 'what', 'why', 'where', 'when', 'who',
  'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no',
  'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very'
]);

export default function SeoAssistantWidget({
  itemType,
  title,
  description,
  content = '',
  category = '',
  currentMetaTitle = '',
  currentMetaDescription = '',
  currentKeywords = [],
  currentTags = [],
  currentAltText = '',
  onApplySuggestions,
  onAddTag,
  compact = false,
  className
}: SeoAssistantWidgetProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [activeTab, setActiveTab] = useState<'analyzer' | 'keywords' | 'preview'>('analyzer');

  // Real-time Content & SEO Analysis Engine
  const analysis = useMemo(() => {
    const plainContent = stripHtmlForKeywordExtraction(content);
    const plainDescription = stripHtmlForKeywordExtraction(description);
    const combinedText = `${title} ${plainDescription} ${plainContent} ${category}`.toLowerCase();
    
    // Extract words and frequency from clean plain text only
    const words = combinedText
      .replace(/[^\w\s-]/gi, ' ')
      .split(/\s+/)
      .map(w => w.replace(/^-+|-+$/g, ''))
      .filter(w => w.length > 2 && !COMMON_STOP_WORDS.has(w));

    const wordFreq: Record<string, number> = {};
    words.forEach(w => {
      wordFreq[w] = (wordFreq[w] || 0) + 1;
    });

    const topExtracted = sanitizeBlogTags(
      Object.entries(wordFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([word]) => word)
    ).slice(0, 10);

    // Contextual domain keywords
    const domainBonus = itemType === 'product'
      ? ['fantasy apparel', 'dnd gear', 'tabletop merch', 'fantasy forge', 'custom print']
      : ['quest guide', 'tabletop lore', 'adventurer gear', 'blacksmithing', 'guild chronicle'];

    const suggestedKeywords = Array.from(new Set([...topExtracted, ...domainBonus])).slice(0, 8);
    const suggestedTags = sanitizeBlogTags([
      ...topExtracted.slice(0, 5),
      category ? category.toLowerCase().replace(/\s+/g, '-') : ''
    ]);

    // Effective Title & Description (fallback to current or generated)
    const activeMetaTitle = currentMetaTitle || title;
    const activeMetaDesc = currentMetaDescription || description;

    // Audit Checks & Scoring
    const titleLen = activeMetaTitle.trim().length;
    const descLen = activeMetaDesc.trim().length;

    let score = 100;
    const issues: { type: 'critical' | 'warning' | 'good'; text: string; actionText?: string }[] = [];

    // Title Check
    if (titleLen === 0) {
      score -= 35;
      issues.push({ type: 'critical', text: 'Missing Meta Title', actionText: 'Add a 30-60 character page title' });
    } else if (titleLen < 30) {
      score -= 15;
      issues.push({ type: 'warning', text: `Meta Title is brief (${titleLen}/60 chars)`, actionText: 'Expand title with target keywords' });
    } else if (titleLen > 60) {
      score -= 10;
      issues.push({ type: 'warning', text: `Meta Title exceeds 60 chars (${titleLen}/60)`, actionText: 'Google will truncate long titles' });
    } else {
      issues.push({ type: 'good', text: `Optimal Meta Title length (${titleLen} chars)` });
    }

    // Description Check
    if (descLen === 0) {
      score -= 35;
      issues.push({ type: 'critical', text: 'Missing Meta Description', actionText: 'Add an engaging 120-160 char summary' });
    } else if (descLen < 100) {
      score -= 15;
      issues.push({ type: 'warning', text: `Meta Description short (${descLen}/160 chars)`, actionText: 'Aim for 120-160 chars with a clear CTA' });
    } else if (descLen > 160) {
      score -= 10;
      issues.push({ type: 'warning', text: `Meta Description exceeds 160 chars (${descLen}/160)` });
    } else {
      issues.push({ type: 'good', text: `Optimal Meta Description length (${descLen} chars)` });
    }

    // Tag Check
    if (currentTags.length === 0) {
      score -= 15;
      issues.push({ type: 'warning', text: 'No focus tags added', actionText: 'Add 3+ tags to improve internal linking' });
    } else {
      issues.push({ type: 'good', text: `${currentTags.length} tags attached` });
    }

    // Image Alt Text Check
    if (!currentAltText && itemType !== 'page') {
      score -= 15;
      issues.push({ type: 'warning', text: 'Missing Image Alt Text', actionText: 'Describe image for accessibility & Google Images' });
    }

    const finalScore = Math.max(0, score);

    // Auto Generated Suggested Meta
    const cleanName = title.replace(/[^\w\s]/gi, '');
    const typeLabel = itemType === 'product' ? 'Mythic Gear' : itemType === 'blog' ? 'Quest Log' : 'Page';
    const genTitle = `${cleanName} | ${typeLabel} | Fantasy Forge`.slice(0, 60);
    
    let genDesc = description;
    if (!genDesc || genDesc.length < 50) {
      genDesc = `Discover ${cleanName} at Fantasy Forge. Handcrafted for Dungeon Masters & tabletop roleplayers. Durable quality & fast guild shipping.`;
    }
    genDesc = genDesc.slice(0, 160);

    const genAlt = `High-resolution render of ${cleanName} for fantasy tabletop adventurers`;

    return {
      score: finalScore,
      issues,
      suggestedKeywords,
      suggestedTags,
      genTitle,
      genDesc,
      genAlt
    };
  }, [title, description, content, category, currentMetaTitle, currentMetaDescription, currentTags, currentAltText, itemType]);

  // Handle Apply Suggestions
  const handleApplyAll = () => {
    setIsGenerating(true);
    setTimeout(() => {
      if (onApplySuggestions) {
        onApplySuggestions({
          metaTitle: analysis.genTitle,
          metaDescription: analysis.genDesc,
          keywords: analysis.suggestedKeywords,
          tags: Array.from(new Set([...currentTags, ...analysis.suggestedTags])),
          altText: analysis.genAlt
        });
      }
      setIsGenerating(false);
    }, 400);
  };

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className={cn(
      "bg-gradient-to-br from-slate-900 via-stone-900 to-slate-950 text-white rounded-3xl border border-emerald-500/30 p-5 shadow-xl font-sans overflow-hidden",
      className
    )}>
      {/* Top Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold">
            <Sparkles size={16} className="animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-heading font-black text-white">Automated SEO Assistant</h3>
              <span className={cn(
                "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider",
                analysis.score >= 85 ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" :
                analysis.score >= 60 ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" : "bg-red-500/20 text-red-400 border border-red-500/30"
              )}>
                {analysis.score}% SEO Score
              </span>
            </div>
            <p className="text-[11px] text-stone-400 font-medium">Real-time content analysis & search ranking suggestions</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleApplyAll}
            disabled={isGenerating}
            className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Zap size={13} className={isGenerating ? "animate-spin" : ""} />
            <span>{isGenerating ? "Optimizing..." : "1-Click Auto-Fix"}</span>
          </button>

          {compact && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 cursor-pointer"
            >
              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 space-y-4"
          >
            {/* Sub Nav Tabs */}
            <div className="flex gap-1 p-1 bg-stone-950/80 rounded-xl border border-stone-800">
              <button
                type="button"
                onClick={() => setActiveTab('analyzer')}
                className={cn(
                  "flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'analyzer' ? "bg-stone-800 text-emerald-400 shadow-2xs" : "text-stone-400 hover:text-white"
                )}
              >
                <Sliders size={13} />
                <span>SEO Score & Checklist</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('keywords')}
                className={cn(
                  "flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'keywords' ? "bg-stone-800 text-emerald-400 shadow-2xs" : "text-stone-400 hover:text-white"
                )}
              >
                <Tag size={13} />
                <span>Smart Keywords & Tags</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={cn(
                  "flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  activeTab === 'preview' ? "bg-stone-800 text-emerald-400 shadow-2xs" : "text-stone-400 hover:text-white"
                )}
              >
                <Globe size={13} />
                <span>Google SERP Preview</span>
              </button>
            </div>

            {/* TAB 1: SEO SCORE & CHECKLIST */}
            {activeTab === 'analyzer' && (
              <div className="space-y-3">
                {/* Score Progress Bar */}
                <div className="p-3.5 bg-stone-950/60 rounded-2xl border border-stone-800/80 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-stone-300">Content Search Readiness</span>
                    <span className={cn(
                      analysis.score >= 85 ? "text-emerald-400" : analysis.score >= 60 ? "text-amber-400" : "text-red-400"
                    )}>
                      {analysis.score}/100
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full transition-all duration-500 rounded-full",
                        analysis.score >= 85 ? "bg-emerald-500" : analysis.score >= 60 ? "bg-amber-500" : "bg-red-500"
                      )} 
                      style={{ width: `${analysis.score}%` }} 
                    />
                  </div>
                </div>

                {/* Audit Checklist */}
                <div className="space-y-2">
                  {analysis.issues.map((issue, idx) => (
                    <div 
                      key={idx}
                      className={cn(
                        "p-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium",
                        issue.type === 'good' ? "bg-emerald-950/20 border-emerald-500/20 text-emerald-300" :
                        issue.type === 'warning' ? "bg-amber-950/20 border-amber-500/20 text-amber-300" :
                        "bg-red-950/20 border-red-500/20 text-red-300"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {issue.type === 'good' && <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />}
                        {issue.type === 'warning' && <AlertTriangle size={15} className="text-amber-400 shrink-0" />}
                        {issue.type === 'critical' && <XCircle size={15} className="text-red-400 shrink-0" />}
                        <span className="truncate">{issue.text}</span>
                      </div>

                      {issue.actionText && (
                        <span className="text-[10px] font-bold text-stone-400 shrink-0 hidden sm:inline">
                          {issue.actionText}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: KEYWORDS & TAGS */}
            {activeTab === 'keywords' && (
              <div className="space-y-4">
                {/* Suggested Keywords */}
                <div className="p-3.5 bg-stone-950/60 rounded-2xl border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
                      <Sparkles size={13} className="text-emerald-400" />
                      Extracted High-Intent Keywords
                    </span>
                    <span className="text-[10px] text-stone-500">Auto-scanned from body</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {analysis.suggestedKeywords.map(kw => (
                      <span 
                        key={kw} 
                        className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-emerald-300 border border-emerald-500/20 rounded-lg text-xs font-medium transition-colors cursor-default"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Suggested Tags Cloud */}
                <div className="p-3.5 bg-stone-950/60 rounded-2xl border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
                      <Tag size={13} className="text-amber-400" />
                      Suggested Focus Tags (Click to add)
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {analysis.suggestedTags.map(tag => {
                      const isAdded = currentTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            if (!isAdded && onAddTag) {
                              onAddTag(tag);
                            }
                          }}
                          disabled={isAdded}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                            isAdded 
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 opacity-60 cursor-default"
                              : "bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30"
                          )}
                        >
                          <span>{isAdded ? "✓" : "+"} #{tag}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: GOOGLE SERP PREVIEW */}
            {activeTab === 'preview' && (
              <div className="space-y-3">
                <div className="p-4 bg-white text-gray-900 rounded-2xl border border-gray-200 shadow-md space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-gray-100 pb-1.5 mb-2">
                    <span className="flex items-center gap-1">
                      <Globe size={12} className="text-blue-600" />
                      Google Search Result Preview
                    </span>
                    <span className="text-emerald-700 font-mono">Live Simulation</span>
                  </div>

                  <div className="text-xs text-emerald-800 font-mono truncate">
                    https://fantasyforge.shop/{itemType}/{title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-')}
                  </div>
                  <div className="text-sm font-semibold text-blue-800 hover:underline cursor-pointer truncate">
                    {currentMetaTitle || analysis.genTitle}
                  </div>
                  <div className="text-xs text-gray-600 line-clamp-2 leading-relaxed pt-0.5">
                    {currentMetaDescription || analysis.genDesc}
                  </div>
                </div>

                {/* Quick Copy Snippets */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="p-3 bg-stone-950/60 rounded-xl border border-stone-800 flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <span className="text-[10px] text-stone-400 font-bold uppercase block">Suggested Meta Title</span>
                      <span className="text-xs font-mono text-emerald-400 truncate block">{analysis.genTitle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(analysis.genTitle, 'title')}
                      className="p-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs cursor-pointer shrink-0"
                    >
                      {copiedField === 'title' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    </button>
                  </div>

                  <div className="p-3 bg-stone-950/60 rounded-xl border border-stone-800 flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <span className="text-[10px] text-stone-400 font-bold uppercase block">Suggested Meta Description</span>
                      <span className="text-xs font-mono text-emerald-400 truncate block">{analysis.genDesc}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(analysis.genDesc, 'desc')}
                      className="p-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs cursor-pointer shrink-0"
                    >
                      {copiedField === 'desc' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
