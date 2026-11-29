import React, { useState } from 'react';
import { 
  Sparkles, 
  Wand2, 
  Bot, 
  Layers, 
  Check, 
  X, 
  RefreshCw, 
  ArrowRight, 
  Palette, 
  Layout, 
  Rocket, 
  FileText, 
  AlertCircle, 
  Loader2, 
  CheckCircle2, 
  ShieldCheck, 
  Sliders, 
  Copy,
  ChevronDown,
  ChevronUp,
  Package,
  FileQuestion,
  BarChart3,
  Calendar,
  MessageSquare,
  Mail,
  Download,
  Image as ImageIcon,
  ShoppingBag,
  Star,
  Users
} from 'lucide-react';
import { cn } from '../lib/utils';
import { PageLayout, Widget } from './PageBuilder';
import { auth } from '../lib/firebase';

interface AdminAiPageArchitectModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPage: PageLayout | null;
  onApplyGeneratedPage: (page: PageLayout, targetMode: 'new_landing' | 'new_page' | 'replace' | 'append') => void;
}

const STYLE_PRESETS = [
  { id: 'obsidian-forge', label: 'Obsidian Forge', desc: 'Dark theme with magma ember highlights', primary: '#D97706', bg: '#18181B' },
  { id: 'parchment-light', label: 'Ancient Parchment', desc: 'Warm ivory & weathered scrolls', primary: '#B45309', bg: '#FAF8F5' },
  { id: 'gothic-castle', label: 'Gothic Castle', desc: 'Deep burgundy, cold steel & gold', primary: '#991B1B', bg: '#1C1917' },
  { id: 'forest-ranger', label: 'Forest Ranger', desc: 'Deep moss greens & woodland tones', primary: '#059669', bg: '#132A13' },
  { id: 'arcane-mystic', label: 'Arcane Mystic', desc: 'Starlight violet & runic indigo', primary: '#7C3AED', bg: '#0F172A' },
];

const PROMPT_SUGGESTIONS = [
  {
    title: 'Mythic Campaign Seasonal Drop',
    prompt: 'Create a high-energy Autumn Dungeon Crawl sale page. Include a dramatic hero banner with adventurers, bento feature grid highlighting our 100% cloud-cotton dragon hoodies, a catalog grid of top gear, 5-star customer testimonials, and an email newsletter form offering 15% off.'
  },
  {
    title: 'Guild Quest Tournament & RSVP',
    prompt: 'Create an epic Tabletop Guild Tournament registration page. Include a heroic header, tournament rule perks in a bento grid, prize pool stats, an FAQ section answering entry questions, and an interactive team RSVP registration form.'
  },
  {
    title: 'Free Tabletop Battlemap Hub',
    prompt: 'Create a free tactical battlemap and digital handouts download page for Dungeon Masters. Include an asset download widget with 4K UHD specs, a timeline of map lore, guild stats, and an email newsletter to get monthly campaign maps.'
  },
  {
    title: 'Artisan Wholesale & Tavern Pitch',
    prompt: 'Create an Artisan Wholesale and Retail Partner pitch page for comic shops and gaming cafes. Include our founding story text, bento perks of stocking Fantasy Forge custom gear, verified merchant reviews, and a multi-step merchant application form.'
  },
  {
    title: 'VIP High Guild Rewards Club',
    prompt: 'Create a High Guild VIP loyalty club landing page. Include a hero banner, stats on member savings, bento perks (early drop access, guild ember credits, free shipping), an FAQ on how leveling works, and an email signup widget.'
  },
  {
    title: 'Young Artists Charity Spotlight',
    prompt: 'Create a warm community showcase page for our Young Artists collection. Include a joyful hero banner, the Young Artists widget showing kid designs turned into apparel, customer quotes from proud parents, and our artisan mission story.'
  }
];

const WIDGET_ICONS: Record<string, React.ReactNode> = {
  hero: <Sparkles size={13} className="text-amber-500" />,
  bento: <Layout size={13} className="text-orange-500" />,
  catalog: <ShoppingBag size={13} className="text-teal-500" />,
  gallery: <ImageIcon size={13} className="text-blue-500" />,
  text: <FileText size={13} className="text-stone-500" />,
  newsletter: <Mail size={13} className="text-indigo-500" />,
  carousel: <Layers size={13} className="text-purple-500" />,
  testimonials: <Star size={13} className="text-yellow-500" />,
  google_reviews: <Star size={13} className="text-red-500" />,
  young_artists: <Palette size={13} className="text-pink-500" />,
  faq: <FileQuestion size={13} className="text-sky-500" />,
  stats: <BarChart3 size={13} className="text-emerald-500" />,
  showcase: <Package size={13} className="text-amber-600" />,
  timeline: <Calendar size={13} className="text-violet-500" />,
  blogs: <FileText size={13} className="text-teal-600" />,
  download: <Download size={13} className="text-cyan-500" />,
  form: <MessageSquare size={13} className="text-rose-500" />
};

export default function AdminAiPageArchitectModal({
  isOpen,
  onClose,
  currentPage,
  onApplyGeneratedPage
}: AdminAiPageArchitectModalProps) {
  const [prompt, setPrompt] = useState('');
  const [stylePreset, setStylePreset] = useState('obsidian-forge');
  const [targetMode, setTargetMode] = useState<'new_landing' | 'new_page' | 'replace' | 'append'>('new_landing');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedPage, setGeneratedPage] = useState<PageLayout | null>(null);
  const [generationSummary, setGenerationSummary] = useState<string | null>(null);
  const [generationStep, setGenerationStep] = useState(0);
  const [copiedJson, setCopiedJson] = useState(false);
  const [showPromptRefine, setShowPromptRefine] = useState(false);
  const [refinePrompt, setRefinePrompt] = useState('');

  if (!isOpen) return null;

  const handleGenerate = async (overridePrompt?: string) => {
    const activePrompt = overridePrompt || prompt;
    if (!activePrompt.trim()) {
      setErrorMsg('Please enter a description of the page, campaign, or functions you want to build.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setGenerationStep(1);

    const stepInterval = setInterval(() => {
      setGenerationStep(prev => (prev < 4 ? prev + 1 : prev));
    }, 1200);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/ai/generate-page', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          prompt: activePrompt.trim(),
          stylePreset,
          targetMode,
          currentPageSlug: currentPage?.slug || currentPage?.id || '',
          currentPageName: currentPage?.name || '',
          currentSections: targetMode === 'append' || targetMode === 'replace' ? currentPage?.sections : []
        })
      });

      clearInterval(stepInterval);

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || errJson.details || `Failed to generate page (${res.status})`);
      }

      const data = await res.json();
      if (!data.page || !Array.isArray(data.page.sections)) {
        throw new Error('AI returned an invalid page layout structure.');
      }

      setGeneratedPage(data.page);
      setGenerationSummary(data.summary || data.page.metaDescription || 'Page blueprint forged successfully using only verified widgets.');
      setGenerationStep(5);
    } catch (err: any) {
      clearInterval(stepInterval);
      console.error('[AI Page Architect Error]:', err);
      setErrorMsg(err.message || 'An error occurred during page generation.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApply = () => {
    if (!generatedPage) return;
    onApplyGeneratedPage(generatedPage, targetMode);
    onClose();
  };

  const handleCopyJson = () => {
    if (!generatedPage) return;
    navigator.clipboard.writeText(JSON.stringify(generatedPage, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2500);
  };

  const handleRefine = () => {
    if (!refinePrompt.trim()) return;
    const combined = `${prompt}\n\nRefinement Request: ${refinePrompt.trim()}`;
    setPrompt(combined);
    setRefinePrompt('');
    setShowPromptRefine(false);
    handleGenerate(combined);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
      <div 
        className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="p-5 border-b border-stone-200 dark:border-stone-800 bg-gradient-to-r from-amber-500/10 via-purple-500/5 to-transparent flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
              <Sparkles size={20} className="animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-stone-900 dark:text-stone-100 tracking-tight">
                  Guild AI Page Architect
                </h3>
                <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  Gemini 3.8 Flash
                </span>
                <span className="hidden sm:inline-flex px-2 py-0.5 text-[9px] font-mono rounded-md bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                  17 Built-in Widgets Only
                </span>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Describe the look and function of the page you want. The AI will compose complete pages using our verified widget tools.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Strict Widget Guarantee Notice */}
          <div className="p-3 bg-stone-50 dark:bg-stone-950/60 rounded-2xl border border-stone-200 dark:border-stone-800 text-[11px] text-stone-600 dark:text-stone-400 flex items-start gap-2.5">
            <ShieldCheck size={16} className="text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <strong className="text-stone-900 dark:text-stone-200 font-bold block mb-0.5">
                Widget Enforcement Active:
              </strong>
              Page layouts are created <span className="font-semibold text-emerald-600 dark:text-emerald-400">exclusively</span> from our 17 site builder widget tools: 
              <code className="mx-1 text-[10px] font-mono text-stone-800 dark:text-stone-300">hero, bento, catalog, gallery, text, newsletter, carousel, testimonials, google_reviews, young_artists, faq, stats, showcase, timeline, blogs, download, form</code>.
              No foreign code or unmaintained components will be introduced.
            </div>
          </div>

          {/* Prompt Input Box */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                <Wand2 size={13} className="text-amber-500" />
                <span>Page Prompt & Specifications</span>
              </label>
              <span className="text-[10px] text-stone-400">
                Be as specific or visionary as you like
              </span>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Create a high-energy Summer Dungeon Crawl sale page. Include a heroic banner with tabletop adventurers, a bento feature grid highlighting moisture-wicking tees and heavy dragon hoodies, our best selling shirts catalog, customer reviews from campaign veterans, and an email newsletter form for 15% off..."
              rows={4}
              disabled={isGenerating}
              className="w-full bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-700 rounded-2xl p-3.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition resize-none leading-relaxed"
            />
          </div>

          {/* Quick Inspiration Chips */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 font-mono block">
              Quick Inspiration Blueprints:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {PROMPT_SUGGESTIONS.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPrompt(item.prompt)}
                  disabled={isGenerating}
                  className="text-left p-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-850 hover:border-amber-400/60 dark:hover:border-amber-600/60 hover:bg-amber-50/40 dark:hover:bg-amber-950/20 transition cursor-pointer group"
                >
                  <div className="text-[11px] font-bold text-stone-800 dark:text-stone-200 group-hover:text-amber-700 dark:group-hover:text-amber-300 truncate">
                    {item.title}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400 line-clamp-2 mt-0.5 leading-snug">
                    {item.prompt}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Aesthetics & Destination Selector Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {/* Style / Aesthetic */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                <Palette size={13} className="text-purple-500" />
                <span>Visual Look & Color Palette</span>
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {STYLE_PRESETS.map((p) => {
                  const isSelected = stylePreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setStylePreset(p.id)}
                      className={cn(
                        "flex items-center justify-between p-2 rounded-xl border text-left transition cursor-pointer text-xs",
                        isSelected
                          ? "bg-purple-50/70 dark:bg-purple-950/50 border-purple-300 dark:border-purple-700 font-bold"
                          : "bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div 
                          className="w-4 h-4 rounded-full border border-stone-300 dark:border-stone-600 shrink-0" 
                          style={{ backgroundColor: p.primary }} 
                        />
                        <div className="min-w-0">
                          <span className="truncate block font-semibold">{p.label}</span>
                          <span className="text-[10px] text-stone-400 block truncate">{p.desc}</span>
                        </div>
                      </div>
                      {isSelected && <Check size={14} className="text-purple-600 dark:text-purple-400 shrink-0 ml-2" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Destination Mode */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                <Rocket size={13} className="text-indigo-500" />
                <span>Target Action in Site Builder</span>
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTargetMode('new_landing')}
                  className={cn(
                    "flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer text-xs",
                    targetMode === 'new_landing'
                      ? "bg-indigo-50/70 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 font-bold"
                      : "bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                  )}
                >
                  <Rocket size={15} className="text-indigo-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100">Create New Dedicated Landing Page</div>
                    <div className="text-[10px] text-stone-400 leading-snug">Generates a standalone campaign page with custom slug URL (/landing/...)</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTargetMode('new_page')}
                  className={cn(
                    "flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer text-xs",
                    targetMode === 'new_page'
                      ? "bg-teal-50/70 dark:bg-teal-950/50 border-teal-300 dark:border-teal-700 font-bold"
                      : "bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                  )}
                >
                  <FileText size={15} className="text-teal-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100">Create New Website Page</div>
                    <div className="text-[10px] text-stone-400 leading-snug">Adds a standard tab page into the main store page navigation list</div>
                  </div>
                </button>

                {currentPage && (
                  <button
                    type="button"
                    onClick={() => setTargetMode('replace')}
                    className={cn(
                      "flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer text-xs",
                      targetMode === 'replace'
                        ? "bg-amber-50/70 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 font-bold"
                        : "bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                    )}
                  >
                    <RefreshCw size={15} className="text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-stone-900 dark:text-stone-100">Replace Current Page Sections</div>
                      <div className="text-[10px] text-stone-400 leading-snug">Replaces sections on "{currentPage.name}" with the newly generated widgets</div>
                    </div>
                  </button>
                )}

                {currentPage && (
                  <button
                    type="button"
                    onClick={() => setTargetMode('append')}
                    className={cn(
                      "flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer text-xs",
                      targetMode === 'append'
                        ? "bg-blue-50/70 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 font-bold"
                        : "bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                    )}
                  >
                    <Layers size={15} className="text-blue-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-stone-900 dark:text-stone-100">Append Widgets to Current Page</div>
                      <div className="text-[10px] text-stone-400 leading-snug">Keeps existing widgets on "{currentPage.name}" and adds new widgets to the bottom</div>
                    </div>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-2xl flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle size={16} className="shrink-0 text-red-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Generating Animation Box */}
          {isGenerating && (
            <div className="p-6 bg-stone-50 dark:bg-stone-950 border border-amber-500/30 rounded-2xl flex flex-col items-center justify-center text-center space-y-3">
              <div className="relative">
                <Loader2 size={36} className="text-amber-500 animate-spin" />
                <Sparkles size={16} className="text-purple-500 absolute -top-1 -right-1 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-stone-900 dark:text-stone-100">
                  {generationStep === 1 && 'Consulting Guild AI Architect...'}
                  {generationStep === 2 && 'Composing Layout & Selecting Widget Tools...'}
                  {generationStep === 3 && 'Forging Titles, CTAs, Features & Functionality...'}
                  {generationStep >= 4 && 'Validating Widget Schema & Finalizing Look...'}
                </h4>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Synthesizing widgets strictly within our 17 supported tools.
                </p>
              </div>
            </div>
          )}

          {/* Generated Page Blueprint Preview */}
          {generatedPage && !isGenerating && (
            <div className="space-y-4 p-4 bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-300 dark:border-emerald-800/80 rounded-2xl animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/60 dark:border-emerald-900/40 pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-1.5 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl">
                    <CheckCircle2 size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-emerald-950 dark:text-emerald-200 truncate">
                      {generatedPage.name}
                    </div>
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                      Slug: /{generatedPage.isLandingPage ? 'landing/' : ''}{generatedPage.slug || generatedPage.id} • {generatedPage.sections?.length || 0} Widgets Forged
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="px-2.5 py-1 text-[10px] font-bold rounded-lg border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100/60 text-emerald-800 dark:text-emerald-200 transition cursor-pointer flex items-center gap-1"
                    title="Copy full JSON configuration"
                  >
                    {copiedJson ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                    <span>{copiedJson ? 'Copied!' : 'Copy JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPromptRefine(!showPromptRefine)}
                    className="px-2.5 py-1 text-[10px] font-bold rounded-lg border border-purple-300 dark:border-purple-700 hover:bg-purple-100/60 text-purple-800 dark:text-purple-200 transition cursor-pointer flex items-center gap-1"
                  >
                    <Wand2 size={11} />
                    <span>Refine Prompt</span>
                  </button>
                </div>
              </div>

              {/* Summary Note */}
              {generationSummary && (
                <p className="text-[11px] text-stone-600 dark:text-stone-300 italic bg-white/70 dark:bg-stone-900/70 p-2.5 rounded-xl border border-stone-200/50 dark:border-stone-800">
                  "{generationSummary}"
                </p>
              )}

              {/* Refinement Prompt Drawer */}
              {showPromptRefine && (
                <div className="p-3 bg-white dark:bg-stone-900 rounded-xl border border-purple-200 dark:border-purple-800 space-y-2">
                  <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300 block">
                    What would you like to tweak or add?
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={refinePrompt}
                      onChange={(e) => setRefinePrompt(e.target.value)}
                      placeholder="e.g. Make hero headline shorter, add 3 more questions to FAQ, change bento color..."
                      className="flex-1 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-1.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-purple-500"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRefine();
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleRefine}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Refine
                    </button>
                  </div>
                </div>
              )}

              {/* Blueprint Widgets Card List */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 font-mono block">
                  Forged Widget Stack:
                </span>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {generatedPage.sections?.map((widget: Widget, idx: number) => (
                    <div 
                      key={widget.id || idx}
                      className="bg-white dark:bg-stone-900 p-2.5 rounded-xl border border-stone-200/80 dark:border-stone-800 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-5 h-5 rounded-md bg-stone-100 dark:bg-stone-800 flex items-center justify-center shrink-0">
                          {WIDGET_ICONS[widget.type] || <Sparkles size={11} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase font-bold rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
                              {widget.type}
                            </span>
                            <span className="font-bold text-stone-800 dark:text-stone-200 truncate">
                              {widget.title || `Section ${idx + 1}`}
                            </span>
                          </div>
                          {widget.subtitle && (
                            <p className="text-[10px] text-stone-400 truncate mt-0.5">{widget.subtitle}</p>
                          )}
                        </div>
                      </div>

                      {/* Micro Pill for Functions */}
                      <div className="shrink-0 text-[10px] font-mono text-stone-400">
                        {widget.type === 'bento' && `${widget.columns?.length || 3} cols`}
                        {widget.type === 'faq' && `${widget.faqs?.length || 4} questions`}
                        {widget.type === 'testimonials' && `${widget.reviews?.length || 3} reviews`}
                        {widget.type === 'stats' && `${widget.stats?.length || 3} stats`}
                        {widget.type === 'form' && `${widget.formFields?.length || 4} fields`}
                        {widget.type === 'download' && (widget.fileSize || 'Asset')}
                        {widget.type === 'hero' && (widget.buttonText ? `CTA: ${widget.buttonText}` : 'Banner')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-950/80 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {!generatedPage ? (
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={isGenerating || !prompt.trim()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white text-xs font-black shadow-lg shadow-amber-600/20 transition-all cursor-pointer flex items-center gap-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Forging Page with AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>✨ Forge Page with AI</span>
                  </>
                )}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  disabled={isGenerating}
                  className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw size={12} />
                  <span>Re-Generate</span>
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-lg shadow-emerald-600/20 transition-all cursor-pointer flex items-center gap-2 active:scale-95"
                >
                  <Check size={14} />
                  <span>Apply & Open in Site Builder</span>
                  <ArrowRight size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
