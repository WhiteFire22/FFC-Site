import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, Search, ChevronDown, ChevronUp, Sparkles, Shield, 
  Truck, Flame, HeartHandshake, Scissors, HelpCircle, Check, 
  Copy, ArrowRight, ExternalLink, ThumbsUp, Layers, Users
} from 'lucide-react';
import { cn } from '../lib/utils';
import { FaqItem, GUILD_FAQS } from '../data/guildFaqs';
export type { FaqItem };
export { GUILD_FAQS };

interface GuildFaqCodexProps {
  onNavigate?: (view: string) => void;
  standalone?: boolean;
}

export default function GuildFaqCodex({ onNavigate, standalone = false }: GuildFaqCodexProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    'sizing-and-fit': true,
    'party-kit-bundler': true
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [helpfulCounts, setHelpfulCounts] = useState<Record<string, boolean>>({});

  const categories = useMemo(() => [
    { id: 'all', label: 'All Codex Decrees', icon: '✨' },
    { id: 'party-kit', label: 'Party Kits & Bundles', icon: '⚔️' },
    { id: 'sizing', label: 'Sizing & Vault', icon: '🛡️' },
    { id: 'shipping', label: 'Courier Delivery', icon: '🚚' },
    { id: 'embers', label: 'Forge Embers', icon: '🔥' },
    { id: 'quality', label: 'Quality & Inks', icon: '🧵' },
    { id: 'policy', label: 'Guarantee & Policy', icon: '📜' }
  ], []);

  const filteredFaqs = useMemo(() => {
    return GUILD_FAQS.filter(faq => {
      const matchesCategory = selectedCategory === 'all' || faq.category === selectedCategory;
      const matchesSearch = !searchQuery.trim() || 
        faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        faq.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        faq.categoryLabel.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const toggleFaq = (id: string) => {
    setOpenIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleExpandAll = () => {
    const next: Record<string, boolean> = {};
    filteredFaqs.forEach(f => { next[f.id] = true; });
    setOpenIds(next);
  };

  const handleCollapseAll = () => {
    setOpenIds({});
  };

  const handleCopyLink = (id: string) => {
    const url = `${window.location.origin}${window.location.pathname}#faq-${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleHelpful = (id: string) => {
    setHelpfulCounts(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  return (
    <section 
      id="guild-faq-codex"
      className={cn(
        "relative w-full transition-colors",
        standalone ? "pt-28 pb-20 px-4 max-w-5xl mx-auto" : "py-16 sm:py-24 px-4 bg-stone-950 text-stone-100"
      )}
      itemScope 
      itemType="https://schema.org/FAQPage"
    >
      {/* Illuminated Gothic Header */}
      <div className="max-w-4xl mx-auto text-center mb-12">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black uppercase tracking-widest mb-4">
          <BookOpen size={14} className="animate-pulse" />
          <span>The Guild Codex of Answers</span>
        </div>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-black font-heading tracking-tight text-white mb-4">
          Common Adventurer Enquiries
        </h2>
        <p className="text-stone-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          From custom party adventure kits and sizing measurements to non-toxic water-based inks and rapid realm courier delivery, find direct counsel for your journey.
        </p>

        {/* Search Input */}
        <div className="relative max-w-xl mx-auto mt-8">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none" />
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions or keywords (e.g. party kit, sizing, cotton, shipping)..."
            className="w-full pl-12 pr-10 py-3.5 bg-stone-900/90 border border-stone-800 focus:border-amber-500 rounded-2xl text-stone-100 placeholder-stone-500 text-sm outline-none transition-all shadow-inner font-medium"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 text-xs font-bold cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border",
                  isSelected 
                    ? "bg-amber-500 text-stone-950 border-amber-400 shadow-md shadow-amber-500/20 font-black"
                    : "bg-stone-900/70 hover:bg-stone-800 text-stone-300 border-stone-800 hover:border-stone-700"
                )}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action bar: Expand/Collapse count */}
      <div className="max-w-4xl mx-auto flex items-center justify-between px-2 mb-4 text-xs font-mono text-stone-400">
        <span className="flex items-center gap-1.5">
          <Sparkles size={13} className="text-amber-400" />
          <span>Displaying {filteredFaqs.length} Decrees in the Codex</span>
        </span>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleExpandAll}
            className="hover:text-amber-400 transition-colors cursor-pointer"
          >
            Expand All
          </button>
          <span>•</span>
          <button 
            onClick={handleCollapseAll}
            className="hover:text-amber-400 transition-colors cursor-pointer"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* Accordion Questions List */}
      <div className="max-w-4xl mx-auto space-y-3.5">
        {filteredFaqs.length === 0 ? (
          <div className="text-center py-16 px-4 bg-stone-900/50 rounded-3xl border border-stone-800">
            <HelpCircle size={36} className="text-stone-600 mx-auto mb-3" />
            <p className="text-stone-300 font-bold text-base mb-1">No matching decrees found</p>
            <p className="text-stone-500 text-xs max-w-sm mx-auto">
              We couldn't find any decrees matching "{searchQuery}". Try searching for words like "fit", "kit", "embers", or "courier".
            </p>
            <button 
              onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
              className="mt-4 px-4 py-2 bg-amber-500 text-stone-950 rounded-xl text-xs font-bold cursor-pointer hover:bg-amber-400"
            >
              Reset Search Filter
            </button>
          </div>
        ) : (
          filteredFaqs.map((faq, idx) => {
            const isOpen = Boolean(openIds[faq.id]);
            const isHelpful = Boolean(helpfulCounts[faq.id]);
            const sectionNumber = String(idx + 1).padStart(2, '0');

            return (
              <motion.article 
                key={faq.id}
                id={`faq-${faq.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.03 }}
                className={cn(
                  "rounded-2xl border transition-all duration-200 overflow-hidden",
                  isOpen 
                    ? "bg-stone-900/95 border-amber-500/40 shadow-lg shadow-black/40" 
                    : "bg-stone-900/60 border-stone-800/90 hover:border-stone-700 hover:bg-stone-900/80"
                )}
                itemScope 
                itemProp="mainEntity" 
                itemType="https://schema.org/Question"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(faq.id)}
                  aria-expanded={isOpen}
                  className="w-full text-left p-5 sm:p-6 flex items-start justify-between gap-4 cursor-pointer select-none"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="font-mono text-xs font-bold text-amber-500/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 shrink-0 mt-0.5">
                      § {sectionNumber}
                    </span>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1 mb-1">
                        <span>{faq.categoryIcon}</span>
                        <span>{faq.categoryLabel}</span>
                      </span>
                      <h3 
                        itemProp="name" 
                        className="text-base sm:text-lg font-bold text-white leading-snug group-hover:text-amber-300 transition-colors"
                      >
                        {faq.question}
                      </h3>
                    </div>
                  </div>
                  <div className="shrink-0 pt-1 text-stone-400">
                    {isOpen ? <ChevronUp size={20} className="text-amber-400" /> : <ChevronDown size={20} />}
                  </div>
                </button>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div 
                        className="px-5 sm:px-6 pb-6 pt-1 border-t border-stone-800/80 text-sm text-stone-300 leading-relaxed"
                        itemScope 
                        itemProp="acceptedAnswer" 
                        itemType="https://schema.org/Answer"
                      >
                        <p itemProp="text" className="mb-4">
                          {faq.answer}
                        </p>

                        {/* Interactive CTAs and decree utility toolbar */}
                        <div className="pt-3 border-t border-stone-800/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                          {faq.cta && onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate(faq.cta!.action)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                            >
                              <span>{faq.cta.label}</span>
                              <ArrowRight size={13} />
                            </button>
                          )}

                          <div className="flex items-center gap-3 ml-auto text-stone-400">
                            <button
                              type="button"
                              onClick={() => toggleHelpful(faq.id)}
                              className={cn(
                                "flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer",
                                isHelpful ? "text-emerald-400 bg-emerald-500/10 font-bold" : "hover:text-stone-200"
                              )}
                              title="Decree was helpful"
                            >
                              <ThumbsUp size={12} className={cn(isHelpful && "fill-current")} />
                              <span>{isHelpful ? "Helpful (Decree Sealed)" : "Helpful"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyLink(faq.id)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg hover:text-stone-200 transition-colors cursor-pointer"
                              title="Copy direct decree link"
                            >
                              {copiedId === faq.id ? (
                                <>
                                  <Check size={12} className="text-amber-400" />
                                  <span className="text-amber-400 font-bold">Link Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={12} />
                                  <span>Share</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            );
          })
        )}
      </div>

      {/* Guildmaster Counselor Callout Card */}
      <div className="max-w-4xl mx-auto mt-12 p-6 rounded-3xl bg-linear-to-r from-stone-900 via-stone-850 to-stone-900 border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black shrink-0">
            🧙‍♂️
          </div>
          <div>
            <h4 className="font-heading font-bold text-white text-base">Have a specialized campaign inquiry?</h4>
            <p className="text-stone-400 text-xs">Our guild masters are available to assist with custom orders, sizing checks, and bulk campaign gear.</p>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs transition-all cursor-pointer shrink-0 shadow-md shadow-amber-500/10"
          >
            Summon Guild Master
          </button>
        )}
      </div>
    </section>
  );
}
