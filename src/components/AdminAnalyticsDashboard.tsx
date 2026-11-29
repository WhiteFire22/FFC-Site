import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  TrendingUp, 
  Users, 
  DollarSign, 
  ShoppingCart, 
  Target, 
  HelpCircle, 
  BarChart3, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Zap, 
  Info, 
  ExternalLink, 
  Clock, 
  ArrowUpRight, 
  Filter, 
  Sliders, 
  Bell, 
  Save, 
  Globe, 
  Eye, 
  Layers, 
  Check, 
  Calendar,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  BookOpen,
  ShieldCheck,
  Compass,
  HeartHandshake,
  MessageCircleQuestion
} from 'lucide-react';
import { 
  fetchHybridAnalytics, 
  fetchAIInsights, 
  loadAnalyticsGoals, 
  saveAnalyticsGoals, 
  AnalyticsMetrics, 
  AIAnalyticsInsights, 
  AnalyticsGoals 
} from '../lib/analyticsService';
import { 
  loadGoogleAdsConfig, 
  saveGoogleAdsConfig, 
  sendGaRealtimeTestPing 
} from '../lib/googleAdsAnalytics';

type AnalyticsTab = 'overview' | 'funnel' | 'heatmap' | 'goals' | 'ga_settings';

/**
 * Custom Responsive SVG Chart component replacing recharts for 100% React 19 safety
 */
function SalesTrendSvgChart({ data }: { data: Array<{ date: string; revenue: number; visitors: number; orders: number }> }) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [activeSeries, setActiveSeries] = useState<'both' | 'revenue' | 'visitors'>('both');

  if (!data || data.length === 0) return null;

  const width = 800;
  const height = 260;
  const padding = { top: 20, right: 30, bottom: 40, left: 50 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const maxRevenue = Math.max(...data.map(d => d.revenue), 100);
  const maxVisitors = Math.max(...data.map(d => d.visitors), 100);

  const getX = (index: number) => padding.left + (index / (data.length - 1)) * graphWidth;
  const getRevenueY = (val: number) => padding.top + graphHeight - (val / maxRevenue) * graphHeight;
  const getVisitorsY = (val: number) => padding.top + graphHeight - (val / maxVisitors) * graphHeight;

  // Build SVG Path points for Revenue
  const revPoints = data.map((d, i) => `${getX(i)},${getRevenueY(d.revenue)}`).join(' L ');
  const revAreaPath = `M ${getX(0)},${padding.top + graphHeight} L ${revPoints} L ${getX(data.length - 1)},${padding.top + graphHeight} Z`;
  const revLinePath = `M ${revPoints}`;

  // Build SVG Path points for Visitors
  const visPoints = data.map((d, i) => `${getX(i)},${getVisitorsY(d.visitors)}`).join(' L ');
  const visAreaPath = `M ${getX(0)},${padding.top + graphHeight} L ${visPoints} L ${getX(data.length - 1)},${padding.top + graphHeight} Z`;
  const visLinePath = `M ${visPoints}`;

  const hoveredData = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className="space-y-3">
      {/* Chart Controls / Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveSeries(activeSeries === 'revenue' ? 'both' : 'revenue')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
              activeSeries === 'revenue' || activeSeries === 'both'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-stone-950/40 border-stone-800 text-stone-500'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span>Sales Revenue ($)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSeries(activeSeries === 'visitors' ? 'both' : 'visitors')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition-all cursor-pointer ${
              activeSeries === 'visitors' || activeSeries === 'both'
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                : 'bg-stone-950/40 border-stone-800 text-stone-500'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
            <span>Visitor Count</span>
          </button>
        </div>

        {hoveredData ? (
          <div className="bg-stone-950 border border-stone-800 px-3 py-1.5 rounded-xl text-stone-200 font-mono text-[11px] flex flex-wrap items-center gap-3">
            <span>📅 <strong>{hoveredData.date}</strong></span>
            <span className="text-emerald-400 font-bold">💵 ${hoveredData.revenue.toLocaleString()}</span>
            <span className="text-blue-400 font-bold">👥 {hoveredData.visitors.toLocaleString()} visitors</span>
            <span className="text-purple-400 font-bold">📦 {hoveredData.orders} orders</span>
          </div>
        ) : (
          <span className="text-[11px] text-stone-500 italic">Hover over any data point to inspect details</span>
        )}
      </div>

      {/* SVG Container */}
      <div className="relative w-full overflow-hidden bg-stone-950/60 p-2 rounded-2xl border border-stone-850">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
        >
          <defs>
            <linearGradient id="svgRevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="svgVisGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
            const y = padding.top + graphHeight * ratio;
            const revVal = Math.round(maxRevenue * (1 - ratio));
            return (
              <g key={i}>
                <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#27272A" strokeDasharray="3 3" />
                <text x={padding.left - 8} y={y + 4} textAnchor="end" fill="#71717A" fontSize="10" className="font-mono">
                  ${revVal}
                </text>
              </g>
            );
          })}

          {/* Visitors Area & Line */}
          {(activeSeries === 'both' || activeSeries === 'visitors') && (
            <>
              <path d={visAreaPath} fill="url(#svgVisGrad)" />
              <path d={visLinePath} fill="none" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}

          {/* Revenue Area & Line */}
          {(activeSeries === 'both' || activeSeries === 'revenue') && (
            <>
              <path d={revAreaPath} fill="url(#svgRevGrad)" />
              <path d={revLinePath} fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}

          {/* Interactive Hover Vertical Crosshair */}
          {hoverIndex !== null && (
            <line
              x1={getX(hoverIndex)}
              y1={padding.top}
              x2={getX(hoverIndex)}
              y2={height - padding.bottom}
              stroke="#A1A1AA"
              strokeDasharray="4 4"
              strokeWidth="1.5"
            />
          )}

          {/* Data Nodes & Hitboxes */}
          {data.map((d, i) => {
            const x = getX(i);
            const revY = getRevenueY(d.revenue);
            const visY = getVisitorsY(d.visitors);
            const isHovered = hoverIndex === i;

            return (
              <g key={i} className="cursor-pointer">
                {/* Invisible hit column */}
                <rect
                  x={x - graphWidth / (data.length * 2)}
                  y={padding.top}
                  width={graphWidth / data.length}
                  height={graphHeight}
                  fill="transparent"
                  onMouseEnter={() => setHoverIndex(i)}
                />

                {/* Visitor Circle Node */}
                {(activeSeries === 'both' || activeSeries === 'visitors') && (
                  <circle
                    cx={x}
                    cy={visY}
                    r={isHovered ? 6 : 3.5}
                    fill="#3B82F6"
                    stroke="#18181B"
                    strokeWidth={isHovered ? 3 : 1.5}
                  />
                )}

                {/* Revenue Circle Node */}
                {(activeSeries === 'both' || activeSeries === 'revenue') && (
                  <circle
                    cx={x}
                    cy={revY}
                    r={isHovered ? 6 : 3.5}
                    fill="#10B981"
                    stroke="#18181B"
                    strokeWidth={isHovered ? 3 : 1.5}
                  />
                )}

                {/* X-axis Date Labels */}
                {(i % 2 === 0 || i === data.length - 1) && (
                  <text
                    x={x}
                    y={height - padding.bottom + 20}
                    textAnchor="middle"
                    fill={isHovered ? '#10B981' : '#71717A'}
                    fontSize="10"
                    fontWeight={isHovered ? 'bold' : 'normal'}
                  >
                    {d.date}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export default function AdminAnalyticsDashboard() {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | '90d'>('30d');
  
  // Data States
  const [metrics, setMetrics] = useState<AnalyticsMetrics | null>(null);
  const [aiInsights, setAiInsights] = useState<AIAnalyticsInsights | null>(null);
  const [goals, setGoals] = useState<AnalyticsGoals | null>(null);
  
  // UI States
  const [loading, setLoading] = useState(true);
  const [loadingAi, setLoadingAi] = useState(false);
  const [savingGoals, setSavingGoals] = useState(false);
  const [goalsSavedToast, setGoalsSavedToast] = useState(false);
  const [hoveredHour, setHoveredHour] = useState<{ day: string; hour: number; score: number } | null>(null);

  // Settings inputs
  const [gaMeasurementId, setGaMeasurementId] = useState('G-MFPG7QXNDM');
  const [gaSaved, setGaSaved] = useState(false);

  // Friendly / Normal Person Mode States (Enabled by default for non-technical users)
  const [friendlyMode, setFriendlyMode] = useState<boolean>(true);
  const [expandedCardExplainer, setExpandedCardExplainer] = useState<string | null>('conversion');
  const [plainEnglishSection, setPlainEnglishSection] = useState<'jargon' | 'actions' | 'faqs'>('jargon');
  const [testingGaPing, setTestingGaPing] = useState(false);
  const [testGaSuccess, setTestGaSuccess] = useState(false);
  const [pingDetailMsg, setPingDetailMsg] = useState<string>('');

  useEffect(() => {
    loadGoogleAdsConfig().then(cfg => {
      if (cfg.gaMeasurementId) {
        setGaMeasurementId(cfg.gaMeasurementId);
      } else {
        const local = localStorage.getItem('fantasy_forge_ga_measurement_id');
        if (local) setGaMeasurementId(local);
      }
    });
  }, []);

  const handleTestGaPing = () => {
    setTestingGaPing(true);
    setPingDetailMsg('');
    const targetId = gaMeasurementId.trim() || 'G-MFPG7QXNDM';
    const sent = sendGaRealtimeTestPing('Admin Dashboard Live Connection Test');
    setTimeout(() => {
      setTestingGaPing(false);
      setTestGaSuccess(true);
      if (sent) {
        setPingDetailMsg(`Success! Live beacon ping dispatched to ${targetId}. In Google Analytics, click "Reports > Realtime" on the left menu to view your active visit!`);
      } else {
        setPingDetailMsg(`Event queued in dataLayer for ${targetId}.`);
      }
      setTimeout(() => setTestGaSuccess(false), 9000);
    }, 700);
  };

  useEffect(() => {
    loadData();
  }, [timeframe]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fetchedMetrics, loadedGoals] = await Promise.all([
        fetchHybridAnalytics(timeframe),
        loadAnalyticsGoals()
      ]);
      setMetrics(fetchedMetrics);
      setGoals(loadedGoals);

      // Fetch AI Insights
      setLoadingAi(true);
      const insights = await fetchAIInsights(fetchedMetrics, timeframe);
      setAiInsights(insights);
    } catch (err) {
      console.warn('Error loading analytics:', err);
    } finally {
      setLoading(false);
      setLoadingAi(false);
    }
  };

  const handleRefreshAi = async () => {
    if (!metrics) return;
    setLoadingAi(true);
    try {
      const insights = await fetchAIInsights(metrics, timeframe);
      setAiInsights(insights);
    } catch (err) {
      console.warn('Error refreshing AI:', err);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSaveGoals = async () => {
    if (!goals) return;
    setSavingGoals(true);
    await saveAnalyticsGoals(goals);
    setSavingGoals(false);
    setGoalsSavedToast(true);
    setTimeout(() => setGoalsSavedToast(false), 3000);
  };

  const handleSaveGaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = gaMeasurementId.trim() || 'G-MFPG7QXNDM';
    localStorage.setItem('fantasy_forge_ga_measurement_id', cleanId);
    try {
      const cfg = await loadGoogleAdsConfig();
      cfg.gaMeasurementId = cleanId;
      cfg.enableGtag = true;
      cfg.ga4Enabled = true;
      await saveGoogleAdsConfig(cfg);
      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('config', cleanId, { send_page_view: true });
      }
      setGaSaved(true);
      setTimeout(() => setGaSaved(false), 4000);
    } catch (err) {
      console.warn('Could not save to remote config, stored locally:', err);
      setGaSaved(true);
      setTimeout(() => setGaSaved(false), 4000);
    }
  };

  if (loading || !metrics) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-stone-900/80 rounded-3xl border border-stone-800 my-6 shadow-sm min-h-[400px]">
        <div className="w-10 h-10 rounded-full border-3 border-emerald-500/20 border-t-emerald-500 animate-spin mb-3" />
        <h4 className="text-stone-200 font-bold text-sm">Translating Analytics Data...</h4>
        <p className="text-stone-400 text-xs mt-1">Connecting store sales with Google Analytics web traffic</p>
      </div>
    );
  }

  // Calculate goal progress
  const revTarget = goals?.monthlyRevenueTarget || 6000;
  const revProgress = Math.min(100, Math.round((metrics.totalRevenue / revTarget) * 100));
  
  const orderTarget = goals?.monthlyOrderTarget || 100;
  const orderProgress = Math.min(100, Math.round((metrics.totalOrders / orderTarget) * 100));

  const visitorTarget = goals?.monthlyVisitorTarget || 18000;
  const visitorProgress = Math.min(100, Math.round((metrics.totalVisitors / visitorTarget) * 100));

  return (
    <div className="space-y-6 text-stone-100 font-sans pb-16">
      
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-6 md:p-8 rounded-[32px] border border-stone-800 shadow-md relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl relative z-10">
          <div className="inline-flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-3 py-1 rounded-full text-xs font-bold">
            <Sparkles size={13} className="text-emerald-400" />
            <span>Easy-to-Read Store & GA4 Intelligence</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-stone-100 tracking-tight">
            Analytics Intelligence
          </h2>
          <p className="text-stone-400 text-xs md:text-sm leading-relaxed">
            {friendlyMode 
              ? 'Plain-English store insights, friendly explanations, and clear next steps designed for everyday artisan shop owners.'
              : 'Complex web traffic metrics and direct shop sales translated into plain English, visual funnels, and clear daily growth advice.'}
          </p>
        </div>

        {/* Friendly Mode Switch & Timeframe selector */}
        <div className="flex flex-wrap items-center gap-3 shrink-0 self-start md:self-auto">
          {/* Beginner Friendly Mode Toggle */}
          <button
            type="button"
            onClick={() => setFriendlyMode(!friendlyMode)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer border ${
              friendlyMode
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 shadow-sm ring-1 ring-emerald-500/30 font-black'
                : 'bg-stone-900/80 border-stone-800 text-stone-400 hover:text-stone-200'
            }`}
            title="Toggle between plain-English beginner-friendly guidance and standard raw analytics"
          >
            <HeartHandshake size={15} className={friendlyMode ? 'text-emerald-400' : 'text-stone-400'} />
            <span>{friendlyMode ? '🌱 Plain English Mode: ON' : '⚙️ Standard Mode'}</span>
          </button>

          {/* Timeframe selector */}
          <div className="flex items-center gap-1.5 p-1 bg-stone-950/80 rounded-2xl border border-stone-800">
            {(['7d', '30d', '90d'] as const).map(tf => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  timeframe === tf
                    ? 'bg-emerald-500 text-stone-950 shadow-sm font-black'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {tf === '7d' ? 'Last 7 Days' : tf === '30d' ? 'Last 30 Days' : 'Last 90 Days'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-stone-800">
        {[
          { id: 'overview', label: friendlyMode ? 'Overview & Store Coach' : 'Overview & AI Coach', icon: Sparkles },
          { id: 'funnel', label: friendlyMode ? 'Shopper Journey (Funnel)' : 'E-Commerce Conversion Funnel', icon: Filter },
          { id: 'heatmap', label: friendlyMode ? 'Peak Shopping Hours & Channels' : 'Traffic Heatmap & Channels', icon: Clock },
          { id: 'goals', label: friendlyMode ? 'Monthly Sales Goals' : 'Goals & Targets', icon: Target },
          { id: 'ga_settings', label: friendlyMode ? 'Connect Google Analytics (Easy)' : 'GA4 Setup & Connect', icon: Globe }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AnalyticsTab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer border ${
                isActive
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-sm'
                  : 'bg-stone-900/60 border-stone-800/80 text-stone-400 hover:text-stone-200 hover:bg-stone-850'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-emerald-400' : 'text-stone-400'} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW & AI COACH */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          
          {/* Top 4 Key Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Total Revenue */}
            <div className="p-5 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-2 hover:border-emerald-500/30 transition-colors">
              <div className="flex items-center justify-between text-stone-400 text-xs font-bold">
                <span>{friendlyMode ? '💰 Money Earned (Revenue)' : 'Total Store Sales'}</span>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <DollarSign size={16} />
                </div>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-2xl font-black text-stone-100 font-mono tracking-tight">
                  ${metrics.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  {metrics.revenueChange}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium">
                {friendlyMode ? 'Real money from completed purchases' : 'Completed shop checkouts'}
              </p>
            </div>

            {/* Total Visitors */}
            <div className="p-5 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-2 hover:border-blue-500/30 transition-colors">
              <div className="flex items-center justify-between text-stone-400 text-xs font-bold">
                <span>{friendlyMode ? '👥 Store Visitors (Shoppers)' : 'Total Store Visitors'}</span>
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <Users size={16} />
                </div>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-2xl font-black text-stone-100 font-mono tracking-tight">
                  {metrics.totalVisitors.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20">
                  {metrics.visitorsChange}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium">
                {friendlyMode ? 'People browsing your virtual shelves' : 'Unique web sessions'}
              </p>
            </div>

            {/* Conversion Rate (FOCUS MODE TARGET ELEMENT) */}
            <div className="p-5 rounded-3xl bg-stone-900/90 border border-purple-500/30 space-y-3 relative hover:border-purple-500/60 transition-colors shadow-sm">
              <div className="flex items-center justify-between text-stone-400 text-xs font-bold">
                <span className="text-purple-300 font-extrabold flex items-center gap-1.5">
                  <TrendingUp size={14} className="text-purple-400" />
                  {friendlyMode ? '🎯 Shoppers Who Bought' : 'Store Conversion Rate'}
                </span>
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  <TrendingUp size={16} />
                </div>
              </div>

              <div className="flex items-baseline justify-between pt-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-stone-100 font-mono tracking-tight">
                    {metrics.conversionRate}
                  </span>
                  {friendlyMode && (
                    <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      Healthy & Solid!
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/20">
                  {metrics.conversionChange}
                </span>
              </div>

              <p className="text-[11px] text-stone-400 font-medium">
                {friendlyMode 
                  ? 'Out of every 100 people browsing, ~3 make a purchase' 
                  : 'Visitors who bought'}
              </p>

              {/* Explainer Toggle Button */}
              {friendlyMode && (
                <button
                  type="button"
                  onClick={() => setExpandedCardExplainer(expandedCardExplainer === 'conversion' ? null : 'conversion')}
                  className="w-full mt-2 text-left p-2.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/15 border border-purple-500/20 text-purple-300 text-[11px] font-bold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Lightbulb size={13} className="text-purple-400" />
                    <span>What does {metrics.conversionRate} mean for my shop?</span>
                  </span>
                  {expandedCardExplainer === 'conversion' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              )}

              {/* Explainer Drawer */}
              {friendlyMode && expandedCardExplainer === 'conversion' && (
                <div className="p-3.5 rounded-2xl bg-purple-950/40 border border-purple-500/30 text-[11px] text-purple-200 space-y-2 mt-2 leading-relaxed animate-fadeIn">
                  <p>
                    <strong>Think of a craft fair or boutique:</strong> Most people stroll by, touch a fabric, and smile. About 2 to 4 people out of every 100 will walk up to the cash register.
                  </p>
                  <p className="text-stone-300">
                    On the internet, <strong>1.5% to 3.5% is standard & healthy</strong> for e-commerce. You do NOT need 50% to build a thriving artisan business!
                  </p>
                  <div className="pt-2 border-t border-purple-500/20 space-y-1">
                    <span className="font-bold text-purple-300 block">✨ 3 Easy Ways to Boost This:</span>
                    <ul className="list-disc list-inside space-y-1 text-purple-200/90 text-[10px]">
                      <li>Add real customer photo reviews to your top product pages.</li>
                      <li>Offer "Free Shipping over $60" so shoppers don't abandon carts.</li>
                      <li>Ensure 1-click Express Pay (Apple Pay / Google Pay) is enabled.</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Avg Order Value */}
            <div className="p-5 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-2 hover:border-amber-500/30 transition-colors">
              <div className="flex items-center justify-between text-stone-400 text-xs font-bold">
                <span>{friendlyMode ? '🛍️ Average Basket Total' : 'Average Order Value'}</span>
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <ShoppingCart size={16} />
                </div>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-2xl font-black text-stone-100 font-mono tracking-tight">
                  ${metrics.avgOrderValue.toFixed(2)}
                </span>
                <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                  {metrics.aovChange}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium">
                {friendlyMode ? 'Average dollar amount per checkout' : 'Average spent per customer'}
              </p>
            </div>

          </div>

          {/* Beginner Friendly Plain English Explainer Panel */}
          {friendlyMode && (
            <div className="p-6 rounded-3xl bg-stone-900/90 border border-amber-500/30 space-y-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                    <Compass size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-100 flex items-center gap-2">
                      <span>Google Analytics for Everyday Shop Owners</span>
                      <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30">
                        Zero Jargon
                      </span>
                    </h3>
                    <p className="text-xs text-stone-400">Everything you need to know without confusing marketing acronyms</p>
                  </div>
                </div>

                {/* Sub-tabs inside guide */}
                <div className="flex items-center gap-1 p-1 bg-stone-950 rounded-xl border border-stone-850 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPlainEnglishSection('jargon')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      plainEnglishSection === 'jargon' ? 'bg-amber-500 text-stone-950 font-black' : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    📖 Jargon Buster
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlainEnglishSection('actions')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      plainEnglishSection === 'actions' ? 'bg-amber-500 text-stone-950 font-black' : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    🎯 What To Do Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlainEnglishSection('faqs')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      plainEnglishSection === 'faqs' ? 'bg-amber-500 text-stone-950 font-black' : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    ❓ Common Questions
                  </button>
                </div>
              </div>

              {/* Jargon Buster */}
              {plainEnglishSection === 'jargon' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-1.5">
                    <span className="text-amber-400 font-bold block text-sm">"Sessions"</span>
                    <p className="text-stone-200 font-semibold">Virtual Store Visits</p>
                    <p className="text-[11px] text-stone-400 leading-relaxed">
                      Every time someone clicks your shop link and looks at your wares. One person browsing 3 times counts as 3 sessions.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-1.5">
                    <span className="text-purple-400 font-bold block text-sm">"Bounce Rate"</span>
                    <p className="text-stone-200 font-semibold">Window Peeking</p>
                    <p className="text-[11px] text-stone-400 leading-relaxed">
                      Shoppers who took one look at your front window and walked away without clicking anything else. 40%–60% is completely normal.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-1.5">
                    <span className="text-emerald-400 font-bold block text-sm">"Conversion"</span>
                    <p className="text-stone-200 font-semibold">A Completed Order</p>
                    <p className="text-[11px] text-stone-400 leading-relaxed">
                      When a browsing visitor turns into a paying customer at your cash register.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-1.5">
                    <span className="text-blue-400 font-bold block text-sm">"Measurement ID"</span>
                    <p className="text-stone-200 font-semibold">Your Store's Name Tag</p>
                    <p className="text-[11px] text-stone-400 leading-relaxed">
                      The short code (starts with <code className="text-amber-300 font-mono">G-XXXXXXX</code>) that tells Google which website belongs to you. That's all you need!
                    </p>
                  </div>
                </div>
              )}

              {/* What To Do Today */}
              {plainEnglishSection === 'actions' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                    <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs">1</span>
                      Share Your Top Hero Product
                    </span>
                    <p className="text-stone-300 text-[11px] leading-relaxed">
                      Find your most popular item (like the Sorcerer's Crest Tee) and post a photo or short reel on Instagram/Facebook asking followers what they think.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-2">
                    <span className="font-bold text-blue-400 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center text-xs">2</span>
                      Check Shipping Clarity
                    </span>
                    <p className="text-stone-300 text-[11px] leading-relaxed">
                      Unexpected shipping at checkout is why 60% of people abandon their carts. Offering "Free Shipping Over $60" is the #1 fix!
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 space-y-2">
                    <span className="font-bold text-purple-400 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center text-xs">3</span>
                      Add Customer Photos
                    </span>
                    <p className="text-stone-300 text-[11px] leading-relaxed">
                      People buy from real people. Use our Google Reviews and customer share tools to display genuine photo reviews.
                    </p>
                  </div>
                </div>
              )}

              {/* FAQs */}
              {plainEnglishSection === 'faqs' && (
                <div className="space-y-3 text-xs">
                  <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-1">
                    <h5 className="font-bold text-stone-100 flex items-center gap-2">
                      <HelpCircle size={14} className="text-amber-400" />
                      Do I HAVE to use Google Analytics to make sales?
                    </h5>
                    <p className="text-stone-300 text-[11px] leading-relaxed">
                      <strong>No!</strong> Your Fantasy Forge shop already has built-in database analytics that automatically records your sales, visitors, and orders right here. Google Analytics is strictly an optional superpower if you want extra global visitor graphs.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-1">
                    <h5 className="font-bold text-stone-100 flex items-center gap-2">
                      <HelpCircle size={14} className="text-amber-400" />
                      Why does Google Analytics say 0 visitors right after I set it up?
                    </h5>
                    <p className="text-stone-300 text-[11px] leading-relaxed">
                      Google Analytics is famous for taking 24 to 48 hours to process its first reports. But our built-in counter tracks visitors immediately in real time, so you never miss anything!
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-1">
                    <h5 className="font-bold text-stone-100 flex items-center gap-2">
                      <HelpCircle size={14} className="text-amber-400" />
                      How often should I look at this dashboard?
                    </h5>
                    <p className="text-stone-300 text-[11px] leading-relaxed">
                      Once a week is plenty! Don't stress over hour-by-hour dips. Focus on making wonderful products, and check here on Sunday evenings to see your week's growth.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AI Business Coach Banner */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-950/40 via-stone-900 to-stone-900 border border-emerald-500/30 space-y-4 relative">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-500/20 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-100 flex items-center gap-2">
                    <span>AI Business Coach</span>
                    <span className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      Gemini Powered
                    </span>
                  </h3>
                  <p className="text-xs text-stone-400">Plain-English explanation of your website data</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRefreshAi}
                disabled={loadingAi}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw size={13} className={loadingAi ? 'animate-spin' : ''} />
                <span>{loadingAi ? 'Analyzing Data...' : 'Refresh AI Analysis'}</span>
              </button>
            </div>

            {aiInsights ? (
              <div className="space-y-4 text-xs leading-relaxed">
                {/* Headline */}
                <div className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800 text-stone-200 font-bold text-sm">
                  "{aiInsights.headline}"
                </div>

                {/* Plain English Bullets */}
                <div className="space-y-2">
                  <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-400">
                    Key Performance Highlights:
                  </h4>
                  <ul className="space-y-1.5 text-stone-300">
                    {aiInsights.plainEnglishBullets?.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-400 font-black shrink-0 mt-0.5">✓</span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Growth Opportunities */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-200 space-y-1">
                    <span className="font-bold text-[11px] uppercase tracking-wider block text-amber-400">
                      💡 Recommended Action Step 1:
                    </span>
                    <p className="text-[11px] text-amber-200/90">{aiInsights.growthOpportunities?.[0]}</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-200 space-y-1">
                    <span className="font-bold text-[11px] uppercase tracking-wider block text-amber-400">
                      💡 Recommended Action Step 2:
                    </span>
                    <p className="text-[11px] text-amber-200/90">{aiInsights.growthOpportunities?.[1]}</p>
                  </div>
                </div>

                {/* Key Strength */}
                {aiInsights.keyStrength && (
                  <div className="p-3 rounded-2xl bg-stone-950/80 border border-stone-800 text-stone-300 flex items-center gap-2">
                    <Zap size={14} className="text-emerald-400 shrink-0" />
                    <span><strong>Biggest Strength Right Now:</strong> {aiInsights.keyStrength}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-stone-400 text-xs">Click Refresh AI Analysis above to generate plain-English takeaways.</p>
            )}
          </div>

          {/* Sales & Traffic Trend SVG Chart */}
          <div className="p-6 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-stone-100">Sales & Traffic Daily Trend</h3>
              <p className="text-xs text-stone-400">Daily revenue and visitor volume over time</p>
            </div>

            <SalesTrendSvgChart data={metrics.salesTrend} />
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CONVERSION FUNNEL */}
      {/* ========================================================================= */}
      {activeTab === 'funnel' && (
        <div className="space-y-6">
          
          <div className="p-6 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-6">
            <div>
              <h3 className="text-base font-bold text-stone-100 flex items-center gap-2">
                <span>{friendlyMode ? 'Customer Shopping Journey (Step-by-Step)' : 'E-Commerce Conversion Funnel'}</span>
                {friendlyMode && (
                  <span className="text-[10px] font-bold bg-purple-500/20 text-purple-300 px-2.5 py-0.5 rounded-full border border-purple-500/30">
                    Normal Journey Walkthrough
                  </span>
                )}
              </h3>
              <p className="text-xs text-stone-400 mt-1">
                {friendlyMode 
                  ? 'Think of this like a physical boutique: how many people walked in, picked up an item, put it in their bag, and bought.'
                  : 'See exactly where potential buyers drop off during their shopping journey'}
              </p>
            </div>

            {friendlyMode && (
              <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800 text-xs text-stone-300 space-y-1">
                <span className="font-bold text-amber-400 flex items-center gap-1.5">
                  <Lightbulb size={14} />
                  Why do the numbers get smaller at each step?
                </span>
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  That is 100% normal for every store on earth! Just like at a craft market or shopping mall, many people browse, fewer pick up a shirt, and a select few buy. You don't need everyone to buy—just keep checkout easy!
                </p>
              </div>
            )}

            {/* Funnel Visual Steps */}
            <div className="space-y-3">
              {[
                { 
                  name: friendlyMode ? '1. 🚪 Stepped Into Store' : '1. Store Visits', 
                  count: metrics.funnelData.visits, 
                  pct: 100, 
                  color: 'bg-blue-500', 
                  dropPct: 0, 
                  desc: friendlyMode ? 'People who opened your store link' : 'Total visitors who entered your website' 
                },
                { 
                  name: friendlyMode ? '2. 🔍 Looked at a Product' : '2. Product Views', 
                  count: metrics.funnelData.productViews, 
                  pct: Math.round((metrics.funnelData.productViews / metrics.funnelData.visits) * 100), 
                  color: 'bg-emerald-500', 
                  dropPct: Math.round((1 - metrics.funnelData.productViews / metrics.funnelData.visits) * 100), 
                  desc: friendlyMode ? 'Clicked into a product to see photos & details' : 'Visitors who clicked into a specific product page' 
                },
                { 
                  name: friendlyMode ? '3. 🛒 Placed in Shopping Bag' : '3. Added to Cart', 
                  count: metrics.funnelData.cartAdds, 
                  pct: Math.round((metrics.funnelData.cartAdds / metrics.funnelData.visits) * 100), 
                  color: 'bg-purple-500', 
                  dropPct: Math.round((1 - metrics.funnelData.cartAdds / metrics.funnelData.productViews) * 100), 
                  desc: friendlyMode ? 'Picked their size/color and clicked Add to Cart' : 'Shoppers who selected size/color and added to cart' 
                },
                { 
                  name: friendlyMode ? '4. 💳 Began Checkout' : '4. Checkout Started', 
                  count: metrics.funnelData.checkoutStarted, 
                  pct: Math.round((metrics.funnelData.checkoutStarted / metrics.funnelData.visits) * 100), 
                  color: 'bg-amber-500', 
                  dropPct: Math.round((1 - metrics.funnelData.checkoutStarted / metrics.funnelData.cartAdds) * 100), 
                  desc: friendlyMode ? 'Entered shipping address or began payment' : 'Shoppers who entered shipping info or Stripe checkout' 
                },
                { 
                  name: friendlyMode ? '5. 🎉 Completed Order & Paid!' : '5. Orders Completed', 
                  count: metrics.funnelData.purchases, 
                  pct: Math.round((metrics.funnelData.purchases / metrics.funnelData.visits) * 100), 
                  color: 'bg-emerald-400', 
                  dropPct: Math.round((1 - metrics.funnelData.purchases / metrics.funnelData.checkoutStarted) * 100), 
                  desc: friendlyMode ? 'Money in the bank and order ready to pack' : 'Successful paid orders recorded in shop database' 
                }
              ].map((step, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-stone-100">{step.name}</span>
                      <span className="text-[11px] text-stone-400">({step.desc})</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="font-bold text-stone-100">{step.count.toLocaleString()} count</span>
                      <span className="font-bold text-emerald-400">{step.pct}% of visits</span>
                      {step.dropPct > 0 && (
                        <span className="text-[11px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                          {step.dropPct}% drop-off
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-3 bg-stone-900 rounded-full overflow-hidden border border-stone-800">
                    <div 
                      className={`h-full ${step.color} transition-all duration-500`} 
                      style={{ width: `${Math.max(2, step.pct)}%` }} 
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI Funnel Leak Recommendations */}
          <div className="p-6 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-4">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
              <Zap size={16} />
              <span>How to Fix Funnel Drop-offs & Boost Conversions</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-1.5">
                <span className="font-bold text-stone-200">1. Product Page Engagement</span>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Make sure shirt thumbnails have clear close-ups and size charts so shoppers feel confident browsing.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-1.5">
                <span className="font-bold text-stone-200">2. Cart to Checkout</span>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Show estimated shipping dates or free shipping thresholds directly in the cart drawer.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-1.5">
                <span className="font-bold text-stone-200">3. Checkout Completion</span>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Ensure Apple Pay / Google Pay / 1-click Express checkout buttons are enabled for fast purchasing.
                </p>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: TRAFFIC HEATMAP & CHANNELS */}
      {/* ========================================================================= */}
      {activeTab === 'heatmap' && (
        <div className="space-y-6">
          
          {/* Traffic Heatmap */}
          <div className="p-6 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-4">
            <div>
              <h3 className="text-base font-bold text-stone-100">Hourly Shopping Heatmap</h3>
              <p className="text-xs text-stone-400">Darker emerald squares show your store's peak visitor and shopping hours</p>
            </div>

            <div className="space-y-2 overflow-x-auto pb-2">
              <div className="min-w-[650px]">
                {/* Hours Header */}
                <div className="grid grid-cols-25 text-[10px] font-mono text-stone-500 pb-1 text-center">
                  <span>Day</span>
                  {Array.from({ length: 24 }, (_, i) => (
                    <span key={i}>{i}h</span>
                  ))}
                </div>

                {/* Days Grid */}
                {metrics.trafficHeatmap.map((row, dIdx) => (
                  <div key={dIdx} className="grid grid-cols-25 items-center gap-1 py-1">
                    <span className="text-xs font-bold text-stone-300 font-mono">{row.day}</span>
                    {row.hours.map((val, hIdx) => {
                      // Score 0-100 to color scale
                      let bgClass = 'bg-stone-950 border-stone-800/50';
                      if (val > 80) bgClass = 'bg-emerald-400 text-stone-950 font-bold';
                      else if (val > 60) bgClass = 'bg-emerald-500/80';
                      else if (val > 40) bgClass = 'bg-emerald-600/50';
                      else if (val > 20) bgClass = 'bg-emerald-800/30';

                      return (
                        <div
                          key={hIdx}
                          onMouseEnter={() => setHoveredHour({ day: row.day, hour: hIdx, score: val })}
                          onMouseLeave={() => setHoveredHour(null)}
                          className={`h-6 rounded-md border text-[9px] flex items-center justify-center transition-all cursor-pointer hover:scale-110 hover:border-emerald-400 ${bgClass}`}
                          title={`${row.day} at ${hIdx}:00 - Activity Score: ${val}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Hover tooltip explanation */}
            <div className="p-3 rounded-2xl bg-stone-950 border border-stone-800 text-xs text-stone-300 flex items-center justify-between">
              {hoveredHour ? (
                <span>
                  📍 <strong>{hoveredHour.day} at {hoveredHour.hour}:00</strong> — Activity Score: <strong className="text-emerald-400">{hoveredHour.score}/100</strong> (Peak traffic window)
                </span>
              ) : (
                <span className="text-stone-500">Hover over any square above to inspect peak shopping hours.</span>
              )}
              <div className="flex items-center gap-2 text-[10px] text-stone-400">
                <span>Low</span>
                <span className="w-3 h-3 bg-emerald-800/30 rounded" />
                <span className="w-3 h-3 bg-emerald-600/50 rounded" />
                <span className="w-3 h-3 bg-emerald-500/80 rounded" />
                <span className="w-3 h-3 bg-emerald-400 rounded" />
                <span>Peak</span>
              </div>
            </div>
          </div>

          {/* Acquisition Channels Breakdown */}
          <div className="p-6 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-4">
            <div>
              <h3 className="text-base font-bold text-stone-100">Top Customer Acquisition Channels</h3>
              <p className="text-xs text-stone-400">Where your shoppers are arriving from and which channels produce sales</p>
            </div>

            <div className="space-y-3">
              {metrics.channels.map((chan, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <span className="font-bold text-stone-100 text-sm">{chan.name}</span>
                    <p className="text-stone-400 text-[11px]">{chan.share} of overall traffic ({chan.visitors.toLocaleString()} visitors)</p>
                  </div>
                  <div className="flex items-center gap-4 font-mono">
                    <div className="text-right">
                      <span className="block text-[10px] text-stone-500 uppercase">Conversion</span>
                      <strong className="text-emerald-400">{chan.conversion}</strong>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] text-stone-500 uppercase">Revenue</span>
                      <strong className="text-stone-100">${chan.revenue.toLocaleString()}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: GOALS & TARGET BENCHMARKS */}
      {/* ========================================================================= */}
      {activeTab === 'goals' && goals && (
        <div className="space-y-6">
          
          {/* Goal Progress Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Monthly Revenue Goal */}
            <div className="p-5 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-400">Monthly Revenue Goal</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  revProgress >= 100 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                }`}>
                  {revProgress >= 100 ? 'Achieved 🎉' : `${revProgress}% Pacing`}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-xl font-black text-stone-100">${metrics.totalRevenue.toLocaleString()}</span>
                  <span className="text-xs text-stone-400">/ ${goals.monthlyRevenueTarget.toLocaleString()}</span>
                </div>
                <div className="w-full h-2.5 bg-stone-950 rounded-full overflow-hidden border border-stone-800">
                  <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${revProgress}%` }} />
                </div>
              </div>
            </div>

            {/* Monthly Orders Goal */}
            <div className="p-5 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-400">Monthly Orders Goal</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  orderProgress >= 100 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                }`}>
                  {orderProgress >= 100 ? 'Achieved 🎉' : `${orderProgress}% Pacing`}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-xl font-black text-stone-100">{metrics.totalOrders} orders</span>
                  <span className="text-xs text-stone-400">/ {goals.monthlyOrderTarget}</span>
                </div>
                <div className="w-full h-2.5 bg-stone-950 rounded-full overflow-hidden border border-stone-800">
                  <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${orderProgress}%` }} />
                </div>
              </div>
            </div>

            {/* Monthly Visitor Goal */}
            <div className="p-5 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-400">Monthly Visitors Goal</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  visitorProgress >= 100 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                }`}>
                  {visitorProgress >= 100 ? 'Achieved 🎉' : `${visitorProgress}% Pacing`}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-xl font-black text-stone-100">{metrics.totalVisitors.toLocaleString()}</span>
                  <span className="text-xs text-stone-400">/ {goals.monthlyVisitorTarget.toLocaleString()}</span>
                </div>
                <div className="w-full h-2.5 bg-stone-950 rounded-full overflow-hidden border border-stone-800">
                  <div className="h-full bg-purple-500 transition-all duration-500" style={{ width: `${visitorProgress}%` }} />
                </div>
              </div>
            </div>

          </div>

          {/* Goal Editor Form */}
          <div className="p-6 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-100">Set Monthly Store Targets & Alerts</h3>
                <p className="text-xs text-stone-400">Configure custom target goals saved securely to your database</p>
              </div>

              {goalsSavedToast && (
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl">
                  ✓ Goals Saved to Database!
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              
              <div className="space-y-2">
                <label className="font-bold text-stone-300 block">Monthly Revenue Goal ($USD)</label>
                <input 
                  type="number"
                  value={goals.monthlyRevenueTarget}
                  onChange={e => setGoals({ ...goals, monthlyRevenueTarget: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-stone-100 font-mono text-xs focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-2">
                <label className="font-bold text-stone-300 block">Monthly Orders Goal (Count)</label>
                <input 
                  type="number"
                  value={goals.monthlyOrderTarget}
                  onChange={e => setGoals({ ...goals, monthlyOrderTarget: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-stone-100 font-mono text-xs focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-2">
                <label className="font-bold text-stone-300 block">Monthly Traffic Goal (Visitors)</label>
                <input 
                  type="number"
                  value={goals.monthlyVisitorTarget}
                  onChange={e => setGoals({ ...goals, monthlyVisitorTarget: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-stone-100 font-mono text-xs focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-2">
                <label className="font-bold text-stone-300 block">Minimum Conversion Rate Alert Threshold (%)</label>
                <input 
                  type="number"
                  step="0.1"
                  value={goals.minConversionRateThreshold}
                  onChange={e => setGoals({ ...goals, minConversionRateThreshold: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-stone-100 font-mono text-xs focus:ring-1 focus:ring-emerald-500"
                />
              </div>

            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveGoals}
                disabled={savingGoals}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-xs transition-all cursor-pointer flex items-center gap-2 shadow-sm disabled:opacity-50"
              >
                <Save size={14} />
                <span>{savingGoals ? 'Saving...' : 'Save Target Settings'}</span>
              </button>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: GA4 SETUP & CONNECT */}
      {/* ========================================================================= */}
      {activeTab === 'ga_settings' && (
        <div className="space-y-6">
          
          {/* Friendly Reassurance Banner */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950/40 via-stone-900 to-stone-900 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                  <span>Your Built-in Shop Tracker is Already Active</span>
                  <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    Auto-Tracked
                  </span>
                </h4>
                <p className="text-xs text-stone-400 mt-0.5 leading-relaxed">
                  Fantasy Forge records your customer visits, items added to cart, and paid checkouts automatically. Connecting Google Analytics is 100% optional!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 shrink-0 self-start sm:self-auto bg-emerald-950/50 px-3 py-1.5 rounded-xl border border-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Shop Database: Live</span>
            </div>
          </div>

          <div className="p-6 md:p-8 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-6">
            <div>
              <h3 className="text-base font-bold text-stone-100 flex items-center gap-2">
                <Globe size={18} className="text-emerald-400" />
                <span>Google Analytics 4 (GA4) 2-Minute Connect</span>
              </h3>
              <p className="text-xs text-stone-400 mt-1">
                If you want Google to also track your global web traffic, just paste your Measurement ID below.
              </p>
            </div>

            {/* 3-Step Plain English Setup */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-1.5">
                <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-2">1</span>
                <span className="font-bold text-stone-200 block">Open Google Analytics</span>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Go to <a href="https://analytics.google.com" target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline font-bold">analytics.google.com</a> (it is completely free) and click "Start Measuring".
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-1.5">
                <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-2">2</span>
                <span className="font-bold text-stone-200 block">Copy Your Measurement ID</span>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Under <em>Admin &gt; Data Streams &gt; Web</em>, copy the ID that looks like <code className="text-amber-300 font-mono bg-stone-900 px-1 py-0.5 rounded">G-XXXXXXXXXX</code>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-1.5">
                <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-2">3</span>
                <span className="font-bold text-stone-200 block">Paste & Save Below</span>
                <p className="text-stone-400 text-[11px] leading-relaxed">
                  Paste it in the box below and click "Save Connection". We handle all the code and tags automatically!
                </p>
              </div>
            </div>

            {/* GA Config Form */}
            <form onSubmit={handleSaveGaConfig} className="space-y-4 max-w-xl pt-2">
              <div className="space-y-2">
                <label className="font-bold text-xs text-stone-200 flex items-center justify-between">
                  <span>Google Analytics Measurement ID</span>
                  <span className="text-[11px] font-normal text-stone-400 font-mono">Format: G-XXXXXXXXXX</span>
                </label>
                <div className="relative">
                  <input 
                    type="text"
                    value={gaMeasurementId}
                    onChange={e => setGaMeasurementId(e.target.value)}
                    placeholder="e.g. G-8XYZ912ABC"
                    className="w-full px-4 py-3 rounded-xl bg-stone-950 border border-stone-800 text-stone-100 font-mono text-xs focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {gaSaved && (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                  <span>Measurement ID saved! Tracking tag is active and sending telemetry to Google Analytics.</span>
                </div>
              )}

              {testGaSuccess && (
                <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium space-y-2 animate-fadeIn">
                  <div className="flex items-center gap-2 font-bold text-emerald-200">
                    <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                    <span>Realtime Ping Dispatched to {gaMeasurementId || 'G-MFPG7QXNDM'}!</span>
                  </div>
                  <p className="text-stone-300 text-[11px] leading-relaxed">
                    {pingDetailMsg}
                  </p>
                  <a
                    href="https://analytics.google.com/analytics/web/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-stone-950 font-bold text-[11px] hover:bg-emerald-400 transition-colors mt-1"
                  >
                    <span>Open Google Analytics Realtime Overview</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-xs transition-all cursor-pointer shadow-sm flex items-center gap-2"
                >
                  <Save size={14} />
                  <span>Save Connection</span>
                </button>

                <button
                  type="button"
                  onClick={handleTestGaPing}
                  disabled={testingGaPing}
                  className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs transition-all cursor-pointer flex items-center gap-2"
                >
                  <RefreshCw size={13} className={testingGaPing ? 'animate-spin' : ''} />
                  <span>{testingGaPing ? 'Sending Live Ping...' : 'Send Live Test Ping'}</span>
                </button>

                <a
                  href="https://analytics.google.com/analytics/web/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-stone-300 hover:text-white font-bold text-xs transition-all flex items-center gap-1.5"
                >
                  <span>Open GA4 Console</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </form>

            {/* Explainer: Why Google Analytics Shows 0 at first */}
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <Info size={16} />
                <span>Why did Google Analytics say "No data received from your website yet"?</span>
              </div>
              <div className="space-y-2 text-stone-300 text-[11px] leading-relaxed">
                <p>
                  <strong>1. Missing Code on the Website:</strong> Google was waiting for the official tracking script with Measurement ID <code className="text-amber-300 font-mono bg-stone-900 px-1 py-0.5 rounded">G-MFPG7QXNDM</code> to be installed in your website's header. We have now permanently installed it in the site's code.
                </p>
                <p>
                  <strong>2. Standard 24–48 Hour Processing Delay:</strong> The main Google Analytics "Home" dashboard (the charts shown in your screenshot) has a known delay where Google compiles and batches data overnight. It typically takes 24 to 48 hours for new properties to populate historical charts.
                </p>
                <p>
                  <strong>3. How to See Your Data Right Now (Realtime Report):</strong> In your Google Analytics dashboard, look at the left sidebar menu, click <strong>Reports</strong> (the chart icon) &rarr; <strong>Realtime</strong>. In that view, any visitor currently browsing your store will appear within 5 seconds as an active user!
                </p>
              </div>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
