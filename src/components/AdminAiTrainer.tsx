import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Brain, 
  PlusCircle, 
  Search, 
  Filter, 
  CheckCircle2, 
  AlertCircle, 
  Trash2, 
  Edit3, 
  Save, 
  RotateCcw, 
  MessageSquare, 
  Package, 
  Truck, 
  ShieldCheck, 
  Tag, 
  Eye, 
  Play, 
  Loader2, 
  Bot, 
  User, 
  Check, 
  X, 
  Layers,
  ArrowRight,
  BookOpen
} from 'lucide-react';
import { 
  AiTrainingConfig, 
  AiTrainingPair, 
  AiTrainingRule, 
  AiCustomerContext 
} from '../types/aiTraining';
import { 
  loadAiTrainingConfig, 
  saveAiTrainingConfig, 
  DEFAULT_AI_TRAINING_CONFIG 
} from '../lib/aiTraining';
import { cn } from '../lib/utils';
import { auth } from '../lib/firebase';

interface AdminAiTrainerProps {
  onNotify?: (msg: string, type: 'success' | 'error') => void;
}

const CATEGORIES = [
  { key: 'all', label: 'All Knowledge' },
  { key: 'order_status', label: 'Order Status & Tracking', icon: Package },
  { key: 'shipping', label: 'Shipping & Delivery', icon: Truck },
  { key: 'sizing', label: 'Sizing & Fit', icon: Layers },
  { key: 'returns', label: 'Returns & Guarantee', icon: ShieldCheck },
  { key: 'discounts', label: 'Discounts & Rewards', icon: Tag },
  { key: 'general', label: 'General Lore & Support', icon: BookOpen }
];

export default function AdminAiTrainer({ onNotify }: AdminAiTrainerProps) {
  const [config, setConfig] = useState<AiTrainingConfig>(DEFAULT_AI_TRAINING_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'pairs' | 'rules' | 'sandbox' | 'learned'>('pairs');

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Modal / Form state for Training Pairs
  const [isPairModalOpen, setIsPairModalOpen] = useState(false);
  const [editingPairId, setEditingPairId] = useState<string | null>(null);
  const [formQuery, setFormQuery] = useState('');
  const [formReply, setFormReply] = useState('');
  const [formCategory, setFormCategory] = useState<AiTrainingPair['category']>('order_status');
  const [formKeywords, setFormKeywords] = useState('');

  // Rules form state
  const [persona, setPersona] = useState('');
  const [tone, setTone] = useState('');
  const [orderGuidance, setOrderGuidance] = useState('');
  const [rulesList, setRulesList] = useState<AiTrainingRule[]>([]);
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleContent, setNewRuleContent] = useState('');
  const [isAddingRule, setIsAddingRule] = useState(false);

  // Sandbox state
  const [testQuery, setTestQuery] = useState('What is the status of my previous order?');
  const [testScenario, setTestScenario] = useState<'with_order' | 'no_orders' | 'guest'>('with_order');
  const [testingAi, setTestingAi] = useState(false);
  const [testResponse, setTestResponse] = useState<string | null>(null);
  const [isSandboxFallback, setIsSandboxFallback] = useState(false);

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const data = await loadAiTrainingConfig();
      setConfig(data);
      setPersona(data.systemPersona || DEFAULT_AI_TRAINING_CONFIG.systemPersona);
      setTone(data.toneGuidance || DEFAULT_AI_TRAINING_CONFIG.toneGuidance);
      setOrderGuidance(data.orderStatusGuidance || DEFAULT_AI_TRAINING_CONFIG.orderStatusGuidance);
      setRulesList(data.rules || DEFAULT_AI_TRAINING_CONFIG.rules);
    } catch (err) {
      console.error("Failed loading AI training config:", err);
      onNotify?.("Failed loading AI training configurations", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleSavePair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formQuery.trim() || !formReply.trim()) return;

    setSaving(true);
    try {
      const rawKeywords = formKeywords
        .split(',')
        .map(k => k.trim().toLowerCase())
        .filter(Boolean);

      const existingPair = editingPairId ? config.pairs.find(p => p.id === editingPairId) : null;

      const newPair: AiTrainingPair = {
        id: editingPairId || `pair-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        userQuery: formQuery.trim(),
        idealReply: formReply.trim(),
        category: formCategory,
        keywords: rawKeywords.length > 0 ? rawKeywords : [formQuery.trim().toLowerCase().slice(0, 25)],
        isActive: existingPair ? existingPair.isActive : true,
        source: existingPair ? existingPair.source : 'admin_studio',
        createdAt: existingPair ? existingPair.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      let updatedPairs: AiTrainingPair[];
      if (editingPairId) {
        updatedPairs = config.pairs.map(p => p.id === editingPairId ? newPair : p);
      } else {
        updatedPairs = [newPair, ...config.pairs];
      }

      const updatedConfig: AiTrainingConfig = {
        ...config,
        pairs: updatedPairs
      };

      await saveAiTrainingConfig(updatedConfig);
      setConfig(updatedConfig);
      setIsPairModalOpen(false);
      setEditingPairId(null);
      setFormQuery('');
      setFormReply('');
      setFormKeywords('');
      onNotify?.(editingPairId ? "Training Q&A pair updated!" : "New training example taught to Scribe!", "success");
    } catch (err) {
      console.error(err);
      onNotify?.("Failed saving training pair", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleEditPair = (pair: AiTrainingPair) => {
    setEditingPairId(pair.id);
    setFormQuery(pair.userQuery);
    setFormReply(pair.idealReply);
    setFormCategory(pair.category);
    setFormKeywords((pair.keywords || []).join(', '));
    setIsPairModalOpen(true);
  };

  const handleDeletePair = async (id: string) => {
    if (!window.confirm("Are you sure you want to remove this training pair? Scribe will no longer use it as a training reference.")) {
      return;
    }

    try {
      const updatedPairs = config.pairs.filter(p => p.id !== id);
      const updatedConfig = { ...config, pairs: updatedPairs };
      await saveAiTrainingConfig(updatedConfig);
      setConfig(updatedConfig);
      onNotify?.("Training example removed.", "success");
    } catch (err) {
      console.error(err);
      onNotify?.("Failed removing training pair", "error");
    }
  };

  const handleTogglePair = async (id: string, currentActive: boolean) => {
    try {
      const updatedPairs = config.pairs.map(p => p.id === id ? { ...p, isActive: !currentActive, updatedAt: new Date().toISOString() } : p);
      const updatedConfig = { ...config, pairs: updatedPairs };
      await saveAiTrainingConfig(updatedConfig);
      setConfig(updatedConfig);
      onNotify?.(`Training pair ${!currentActive ? 'activated' : 'paused'}.`, "success");
    } catch (err) {
      console.error(err);
      onNotify?.("Failed updating status", "error");
    }
  };

  const handleSaveDirectives = async () => {
    setSaving(true);
    try {
      const updatedConfig: AiTrainingConfig = {
        ...config,
        systemPersona: persona,
        toneGuidance: tone,
        orderStatusGuidance: orderGuidance,
        rules: rulesList
      };

      await saveAiTrainingConfig(updatedConfig);
      setConfig(updatedConfig);
      onNotify?.("AI Persona & Store Rules synchronized across the Guild!", "success");
    } catch (err) {
      console.error(err);
      onNotify?.("Failed saving store rules", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAddRule = () => {
    if (!newRuleTitle.trim() || !newRuleContent.trim()) return;
    const newRule: AiTrainingRule = {
      id: `rule-${Date.now()}`,
      title: newRuleTitle.trim(),
      rule: newRuleContent.trim(),
      isActive: true,
      category: 'general'
    };
    setRulesList(prev => [...prev, newRule]);
    setNewRuleTitle('');
    setNewRuleContent('');
    setIsAddingRule(false);
  };

  const handleToggleRule = (id: string) => {
    setRulesList(prev => prev.map(r => r.id === id ? { ...r, isActive: !r.isActive } : r));
  };

  const handleDeleteRule = (id: string) => {
    setRulesList(prev => prev.filter(r => r.id !== id));
  };

  const handleResetDefaults = async () => {
    if (!window.confirm("Reset all AI training, Persona directives, and default examples to standard Guild presets? Any custom training will be replaced.")) {
      return;
    }
    setSaving(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      await fetch('/api/ai/training/reset', { 
        method: 'POST',
        headers: {
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        }
      });
      await saveAiTrainingConfig(DEFAULT_AI_TRAINING_CONFIG);
      setConfig(DEFAULT_AI_TRAINING_CONFIG);
      setPersona(DEFAULT_AI_TRAINING_CONFIG.systemPersona);
      setTone(DEFAULT_AI_TRAINING_CONFIG.toneGuidance);
      setOrderGuidance(DEFAULT_AI_TRAINING_CONFIG.orderStatusGuidance);
      setRulesList(DEFAULT_AI_TRAINING_CONFIG.rules);
      onNotify?.("AI Training reset to standard factory presets.", "success");
    } catch (err) {
      console.error(err);
      onNotify?.("Failed resetting configuration", "error");
    } finally {
      setSaving(false);
    }
  };

  // Run Test in Simulator Sandbox
  const handleRunSimulator = async () => {
    if (!testQuery.trim() || testingAi) return;
    setTestingAi(true);
    setTestResponse(null);

    let scenarioContext: AiCustomerContext;
    if (testScenario === 'with_order') {
      scenarioContext = {
        isAuthenticated: true,
        email: 'sithknight2@gmail.com',
        displayName: 'Guild Champion',
        recentOrders: [
          {
            id: 'ORD-2026-98124',
            date: 'September 18, 2026',
            status: 'Processing',
            total: 68.50,
            itemCount: 1,
            itemsSummary: '1x Spellcaster Heavy Fleece Hoodie (Size: L, Charcoal)',
            carrier: 'USPS Ground Advantage'
          }
        ]
      };
    } else if (testScenario === 'no_orders') {
      scenarioContext = {
        isAuthenticated: true,
        email: 'newbie_adventurer@gmail.com',
        displayName: 'New Adventurer',
        recentOrders: []
      };
    } else {
      scenarioContext = {
        isAuthenticated: false
      };
    }

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: testQuery,
          customerContext: scenarioContext
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTestResponse(data.reply);
      setIsSandboxFallback(!!data.isFallback);
    } catch (err: any) {
      setTestResponse("Simulator notice: Backend service currently experiencing high traffic or offline. Check network logs.");
      setIsSandboxFallback(true);
    } finally {
      setTestingAi(false);
    }
  };

  // Filtered training pairs
  const filteredPairs = config.pairs.filter(pair => {
    const matchesCategory = selectedCategory === 'all' || pair.category === selectedCategory;
    const matchesSearch = !searchQuery.trim() || 
      pair.userQuery.toLowerCase().includes(searchQuery.toLowerCase()) ||
      pair.idealReply.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (pair.keywords || []).some(k => k.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const learnedPairs = config.pairs.filter(p => p.source === 'in_chat_learning');

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="w-10 h-10 animate-spin text-amber-500 mx-auto mb-3" />
        <p className="text-sm font-semibold text-stone-600 dark:text-stone-300">Summoning Forge Scribe Knowledge Archives...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-stone-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-amber-400/20 via-transparent to-transparent pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/30 rounded-full text-xs font-bold text-amber-200 border border-amber-400/30 backdrop-blur-xs">
              <Brain size={14} className="animate-pulse" />
              <span>AI Training & Continuous Learning Engine</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black font-heading tracking-tight text-white flex items-center gap-3">
              Forge Scribe Knowledge Studio
            </h2>
            <p className="text-amber-100/90 text-sm max-w-2xl leading-relaxed">
              Teach and fine-tune your store's AI Concierge. Add Q&A training examples, teach order lookup behavior, and review corrections submitted in real-time as customers and staff chat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setEditingPairId(null);
                setFormQuery('');
                setFormReply('');
                setFormKeywords('');
                setIsPairModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm rounded-xl transition-all shadow-md hover:shadow-lg cursor-pointer"
            >
              <PlusCircle size={16} />
              <span>Teach New Q&A Pair</span>
            </button>
            <button
              onClick={handleResetDefaults}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-stone-200 hover:text-white text-xs font-semibold rounded-xl transition-all border border-white/15 cursor-pointer"
              title="Reset AI training to original defaults"
            >
              <RotateCcw size={14} />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Quick Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10">
          <div className="bg-black/20 rounded-xl p-3 backdrop-blur-xs">
            <span className="text-[11px] uppercase tracking-wider text-amber-200/70 font-bold block">Trained Examples</span>
            <span className="text-xl font-extrabold text-white">{config.pairs.length} Pairs</span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 backdrop-blur-xs">
            <span className="text-[11px] uppercase tracking-wider text-amber-200/70 font-bold block">Active Directives</span>
            <span className="text-xl font-extrabold text-amber-300">
              {rulesList.filter(r => r.isActive).length} Rules
            </span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 backdrop-blur-xs">
            <span className="text-[11px] uppercase tracking-wider text-amber-200/70 font-bold block">Learned in Chat</span>
            <span className="text-xl font-extrabold text-emerald-300">{learnedPairs.length} Live Pairs</span>
          </div>
          <div className="bg-black/20 rounded-xl p-3 backdrop-blur-xs">
            <span className="text-[11px] uppercase tracking-wider text-amber-200/70 font-bold block">Engine Status</span>
            <span className="text-xl font-extrabold text-amber-200 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping inline-block" />
              Active
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex border-b border-stone-200 dark:border-stone-800 gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveSubTab('pairs')}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer",
            activeSubTab === 'pairs'
              ? "border-amber-600 text-amber-600 dark:text-amber-400 dark:border-amber-400"
              : "border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
          )}
        >
          <MessageSquare size={16} />
          <span>Q&A Training Library ({config.pairs.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('rules')}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer",
            activeSubTab === 'rules'
              ? "border-amber-600 text-amber-600 dark:text-amber-400 dark:border-amber-400"
              : "border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
          )}
        >
          <ShieldCheck size={16} />
          <span>Order Intelligence & Persona Rules</span>
        </button>

        <button
          onClick={() => setActiveSubTab('sandbox')}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer",
            activeSubTab === 'sandbox'
              ? "border-amber-600 text-amber-600 dark:text-amber-400 dark:border-amber-400"
              : "border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
          )}
        >
          <Play size={16} />
          <span>Interactive Test Simulator</span>
        </button>

        <button
          onClick={() => setActiveSubTab('learned')}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer",
            activeSubTab === 'learned'
              ? "border-amber-600 text-amber-600 dark:text-amber-400 dark:border-amber-400"
              : "border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
          )}
        >
          <Sparkles size={16} />
          <span>Learned Along The Way ({learnedPairs.length})</span>
        </button>
      </div>

      {/* TAB 1: Q&A Training Library */}
      {activeSubTab === 'pairs' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" size={16} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search queries, replies, or keywords..."
                className="w-full pl-10 pr-4 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-500 dark:text-stone-100"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {CATEGORIES.map(cat => (
                <button
                  key={cat.key}
                  onClick={() => setSelectedCategory(cat.key)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer",
                    selectedCategory === cat.key
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Training Pairs Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPairs.map(pair => (
              <div
                key={pair.id}
                className={cn(
                  "bg-white dark:bg-stone-900 border rounded-2xl p-5 shadow-xs transition-all flex flex-col justify-between",
                  pair.isActive 
                    ? "border-stone-200 dark:border-stone-800 hover:border-amber-300 dark:hover:border-amber-700" 
                    : "border-stone-200/60 dark:border-stone-800/60 opacity-60 bg-stone-50 dark:bg-stone-950"
                )}
              >
                <div className="space-y-3">
                  {/* Top metadata badges */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        {pair.category.replace('_', ' ')}
                      </span>
                      {pair.source === 'in_chat_learning' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1">
                          <Sparkles size={10} /> Learned In-Chat
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleTogglePair(pair.id, pair.isActive)}
                        className={cn(
                          "px-2 py-1 text-[11px] font-bold rounded-md transition-colors cursor-pointer",
                          pair.isActive
                            ? "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "text-stone-500 bg-stone-100 dark:bg-stone-800 dark:text-stone-400"
                        )}
                        title={pair.isActive ? "Click to pause this training example" : "Click to activate this training example"}
                      >
                        {pair.isActive ? "Active" : "Paused"}
                      </button>
                      <button
                        onClick={() => handleEditPair(pair)}
                        className="p-1.5 text-stone-400 hover:text-amber-600 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
                        title="Edit training pair"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        onClick={() => handleDeletePair(pair.id)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
                        title="Delete training pair"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Customer Query */}
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1 mb-1">
                      <User size={12} /> Customer Query
                    </span>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      "{pair.userQuery}"
                    </h4>
                  </div>

                  {/* Trained Response */}
                  <div className="bg-stone-50 dark:bg-stone-950/60 p-3.5 rounded-xl border border-stone-100 dark:border-stone-800/80">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1 mb-1.5">
                      <Bot size={12} /> Trained Ideal Reply
                    </span>
                    <p className="text-xs text-stone-700 dark:text-stone-300 whitespace-pre-wrap leading-relaxed">
                      {pair.idealReply}
                    </p>
                  </div>
                </div>

                {/* Keywords tags */}
                {pair.keywords && pair.keywords.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap mt-3 pt-3 border-t border-stone-100 dark:border-stone-800 text-[10px] text-stone-400">
                    <span className="font-semibold">Keywords:</span>
                    {pair.keywords.map((kw, i) => (
                      <span key={i} className="bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 rounded text-stone-600 dark:text-stone-300">
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {filteredPairs.length === 0 && (
            <div className="text-center py-16 bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-stone-300 dark:border-stone-800 p-8">
              <Search className="w-10 h-10 text-stone-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-stone-700 dark:text-stone-300">No training examples matched your filter</h3>
              <p className="text-xs text-stone-500 mt-1">Try another search term or click "Teach New Q&A Pair" to add one.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Rules & Persona */}
      {activeSubTab === 'rules' && (
        <div className="space-y-6 bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs">
          <div>
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <ShieldCheck className="text-amber-500" />
              Core Intelligence & Tone Directives
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              These guidelines are injected into the Forge Scribe engine for every customer conversation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1">
                  System Persona Directive
                </label>
                <textarea
                  rows={3}
                  value={persona}
                  onChange={e => setPersona(e.target.value)}
                  className="w-full p-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 dark:text-stone-200 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1">
                  Tone & Brevity Rules
                </label>
                <textarea
                  rows={3}
                  value={tone}
                  onChange={e => setTone(e.target.value)}
                  className="w-full p-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 dark:text-stone-200 leading-relaxed"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1">
                Order Status Lookup Intelligence (Crucial)
              </label>
              <textarea
                rows={7}
                value={orderGuidance}
                onChange={e => setOrderGuidance(e.target.value)}
                className="w-full p-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 dark:text-stone-200 font-mono leading-relaxed"
              />
              <p className="text-[11px] text-stone-400 mt-1">
                Dictates how Scribe answers questions like "What is the status of my previous order?" when customer context is supplied vs when a guest asks.
              </p>
            </div>
          </div>

          {/* Store Rules List */}
          <div className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Active Policy Directives ({rulesList.length})
              </h4>
              <button
                onClick={() => setIsAddingRule(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
              >
                <PlusCircle size={13} />
                <span>Add Store Rule</span>
              </button>
            </div>

            {isAddingRule && (
              <div className="p-4 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-xl space-y-3">
                <input
                  type="text"
                  placeholder="Rule Title (e.g., Rush Crafting Policy)"
                  value={newRuleTitle}
                  onChange={e => setNewRuleTitle(e.target.value)}
                  className="w-full p-2 text-xs bg-white dark:bg-stone-900 border rounded-lg dark:text-stone-100"
                />
                <textarea
                  rows={2}
                  placeholder="Rule definition that Scribe must strictly adhere to..."
                  value={newRuleContent}
                  onChange={e => setNewRuleContent(e.target.value)}
                  className="w-full p-2 text-xs bg-white dark:bg-stone-900 border rounded-lg dark:text-stone-100"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setIsAddingRule(false)}
                    className="px-3 py-1 text-xs font-semibold text-stone-500 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddRule}
                    className="px-3 py-1 text-xs font-bold bg-amber-600 text-white rounded-lg cursor-pointer"
                  >
                    Save Rule
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {rulesList.map(rule => (
                <div
                  key={rule.id}
                  className="p-3 bg-stone-50 dark:bg-stone-950 rounded-xl border border-stone-200 dark:border-stone-800 flex items-start justify-between gap-4"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-stone-900 dark:text-stone-100">{rule.title}</span>
                      <span className={cn(
                        "text-[9px] px-2 py-0.5 rounded-full font-bold uppercase",
                        rule.isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-stone-200 text-stone-600"
                      )}>
                        {rule.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                      {rule.rule}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleToggleRule(rule.id)}
                      className="px-2 py-1 text-[10px] font-bold rounded bg-stone-200 hover:bg-stone-300 dark:bg-stone-800 cursor-pointer"
                    >
                      {rule.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      onClick={() => handleDeleteRule(rule.id)}
                      className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              onClick={handleSaveDirectives}
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm rounded-xl transition-all shadow-md cursor-pointer"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              <span>Save & Publish AI Directives</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Interactive Sandbox Simulator */}
      {activeSubTab === 'sandbox' && (
        <div className="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
          <div>
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Play className="text-emerald-500" />
              Scribe Simulator & Test Sandbox
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              Verify how your trained Scribe responds to specific questions using realistic customer scenarios (such as asking about previous orders).
            </p>
          </div>

          {/* Test Configuration */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-stone-50 dark:bg-stone-950 rounded-xl border border-stone-200 dark:border-stone-800">
            <div className="md:col-span-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                Simulated Customer Profile
              </label>
              <div className="space-y-1.5">
                <label className={cn(
                  "flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-all",
                  testScenario === 'with_order' ? "bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-700 font-bold" : "border-stone-200 dark:border-stone-800"
                )}>
                  <input
                    type="radio"
                    name="scenario"
                    checked={testScenario === 'with_order'}
                    onChange={() => setTestScenario('with_order')}
                    className="mt-0.5 text-amber-600"
                  />
                  <div>
                    <span className="text-stone-900 dark:text-stone-100">Logged-In with Order ORD-2026-98124</span>
                    <p className="text-[10px] text-stone-500 font-normal">Customer has an active Spellcaster Hoodie order in Processing status.</p>
                  </div>
                </label>

                <label className={cn(
                  "flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-all",
                  testScenario === 'no_orders' ? "bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-700 font-bold" : "border-stone-200 dark:border-stone-800"
                )}>
                  <input
                    type="radio"
                    name="scenario"
                    checked={testScenario === 'no_orders'}
                    onChange={() => setTestScenario('no_orders')}
                    className="mt-0.5 text-amber-600"
                  />
                  <div>
                    <span className="text-stone-900 dark:text-stone-100">Logged-In with NO Orders</span>
                    <p className="text-[10px] text-stone-500 font-normal">Registered customer who hasn't completed any purchases yet.</p>
                  </div>
                </label>

                <label className={cn(
                  "flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-all",
                  testScenario === 'guest' ? "bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-700 font-bold" : "border-stone-200 dark:border-stone-800"
                )}>
                  <input
                    type="radio"
                    name="scenario"
                    checked={testScenario === 'guest'}
                    onChange={() => setTestScenario('guest')}
                    className="mt-0.5 text-amber-600"
                  />
                  <div>
                    <span className="text-stone-900 dark:text-stone-100">Guest Visitor (Not Logged In)</span>
                    <p className="text-[10px] text-stone-500 font-normal">Anonymous visitor without account context.</p>
                  </div>
                </label>
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                Customer Message to Test
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={testQuery}
                  onChange={e => setTestQuery(e.target.value)}
                  placeholder="e.g., What is the status of my previous order?"
                  className="flex-1 p-3 text-sm bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-amber-500 dark:text-stone-100"
                />
                <button
                  onClick={handleRunSimulator}
                  disabled={testingAi || !testQuery.trim()}
                  className="px-5 py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm rounded-xl transition-all shadow-sm flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {testingAi ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                  <span>Test Scribe</span>
                </button>
              </div>

              {/* Preset test query chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-stone-400 font-semibold">Quick Prompts:</span>
                {[
                  "What is the status of my previous order?",
                  "Where is my package ORD-2026-98124?",
                  "How long does shipping take?",
                  "What if my hoodie does not fit?",
                  "Do you offer free delivery?"
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setTestQuery(prompt);
                    }}
                    className="text-[11px] px-2.5 py-1 bg-stone-200/70 hover:bg-stone-300 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-lg transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Test Output Box */}
          {testResponse && (
            <div className="bg-stone-50 dark:bg-stone-950 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bot className="text-amber-600 dark:text-amber-400" size={18} />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                    Simulated Scribe Reply
                  </h4>
                  {isSandboxFallback && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Rule-Based Intelligence
                    </span>
                  )}
                </div>

                <button
                  onClick={() => {
                    setEditingPairId(null);
                    setFormQuery(testQuery);
                    setFormReply(testResponse || '');
                    setFormCategory('order_status');
                    setFormKeywords(testQuery.toLowerCase().slice(0, 30));
                    setIsPairModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 rounded-lg transition-colors cursor-pointer"
                >
                  <Edit3 size={13} />
                  <span>Teach Scribe a Refined Answer</span>
                </button>
              </div>

              <div className="p-4 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 text-sm text-stone-800 dark:text-stone-100 whitespace-pre-wrap leading-relaxed">
                {testResponse}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Learned Along The Way */}
      {activeSubTab === 'learned' && (
        <div className="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
          <div>
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Sparkles className="text-emerald-500" />
              Real-Time Learned Examples ({learnedPairs.length})
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              Whenever you or staff click "Teach Scribe" or "Correct Answer" inside the chat widget, the corrected knowledge appears here and is immediately learned by the AI.
            </p>
          </div>

          {learnedPairs.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-stone-200 dark:border-stone-800 rounded-2xl p-8">
              <Sparkles className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-stone-700 dark:text-stone-300">No In-Chat Corrections Submitted Yet</h4>
              <p className="text-xs text-stone-500 mt-1 max-w-md mx-auto">
                In the bottom-right AI Concierge chat, click the "Teach Scribe" button under any assistant message to teach it a customized answer on the fly!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {learnedPairs.map(pair => (
                <div key={pair.id} className="p-4 bg-stone-50 dark:bg-stone-950 rounded-xl border border-stone-200 dark:border-stone-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1">
                      <Sparkles size={10} /> Learned In-Chat
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {new Date(pair.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold text-stone-400 block">Question:</span>
                    <p className="text-xs font-bold text-stone-900 dark:text-stone-100">"{pair.userQuery}"</p>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold text-stone-400 block">Learned Answer:</span>
                    <p className="text-xs text-stone-700 dark:text-stone-300 whitespace-pre-wrap bg-white dark:bg-stone-900 p-2.5 rounded-lg border border-stone-200 dark:border-stone-800 mt-1">
                      {pair.idealReply}
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                    <button
                      onClick={() => handleEditPair(pair)}
                      className="px-2.5 py-1 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-100/50 rounded cursor-pointer"
                    >
                      Refine
                    </button>
                    <button
                      onClick={() => handleDeletePair(pair.id)}
                      className="px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      Archive
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Add/Edit Training Q&A Pair */}
      {isPairModalOpen && (
        <div className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 rounded-2xl max-w-xl w-full border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className="text-amber-600 dark:text-amber-400" size={20} />
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {editingPairId ? 'Edit Training Example' : 'Teach New Scribe Example'}
                </h3>
              </div>
              <button
                onClick={() => setIsPairModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePair} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                  Customer Question / Query <span className="text-amber-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., What is the status of my previous order?"
                  value={formQuery}
                  onChange={e => setFormQuery(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                  Category
                </label>
                <select
                  value={formCategory}
                  onChange={e => setFormCategory(e.target.value as any)}
                  className="w-full p-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-amber-500 dark:text-stone-100"
                >
                  <option value="order_status">Order Status & Tracking</option>
                  <option value="shipping">Shipping & Delivery</option>
                  <option value="sizing">Sizing & Fit</option>
                  <option value="returns">Returns & Realm Guarantee</option>
                  <option value="discounts">Discounts & Guild Perks</option>
                  <option value="products">Product Quality & Craftsmanship</option>
                  <option value="general">General Tavern Support</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                  Ideal Trained Response <span className="text-amber-600">*</span>
                </label>
                <textarea
                  required
                  rows={5}
                  placeholder="The exact, courteous, accurate response Scribe should provide..."
                  value={formReply}
                  onChange={e => setFormReply(e.target.value)}
                  className="w-full p-3 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 dark:text-stone-100 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                  Keywords / Synonyms (comma separated)
                </label>
                <input
                  type="text"
                  placeholder="e.g., status, my order, previous order, tracking, package"
                  value={formKeywords}
                  onChange={e => setFormKeywords(e.target.value)}
                  className="w-full p-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 dark:text-stone-100"
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsPairModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-stone-500 hover:text-stone-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>{editingPairId ? 'Update Training Pair' : 'Save & Teach Scribe'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
