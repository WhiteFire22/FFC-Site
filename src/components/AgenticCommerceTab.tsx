import React, { useState, useEffect } from 'react';
import { 
  Bot, 
  Sparkles, 
  ExternalLink, 
  Copy, 
  Check, 
  Terminal, 
  Play, 
  ShieldCheck, 
  ShoppingCart, 
  Globe, 
  FileText, 
  Cpu, 
  ChevronRight, 
  CheckCircle2, 
  RefreshCw,
  Search,
  Code2,
  Zap,
  ArrowRight
} from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import AntigravityBridgePanel from './AntigravityBridgePanel';

interface AgenticCommerceTabProps {
  availableProducts?: any[];
}

export default function AgenticCommerceTab({ availableProducts = [] }: AgenticCommerceTabProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [baseUrl, setBaseUrl] = useState('');

  // Simulator state
  const [searchQuery, setSearchQuery] = useState('hoodie');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [simResults, setSimResults] = useState<any | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  // Checkout Session creation state
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [createdSession, setCreatedSession] = useState<any | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Active guide tab
  const [activeGuide, setActiveGuide] = useState<'chatgpt' | 'gemini' | 'copilot' | 'claude_mcp'>('chatgpt');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setBaseUrl(window.location.origin);
    }
  }, []);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const endpoints = [
    {
      id: 'llms_txt',
      name: 'llms.txt (LLM Knowledge Context)',
      path: '/llms.txt',
      description: 'Concise, token-efficient store overview, categories, and direct deep-links for ChatGPT, Gemini, Claude, and Perplexity.',
      type: 'Markdown / Text',
      icon: FileText,
      tag: 'Discovery Standard'
    },
    {
      id: 'llms_full_txt',
      name: 'llms-full.txt (Deep Catalog Graph)',
      path: '/llms-full.txt',
      description: 'Exhaustive product specifications, variant inventory, sizing guides, and fabric care instructions for in-depth AI reasoning.',
      type: 'Full Knowledge Feed',
      icon: Code2,
      tag: 'Extended Context'
    },
    {
      id: 'agent_json',
      name: 'agent.json (AI Agent Manifest)',
      path: '/.well-known/agent.json',
      description: 'Standardized discovery manifest identifying the store capabilities, OpenAPI entry point, and supported autonomous operations.',
      type: 'Agent Protocol',
      icon: Bot,
      tag: '.well-known'
    },
    {
      id: 'openapi_json',
      name: 'OpenAPI 3.1.0 Specification',
      path: '/api/agent/openapi.json',
      description: 'Machine-executable schema for ChatGPT Custom Actions, Gemini Tool Declarations, and LangChain/CrewAI autonomous agents.',
      type: 'OpenAPI Spec',
      icon: Cpu,
      tag: 'Execution Ready'
    },
    {
      id: 'google_shopping',
      name: 'Google Shopping & Gemini Feed',
      path: '/api/feeds/google-shopping.xml',
      description: 'Dynamic XML product catalog feeding Google Merchant Center, driving Gemini AI Overviews and Google Shopping tab citations.',
      type: 'RSS 2.0 / Merchant XML',
      icon: Globe,
      tag: 'Gemini Grounding'
    },
    {
      id: 'robots_txt',
      name: 'robots.txt (AI Crawlers Permission)',
      path: '/robots.txt',
      description: 'Explicit crawl permissions for GPTBot, Google-Extended, ClaudeBot, PerplexityBot, and Applebot pointing to llms.txt.',
      type: 'Crawler Directive',
      icon: ShieldCheck,
      tag: 'Crawlers Allowed'
    }
  ];

  // Simulator search execution
  const runAgentSearch = async () => {
    setSimLoading(true);
    setSimError(null);
    setCreatedSession(null);
    setCheckoutError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (selectedCategory && selectedCategory !== 'All') params.set('category', selectedCategory);
      if (maxPrice && Number(maxPrice) > 0) params.set('maxPrice', String(maxPrice));
      params.set('limit', '10');

      const res = await fetch(`/api/agent/products?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
      const data = await res.json();
      setSimResults(data);
    } catch (err: any) {
      setSimError(err?.message || 'Failed to query Agent Products API');
    } finally {
      setSimLoading(false);
    }
  };

  // Test creating an agent checkout session
  const runCreateAgentCheckout = async (productId: string, variantId?: string) => {
    setCheckoutLoading(true);
    setCheckoutError(null);
    try {
      const res = await fetch('/api/agent/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            {
              id: productId,
              variantId: variantId,
              quantity: 1
            }
          ],
          couponCode: 'QUEST10',
          customerEmail: 'adventurer@fantasyforge.shop'
        })
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      const session = await res.json();
      setCreatedSession(session);
    } catch (err: any) {
      setCheckoutError(err?.message || 'Failed to create Agent Checkout Session');
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="space-y-8 text-left">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-stone-900 text-white p-6 md:p-8 rounded-[36px] shadow-sm border border-indigo-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
                <Bot size={26} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl md:text-2xl font-heading font-black tracking-tight">Agentic Commerce Protocol</h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live & Machine-Discoverable
                  </span>
                </div>
                <p className="text-xs text-indigo-200 mt-0.5">
                  Google Antigravity (MCP) • ChatGPT • Google Gemini • Microsoft Copilot • Claude MCP • Perplexity
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="/llms.txt"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all border border-white/15"
              >
                <FileText size={14} /> View llms.txt
                <ExternalLink size={12} className="opacity-70" />
              </a>
              <a
                href="/api/agent/openapi.json"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/30"
              >
                <Code2 size={14} /> View OpenAPI Spec
                <ExternalLink size={12} className="opacity-70" />
              </a>
            </div>
          </div>

          <p className="text-xs md:text-sm text-slate-300 max-w-3xl leading-relaxed">
            Your store is fully equipped with standardized machine-readable endpoints. When users ask ChatGPT, Gemini, or Copilot for fantasy apparel recommendations, these autonomous agents can query your live inventory, verify real-time pricing, and produce verified 1-click checkout sessions preloaded with direct checkout.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10">
            <div className="bg-white/5 p-3 rounded-2xl border border-white/10">
              <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider block">Real-time Stock</span>
              <span className="text-sm font-black text-white">Live Verification</span>
            </div>
            <div className="bg-white/5 p-3 rounded-2xl border border-white/10">
              <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider block">Instant Checkout</span>
              <span className="text-sm font-black text-white">Encrypted Card & Embers</span>
            </div>
            <div className="bg-white/5 p-3 rounded-2xl border border-white/10">
              <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider block">Price Tamper Guard</span>
              <span className="text-sm font-black text-white">Cryptographic Check</span>
            </div>
            <div className="bg-white/5 p-3 rounded-2xl border border-white/10">
              <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider block">Session TTL</span>
              <span className="text-sm font-black text-white">24 Hours Active</span>
            </div>
          </div>
        </div>
      </div>

      {/* 1.5. Google Antigravity Agent Bridge (MCP + Authenticated REST) */}
      <AntigravityBridgePanel />

      {/* 2. Machine-Readable Endpoint Hub */}
      <div className="bg-white dark:bg-stone-850 p-6 md:p-8 rounded-3xl border border-gray-100 dark:border-stone-750 shadow-xs space-y-6">
        <div>
          <h3 className="text-lg font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
            <Terminal size={18} className="text-indigo-600 dark:text-indigo-400" />
            Machine-Readable Discovery Endpoints
          </h3>
          <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
            These endpoints are automatically served from your domain and referenced by your sitemap and robots.txt.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {endpoints.map((ep) => {
            const Icon = ep.icon;
            const fullUrl = `${baseUrl}${ep.path}`;
            const isCopied = copiedKey === ep.id;

            return (
              <div 
                key={ep.id}
                className="p-5 rounded-2xl border border-gray-100 dark:border-stone-700/80 bg-stone-50/70 dark:bg-stone-800/60 hover:bg-stone-50 dark:hover:bg-stone-800 transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                        <Icon size={15} />
                      </div>
                      <span className="text-sm font-heading font-black text-gray-900 dark:text-stone-100">{ep.name}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                      {ep.tag}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-stone-300 leading-normal mb-3">
                    {ep.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-gray-200/60 dark:border-stone-700 flex items-center justify-between gap-2">
                  <code className="text-[11px] font-mono text-gray-700 dark:text-stone-300 bg-white dark:bg-stone-900 px-2.5 py-1 rounded-lg border border-gray-200 dark:border-stone-700 truncate select-all flex-1">
                    {fullUrl}
                  </code>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleCopy(fullUrl, ep.id)}
                      className={cn(
                        "p-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                        isCopied 
                          ? "bg-emerald-600 text-white" 
                          : "bg-white dark:bg-stone-800 text-gray-700 dark:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-700 border border-gray-200 dark:border-stone-700"
                      )}
                      title="Copy URL"
                    >
                      {isCopied ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                    <a
                      href={ep.path}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-lg text-xs font-bold bg-white dark:bg-stone-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-stone-700 border border-gray-200 dark:border-stone-700 transition-all cursor-pointer"
                      title="Open in new tab"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Interactive AI Agent Sandbox & Simulator */}
      <div className="bg-white dark:bg-stone-850 p-6 md:p-8 rounded-3xl border border-gray-100 dark:border-stone-750 shadow-xs space-y-6">
        <div>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h3 className="text-lg font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
                <Play size={18} className="text-emerald-600 dark:text-emerald-400" />
                Live Agent Simulator & Sandbox
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
                Simulate an autonomous AI agent querying your live store API and preparing a 1-click checkout session.
              </p>
            </div>
            <button
              onClick={runAgentSearch}
              disabled={simLoading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={simLoading ? "animate-spin" : ""} />
              Execute Agent Query
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-stone-50 dark:bg-stone-800/70 rounded-2xl border border-stone-200/80 dark:border-stone-700">
          <div>
            <label className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase tracking-wider block mb-1">
              Search Keyword (q)
            </label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-3 text-gray-400 dark:text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. hoodie, sorcerer, dice"
                className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 rounded-xl border border-gray-200 dark:border-stone-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase tracking-wider block mb-1">
              Category Filter
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 rounded-xl border border-gray-200 dark:border-stone-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <option value="All">All Categories</option>
              <option value="T-Shirts">T-Shirts</option>
              <option value="Hoodies">Hoodies</option>
              <option value="Accessories">Accessories</option>
              <option value="Apparel">Apparel</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase tracking-wider block mb-1">
              Max Price (USD)
            </label>
            <input
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value ? parseFloat(e.target.value) : '')}
              placeholder="e.g. 50"
              className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 rounded-xl border border-gray-200 dark:border-stone-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Errors */}
        {simError && (
          <div className="p-4 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-medium rounded-2xl border border-rose-200 dark:border-rose-800">
            {simError}
          </div>
        )}

        {/* Results Container */}
        {simResults && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-gray-600 dark:text-stone-300 px-1">
              <span>Returned <strong className="text-stone-900 dark:text-stone-100">{simResults.returned}</strong> of {simResults.totalAvailable} products matching query</span>
              <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/50 dark:border-indigo-800/60 px-2 py-0.5 rounded">
                GET /api/agent/products
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
              {simResults.products?.map((prod: any) => (
                <div 
                  key={prod.id}
                  className="p-3.5 rounded-2xl border border-gray-200 dark:border-stone-700 bg-white dark:bg-stone-800/80 hover:border-indigo-300 dark:hover:border-indigo-500 transition-all flex items-start gap-3"
                >
                  <img 
                    src={prod.thumbnail_url || 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=100&auto=format&fit=crop'} 
                    alt={prod.name}
                    className="w-16 h-16 rounded-xl object-cover bg-stone-100 dark:bg-stone-700 shrink-0 border border-gray-100 dark:border-stone-600"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-heading font-black text-gray-900 dark:text-stone-100 truncate">{prod.name}</h4>
                      <span className="text-xs font-mono font-bold text-gray-900 dark:text-amber-400 shrink-0">${Number(prod.price).toFixed(2)}</span>
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-stone-400 line-clamp-1 mt-0.5">{prod.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-gray-100 dark:bg-stone-700 text-gray-600 dark:text-stone-300">
                        {prod.variants?.length || 1} variants
                      </span>
                      <button
                        onClick={() => runCreateAgentCheckout(String(prod.id), prod.variants?.[0]?.id)}
                        disabled={checkoutLoading}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ml-auto"
                      >
                        <Zap size={10} /> Test 1-Click Buy
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Generated Session Preview */}
            {createdSession && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-5 rounded-2xl bg-indigo-950 text-white border border-indigo-800 space-y-3"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={18} className="text-emerald-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                      Agent Session Generated Successfully
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-indigo-300 bg-white/10 px-2 py-0.5 rounded">
                    {createdSession.sessionId}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs py-2 border-y border-white/10">
                  <div>
                    <span className="text-[10px] text-indigo-300 block">Subtotal</span>
                    <span className="font-bold">${createdSession.subtotal.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-indigo-300 block">Discount</span>
                    <span className="font-bold text-emerald-400">-${(createdSession.discount || 0).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-indigo-300 block">Shipping / Tax</span>
                    <span className="font-bold">${(createdSession.shippingEstimate + createdSession.taxEstimate).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-indigo-300 block">Order Total</span>
                    <span className="font-black text-amber-300 text-sm">${createdSession.total.toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between flex-wrap gap-3 pt-1">
                  <div className="flex items-center gap-2 text-[11px] text-indigo-200">
                    <ShieldCheck size={14} className="text-emerald-400" />
                    <span>Secure Checkout: Stripe & Forge Embers active</span>
                  </div>
                  <a
                    href={createdSession.checkoutUrl}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-black text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
                  >
                    Open Pre-filled Checkout <ArrowRight size={14} />
                  </a>
                </div>
              </motion.div>
            )}

            {checkoutError && (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs rounded-xl border border-rose-200 dark:border-rose-800">
                {checkoutError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Platform Integration Guides */}
      <div className="bg-white dark:bg-stone-850 p-6 md:p-8 rounded-3xl border border-gray-100 dark:border-stone-750 shadow-xs space-y-6">
        <div>
          <h3 className="text-lg font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
            <Sparkles size={18} className="text-amber-500 dark:text-amber-400" />
            AI Model Integration Instructions
          </h3>
          <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
            Detailed walkthroughs to connect Fantasy Forge into ChatGPT, Google Gemini, Copilot, and Claude.
          </p>
        </div>

        {/* Tabs for each AI system */}
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-stone-700 pb-2 overflow-x-auto">
          {[
            { id: 'chatgpt', name: 'OpenAI ChatGPT Actions' },
            { id: 'gemini', name: 'Google Gemini & Shopping' },
            { id: 'copilot', name: 'Microsoft Copilot' },
            { id: 'claude_mcp', name: 'Anthropic Claude & MCP' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveGuide(tab.id as any)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shrink-0",
                activeGuide === tab.id 
                  ? "bg-indigo-600 text-white shadow-sm" 
                  : "bg-gray-100 dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100"
              )}
            >
              {tab.name}
            </button>
          ))}
        </div>

        {/* ChatGPT Guide */}
        {activeGuide === 'chatgpt' && (
          <div className="space-y-4 text-xs text-gray-700 dark:text-stone-300">
            <div className="p-4 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-2xl border border-indigo-100 dark:border-indigo-900/60 space-y-2">
              <h4 className="font-heading font-black text-indigo-950 dark:text-indigo-200 text-sm flex items-center gap-2">
                <Bot size={16} className="text-indigo-600 dark:text-indigo-400" /> Connecting to OpenAI Custom GPT
              </h4>
              <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                <li>Log in to <strong>ChatGPT Plus or Enterprise</strong> and go to <strong>Explore GPTs &gt; Create a GPT</strong>.</li>
                <li>In the <strong>Configure</strong> tab, scroll to the bottom and click <strong>Create new action</strong>.</li>
                <li>In the <strong>Import from URL</strong> box, paste:
                  <div className="mt-1 flex items-center gap-2">
                    <code className="bg-white dark:bg-stone-900 px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-200 font-mono text-[11px] select-all flex-1 truncate">
                      {baseUrl}/api/agent/openapi.json
                    </code>
                    <button
                      onClick={() => handleCopy(`${baseUrl}/api/agent/openapi.json`, 'chatgpt_openapi')}
                      className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 transition-all cursor-pointer"
                    >
                      {copiedKey === 'chatgpt_openapi' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </li>
                <li>Click <strong>Import</strong>. ChatGPT will automatically parse the endpoints: <code>searchProducts</code>, <code>getProductDetails</code>, and <code>createAgentCheckout</code>.</li>
                <li>Set <strong>Authentication</strong> to <code>None</code> (all validation is handled cryptographically server-side).</li>
                <li>Under <strong>Privacy Policy</strong>, input <code>{baseUrl}/?view=privacy</code>.</li>
                <li>Click <strong>Save &gt; Publish</strong>. ChatGPT users can now directly browse fantasy apparel, find sizes, and get 1-click checkout links inside chat!</li>
              </ol>
            </div>
          </div>
        )}

        {/* Gemini Guide */}
        {activeGuide === 'gemini' && (
          <div className="space-y-4 text-xs text-gray-700 dark:text-stone-300">
            <div className="p-4 bg-amber-50/70 dark:bg-amber-950/30 rounded-2xl border border-amber-100 dark:border-amber-900/60 space-y-2">
              <h4 className="font-heading font-black text-amber-950 dark:text-amber-200 text-sm flex items-center gap-2">
                <Globe size={16} className="text-amber-600 dark:text-amber-400" /> Google Gemini & Google Shopping Grounding
              </h4>
              <p className="leading-relaxed">
                Google Gemini actively grounds e-commerce product answers and AI Overviews using the <strong>Google Shopping Graph</strong> and standardized <strong>llms.txt</strong> files:
              </p>
              <ul className="list-disc list-inside space-y-2 leading-relaxed">
                <li>
                  <strong>Google Merchant Center Feed</strong>: Submit your feed URL to Google Merchant Center:
                  <div className="mt-1 flex items-center gap-2">
                    <code className="bg-white dark:bg-stone-900 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200 font-mono text-[11px] select-all flex-1 truncate">
                      {baseUrl}/api/feeds/google-shopping.xml
                    </code>
                    <button
                      onClick={() => handleCopy(`${baseUrl}/api/feeds/google-shopping.xml`, 'gemini_feed')}
                      className="px-3 py-1.5 bg-amber-600 text-white rounded-lg font-bold hover:bg-amber-700 transition-all cursor-pointer"
                    >
                      {copiedKey === 'gemini_feed' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </li>
                <li><strong>Gemini Function Calling</strong>: If building an enterprise Gemini assistant via Google Cloud Vertex AI or AI Studio, simply load <code>{baseUrl}/api/agent/openapi.json</code> as a Tool Declaration.</li>
                <li><strong>AI Crawler Access</strong>: Your <code>/robots.txt</code> allows <code>Google-Extended</code> to read <code>/llms.txt</code> daily.</li>
              </ul>
            </div>
          </div>
        )}

        {/* Copilot Guide */}
        {activeGuide === 'copilot' && (
          <div className="space-y-4 text-xs text-gray-700 dark:text-stone-300">
            <div className="p-4 bg-sky-50/70 dark:bg-sky-950/30 rounded-2xl border border-sky-100 dark:border-sky-900/60 space-y-2">
              <h4 className="font-heading font-black text-sky-950 dark:text-sky-200 text-sm flex items-center gap-2">
                <Cpu size={16} className="text-sky-600 dark:text-sky-400" /> Microsoft Copilot & Bing Shopping
              </h4>
              <p className="leading-relaxed">
                Microsoft Copilot indexes products through Bing Merchant Center and OpenSearch sitemaps:
              </p>
              <ul className="list-disc list-inside space-y-2 leading-relaxed">
                <li>
                  <strong>Sitemap with Deep Product Links</strong>:
                  <code className="block bg-white dark:bg-stone-900 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 text-sky-950 dark:text-sky-200 font-mono text-[11px] mt-1 select-all">
                    {baseUrl}/sitemap.xml
                  </code>
                </li>
                <li>
                  <strong>Agent Plugin Discovery</strong>:
                  <code className="block bg-white dark:bg-stone-900 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 text-sky-950 dark:text-sky-200 font-mono text-[11px] mt-1 select-all">
                    {baseUrl}/.well-known/agent.json
                  </code>
                </li>
                <li>Copilot automatically extracts price, stock, and returns policy from structured JSON-LD and your XML feed.</li>
              </ul>
            </div>
          </div>
        )}

        {/* Claude MCP Guide */}
        {activeGuide === 'claude_mcp' && (
          <div className="space-y-4 text-xs text-gray-700 dark:text-stone-300">
            <div className="p-4 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-2xl border border-emerald-100 dark:border-emerald-900/60 space-y-2">
              <h4 className="font-heading font-black text-emerald-950 dark:text-emerald-200 text-sm flex items-center gap-2">
                <Code2 size={16} className="text-emerald-600 dark:text-emerald-400" /> Anthropic Claude & Model Context Protocol (MCP)
              </h4>
              <p className="leading-relaxed">
                To connect Claude Desktop or custom Claude agents using the open-source <strong>Model Context Protocol (MCP)</strong>:
              </p>
              <div className="p-3 bg-stone-900 text-emerald-300 font-mono text-[11px] rounded-xl overflow-x-auto">
                <pre>{`// claude_desktop_config.json
{
  "mcpServers": {
    "fantasy_forge_commerce": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-fetch",
        "${baseUrl}/api/agent/openapi.json"
      ]
    }
  }
}`}</pre>
              </div>
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                Claude can then autonomously invoke <code>searchProducts</code> and generate checkout links directly in conversations.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
