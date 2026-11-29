import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Truck, 
  Package, 
  Home, 
  CheckCircle2, 
  Clock, 
  RefreshCw, 
  Search, 
  Filter, 
  ExternalLink, 
  Copy, 
  Check, 
  MapPin, 
  Calendar, 
  AlertCircle, 
  ChevronDown, 
  ChevronUp, 
  ShieldCheck, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  Boxes,
  Compass,
  Layers,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';

export interface ShippingCheckpoint {
  date: string;
  time: string;
  status: string;
  location: string;
  detail: string;
  completed: boolean;
}

export interface ShippingItem {
  name: string;
  quantity?: number;
  size?: string;
  color?: string;
  status?: string;
  sku?: string;
  thumbnail?: string;
}

export interface TrackedParcel {
  id: string;
  parcelLabel?: string;
  orderReference: string;
  networkNode: string;
  trackingNumber: string;
  carrier: string;
  carrierService?: string;
  trackingUrl?: string;
  status: 'Delivered' | 'Out for Delivery' | 'In Transit' | 'In Production' | string;
  statusCategory: 'delivered' | 'out_for_delivery' | 'in_transit' | 'in_production';
  stageIndex: number;
  progressPercentage: number;
  estimatedDelivery?: string;
  actualDelivery?: string;
  currentLocation?: string;
  originLocation?: string;
  destination?: string;
  items?: ShippingItem[];
  relevantUpdate: string;
  lastUpdated: string;
  checkpoints?: ShippingCheckpoint[];
}

export interface ShippingDashboardSummary {
  totalShipments: number;
  deliveredCount: number;
  outForDeliveryCount: number;
  inTransitCount: number;
  inProductionCount: number;
  onTimeRate: string;
  autoSyncSchedule: string;
  nextSyncTime: string;
  lastSyncTimestamp: string;
}

interface ShippingDashboardProps {
  onClose?: () => void;
  onNavigate?: (view: string) => void;
  className?: string;
}

export default function ShippingDashboard({ onClose, onNavigate, className }: ShippingDashboardProps) {
  const { isDark } = useTheme();
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ShippingDashboardSummary | null>(null);
  const [shipments, setShipments] = useState<TrackedParcel[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'delivered' | 'out_for_delivery' | 'in_transit' | 'in_production'>('all');
  const [expandedShipments, setExpandedShipments] = useState<Record<string, boolean>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [customLookupCode, setCustomLookupCode] = useState<string>('');
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [lookupLoading, setLookupLoading] = useState<boolean>(false);

  // Fetch real-time status data from fulfillment APIs
  const fetchShippingData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setSyncing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/shipping-dashboard/realtime-status');
      if (!res.ok) {
        throw new Error(`Failed to load shipping telemetry (HTTP ${res.status})`);
      }
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary || null);
        setShipments(data.shipments || []);
        // Auto-expand the first shipment
        if (data.shipments && data.shipments.length > 0) {
          setExpandedShipments(prev => ({
            ...prev,
            [data.shipments[0].id]: true
          }));
        }
      } else {
        throw new Error(data.error || 'Logistics network unavailable');
      }
    } catch (err: any) {
      console.error('ShippingDashboard fetch error:', err);
      setError(err?.message || 'Unable to sync shipping data. Please try again.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    fetchShippingData();

    // 3x daily background auto-refresh interval (polling every 15 minutes)
    const interval = setInterval(() => {
      fetchShippingData(true);
    }, 15 * 60 * 1000);

    return () => clearInterval(interval);
  }, [fetchShippingData]);

  // Handle single tracking code copy
  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Toggle timeline expansion
  const toggleExpand = (id: string) => {
    setExpandedShipments(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // On-demand direct carrier tracking lookup
  const handleCustomLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customLookupCode.trim()) return;

    setLookupLoading(true);
    setLookupResult(null);

    try {
      const clean = customLookupCode.trim().replace(/[\s\-_]/g, '');
      const res = await fetch(`/api/fulfillment/carrier-status?trackingCode=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (data.success) {
        setLookupResult(data);
      } else {
        setLookupResult({ error: data.error || 'Tracking number not found in carrier registry.' });
      }
    } catch (err: any) {
      setLookupResult({ error: err?.message || 'Lookup failed' });
    } finally {
      setLookupLoading(false);
    }
  };

  // Filtered parcels based on search and status tabs
  const filteredShipments = useMemo(() => {
    return shipments.filter(s => {
      const matchesStatus = statusFilter === 'all' || s.statusCategory === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        s.trackingNumber.toLowerCase().includes(q) ||
        s.orderReference.toLowerCase().includes(q) ||
        s.carrier.toLowerCase().includes(q) ||
        s.networkNode.toLowerCase().includes(q) ||
        (s.destination && s.destination.toLowerCase().includes(q)) ||
        (s.items && s.items.some(it => it.name.toLowerCase().includes(q)));

      return matchesStatus && matchesSearch;
    });
  }, [shipments, statusFilter, searchQuery]);

  return (
    <div className={cn("w-full max-w-full space-y-8 animate-fade-in text-left", className)}>
      
      {/* Top Banner Navigation & Header */}
      <div className="bg-white dark:bg-stone-900 rounded-[32px] p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-sm relative overflow-hidden">
        {/* Background glow accents */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 dark:bg-amber-400/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-sky-500/5 dark:bg-sky-400/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              {onClose && (
                <button
                  onClick={onClose}
                  className="p-2 -ml-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  title="Go Back"
                >
                  <ArrowLeft size={18} />
                </button>
              )}
              <span className="px-3 py-1 rounded-full bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border border-amber-500/30">
                <Activity size={12} className="text-amber-500 animate-pulse" />
                <span>Live Logistics Telemetry</span>
              </span>
              <span className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                <span>3x Daily Auto-Sync Active</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-heading font-black text-stone-900 dark:text-stone-100 tracking-tight">
              Shipping & Logistics Dashboard
            </h1>
            <p className="text-sm text-stone-500 dark:text-stone-400 max-w-2xl leading-relaxed">
              Real-time shipment telemetry, carrier dispatch status, and doorstep delivery milestones across our fulfillment network.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              onClick={() => fetchShippingData(true)}
              disabled={syncing || loading}
              className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-stone-950 font-bold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              title="Poll shipping data live from carrier networks"
            >
              <RefreshCw size={14} className={cn(syncing && "animate-spin")} />
              <span>{syncing ? "Syncing Networks..." : "Sync Shipping Data"}</span>
            </button>
            {summary && (
              <div className="text-[10px] text-stone-400 dark:text-stone-500 text-right hidden lg:block font-mono">
                <div>Next Polling Cycle: {summary.nextSyncTime}</div>
                <div>Schedule: 08:00 • 14:00 • 20:00 EST</div>
              </div>
            )}
          </div>
        </div>

        {/* Live Overview Stats Cards */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 mt-8 pt-6 border-t border-stone-150 dark:border-stone-800/80">
            <div className="p-3.5 bg-stone-50/80 dark:bg-stone-850/60 rounded-2xl border border-stone-200/80 dark:border-stone-750 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 dark:text-stone-500 block">Total Parcels</span>
              <div className="flex items-center gap-2">
                <Boxes size={18} className="text-amber-500" />
                <span className="text-xl font-heading font-black text-stone-900 dark:text-stone-100">{summary.totalShipments}</span>
              </div>
            </div>

            <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200/60 dark:border-emerald-900/40 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">Delivered</span>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-500" />
                <span className="text-xl font-heading font-black text-emerald-950 dark:text-emerald-200">{summary.deliveredCount}</span>
              </div>
            </div>

            <div className="p-3.5 bg-sky-50/60 dark:bg-sky-950/20 rounded-2xl border border-sky-200/60 dark:border-sky-900/40 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-400 block">Out for Delivery</span>
              <div className="flex items-center gap-2">
                <Truck size={18} className="text-sky-500" />
                <span className="text-xl font-heading font-black text-sky-950 dark:text-sky-200">{summary.outForDeliveryCount}</span>
              </div>
            </div>

            <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-950/20 rounded-2xl border border-indigo-200/60 dark:border-indigo-900/40 space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-400 block">In Transit</span>
              <div className="flex items-center gap-2">
                <Compass size={18} className="text-indigo-500" />
                <span className="text-xl font-heading font-black text-indigo-950 dark:text-indigo-200">{summary.inTransitCount}</span>
              </div>
            </div>

            <div className="p-3.5 bg-purple-50/60 dark:bg-purple-950/20 rounded-2xl border border-purple-200/60 dark:border-purple-900/40 space-y-1 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 dark:text-purple-400 block">On-Time Rate</span>
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-purple-500" />
                <span className="text-xl font-heading font-black text-purple-950 dark:text-purple-200">{summary.onTimeRate}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Direct Carrier Tracking Code Lookup Box */}
      <div className="bg-stone-50 dark:bg-stone-850/90 rounded-2xl p-4 sm:p-5 border border-stone-200 dark:border-stone-750">
        <form onSubmit={handleCustomLookup} className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={customLookupCode}
              onChange={(e) => setCustomLookupCode(e.target.value)}
              placeholder="Search or lookup any carrier tracking number (e.g. 92612903108205543400114309)..."
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <button
            type="submit"
            disabled={lookupLoading || !customLookupCode.trim()}
            className="w-full sm:w-auto px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50 shrink-0"
          >
            {lookupLoading ? "Querying Carrier..." : "Query Carrier Registry"}
          </button>
        </form>

        {/* Quick Carrier Lookup Result Dropdown */}
        {lookupResult && (
          <div className="mt-4 p-4 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700 text-xs animate-fade-in space-y-2">
            {lookupResult.error ? (
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <AlertCircle size={15} />
                <span>{lookupResult.error}</span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold">{lookupResult.trackingNumber}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      {lookupResult.status}
                    </span>
                    <span className="text-stone-400">• {lookupResult.carrier}</span>
                  </div>
                  {lookupResult.trackingUrl && (
                    <a
                      href={lookupResult.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amber-600 hover:underline flex items-center gap-1 font-bold text-[11px]"
                    >
                      <span>Track on Official Portal</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
                <p className="text-stone-600 dark:text-stone-300 text-[11px] leading-relaxed">
                  {lookupResult.statusDescription || lookupResult.lastUpdate}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filter and Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Status Tab Filters */}
        <div className="flex items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-850 rounded-2xl overflow-x-auto">
          {[
            { id: 'all', label: 'All Shipments' },
            { id: 'delivered', label: 'Delivered' },
            { id: 'out_for_delivery', label: 'Out for Delivery' },
            { id: 'in_transit', label: 'In Transit' },
            { id: 'in_production', label: 'In Production' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id as any)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer",
                statusFilter === tab.id
                  ? "bg-white dark:bg-stone-750 text-stone-900 dark:text-stone-100 shadow-2xs"
                  : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Real-time search filter */}
        <div className="relative w-full sm:w-72">
          <Filter size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter list by parcel or item..."
            className="w-full pl-9 pr-3.5 py-1.5 bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-750 rounded-xl text-xs text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="p-16 text-center bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 space-y-3">
          <RefreshCw size={28} className="animate-spin text-amber-500 mx-auto" />
          <p className="text-sm font-bold text-stone-700 dark:text-stone-300">Synchronizing Logistics Telemetry...</p>
          <p className="text-xs text-stone-400">Querying verified fulfillment centers & carrier tracking networks</p>
        </div>
      )}

      {error && !loading && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl flex items-center justify-between text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => fetchShippingData(true)} className="underline font-bold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Parcel Cards List */}
      {!loading && (
        <div className="space-y-5">
          {filteredShipments.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 text-stone-500 text-sm">
              No shipments found matching the selected filter criteria.
            </div>
          ) : (
            filteredShipments.map((shipment, index) => {
              const isExpanded = Boolean(expandedShipments[shipment.id]);
              const isDelivered = shipment.statusCategory === 'delivered';
              const isOut = shipment.statusCategory === 'out_for_delivery';
              const isInTransit = shipment.statusCategory === 'in_transit';

              return (
                <div
                  key={shipment.id}
                  className={cn(
                    "bg-white dark:bg-stone-900 rounded-[28px] border transition-all overflow-hidden shadow-2xs",
                    isDelivered 
                      ? "border-emerald-500/30 hover:border-emerald-500/50" 
                      : isOut 
                        ? "border-sky-500/40 hover:border-sky-500/70"
                        : "border-stone-200 dark:border-stone-800 hover:border-amber-500/40"
                  )}
                >
                  {/* Card Header & Logistical Summary */}
                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      
                      {/* Left: Parcel Identification & Node */}
                      <div className="flex items-start sm:items-center gap-3.5">
                        <div className={cn(
                          "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm",
                          isDelivered 
                            ? "bg-emerald-500 text-white" 
                            : isOut 
                              ? "bg-sky-500 text-white" 
                              : "bg-amber-500 text-stone-950"
                        )}>
                          {isDelivered ? <Home size={22} /> : isOut ? <Truck size={22} /> : <Package size={22} />}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-heading font-black text-base sm:text-lg text-stone-900 dark:text-stone-100">
                              {shipment.parcelLabel || `Parcel ${index + 1}`}
                            </span>
                            <span className="text-xs text-stone-400">•</span>
                            <span className="text-xs font-mono font-bold text-stone-500 dark:text-stone-400">
                              {shipment.orderReference}
                            </span>
                            
                            {/* Status Pill */}
                            <span className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-2xs",
                              isDelivered 
                                ? "bg-emerald-500 text-white" 
                                : isOut 
                                  ? "bg-sky-500 text-white" 
                                  : "bg-amber-500 text-stone-950"
                            )}>
                              {isDelivered ? <CheckCircle2 size={11} /> : <Truck size={11} />}
                              <span>{shipment.status}</span>
                            </span>
                          </div>

                          <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5 flex-wrap">
                            <span>{shipment.networkNode}</span>
                            <span>•</span>
                            <span className="font-semibold text-stone-700 dark:text-stone-300">{shipment.carrier}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Quick Actions & Copy */}
                      <div className="flex items-center gap-2 self-start lg:self-center">
                        <div className="flex items-center gap-1 px-3 py-1.5 bg-stone-100 dark:bg-stone-800 rounded-xl border border-stone-200/80 dark:border-stone-750">
                          <span className="font-mono text-xs font-bold text-stone-800 dark:text-stone-200 select-all">
                            {shipment.trackingNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(shipment.trackingNumber)}
                            className="p-1 text-stone-400 hover:text-amber-500 transition-colors cursor-pointer"
                            title="Copy tracking code"
                          >
                            {copiedCode === shipment.trackingNumber ? (
                              <Check size={14} className="text-emerald-500 font-bold" />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                        </div>

                        {shipment.trackingUrl && (
                          <a
                            href={shipment.trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 bg-stone-100 hover:bg-amber-500/10 text-stone-500 hover:text-amber-600 dark:bg-stone-800 dark:hover:bg-amber-500/20 dark:text-stone-400 dark:hover:text-amber-400 rounded-xl border border-stone-200/80 dark:border-stone-750 transition-colors"
                            title={`Open tracking on official ${shipment.carrier} portal`}
                          >
                            <ExternalLink size={15} />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleExpand(shipment.id)}
                          className="px-3 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-200 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <span>{isExpanded ? "Hide Milestones" : "View Milestones"}</span>
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar & Status Narrative */}
                    <div className="pt-2 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <div className="flex items-center gap-1.5 text-stone-800 dark:text-stone-200">
                          {isDelivered ? (
                            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 size={13} />
                              <span>Delivered to Doorstep/Mailbox • {shipment.actualDelivery || shipment.estimatedDelivery}</span>
                            </span>
                          ) : (
                            <span className="text-sky-600 dark:text-sky-400 flex items-center gap-1">
                              <Truck size={13} />
                              <span>Expected Delivery: {shipment.estimatedDelivery}</span>
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-stone-400 uppercase">
                          {shipment.progressPercentage}% Completed
                        </span>
                      </div>

                      {/* 4-Step Progress Track */}
                      <div className="grid grid-cols-4 gap-1.5 h-2 w-full bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden p-0.5">
                        <div className={cn("h-full rounded-full transition-all", isDelivered ? "bg-emerald-500" : isOut ? "bg-sky-500" : "bg-amber-500")} />
                        <div className={cn("h-full rounded-full transition-all", isDelivered ? "bg-emerald-500" : isOut ? "bg-sky-500" : "bg-amber-500")} />
                        <div className={cn("h-full rounded-full transition-all", isDelivered ? "bg-emerald-500" : isOut ? "bg-sky-500" : "bg-stone-300 dark:bg-stone-700")} />
                        <div className={cn("h-full rounded-full transition-all", isDelivered ? "bg-emerald-500" : "bg-stone-300 dark:bg-stone-700")} />
                      </div>
                    </div>

                    {/* High-Priority Logistical Note Box */}
                    <div className={cn(
                      "p-3 rounded-2xl border text-xs flex items-start gap-2.5 transition-colors shadow-2xs",
                      isDelivered 
                        ? "bg-emerald-50/75 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/60" 
                        : isOut 
                          ? "bg-sky-50/75 dark:bg-sky-950/40 border-sky-200/80 dark:border-sky-800/60" 
                          : "bg-stone-50 dark:bg-stone-850/80 border-stone-200/60 dark:border-stone-750"
                    )}>
                      <span className={cn(
                        "w-2 h-2 rounded-full mt-1 shrink-0",
                        isDelivered ? "bg-emerald-500" : isOut ? "bg-sky-500 animate-ping" : "bg-amber-500"
                      )} />
                      <div className="space-y-0.5">
                        <span className={cn(
                          "text-[10px] font-black uppercase tracking-wider block",
                          isDelivered 
                            ? "text-emerald-800 dark:text-emerald-300" 
                            : isOut 
                              ? "text-sky-800 dark:text-sky-300" 
                              : "text-stone-500 dark:text-stone-400"
                        )}>
                          Current Logistical Update ({shipment.lastUpdated})
                        </span>
                        <p className={cn(
                          "leading-relaxed font-medium text-xs",
                          isDelivered 
                            ? "text-emerald-950 dark:text-emerald-200" 
                            : isOut 
                              ? "text-sky-950 dark:text-sky-200" 
                              : "text-stone-700 dark:text-stone-200"
                        )}>
                          {shipment.relevantUpdate}
                        </p>
                      </div>
                    </div>

                    {/* Enclosed Items Listing */}
                    {shipment.items && shipment.items.length > 0 && (
                      <div className="pt-2 border-t border-stone-150 dark:border-stone-800/80">
                        <span className="text-[10px] font-black uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-2">
                          Articles Packed in this Parcel:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {shipment.items.map((item, itIdx) => (
                            <div 
                              key={itIdx}
                              className="p-2.5 bg-stone-50/70 dark:bg-stone-850/60 rounded-xl border border-stone-200/50 dark:border-stone-750/70 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Package size={14} className="text-stone-400 dark:text-stone-400 shrink-0" />
                                <div className="truncate">
                                  <span className="font-bold text-stone-800 dark:text-stone-200 truncate block">
                                    {item.name}
                                  </span>
                                  <span className="text-[10px] text-stone-500 dark:text-stone-400">
                                    {item.size ? `Size: ${item.size}` : ''} {item.color ? `• ${item.color}` : ''} • Qty: {item.quantity || 1}
                                  </span>
                                </div>
                              </div>
                              <span className={cn(
                                "px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0",
                                isDelivered 
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 dark:bg-emerald-950/40"
                                  : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 dark:bg-sky-950/40"
                              )}>
                                {isDelivered ? "Delivered" : "In Transit"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Expandable Carrier Checkpoints Timeline */}
                  <AnimatePresence>
                    {isExpanded && shipment.checkpoints && shipment.checkpoints.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="bg-stone-50/90 dark:bg-stone-850/80 px-5 sm:px-6 py-5 border-t border-stone-200/80 dark:border-stone-750 space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100 flex items-center gap-2">
                            <Clock size={14} className="text-amber-500" />
                            <span>Official Transit Milestones & Scans</span>
                          </span>
                          <span className="text-[10px] text-stone-400 font-mono">
                            Origin: {shipment.originLocation || 'Regional Distribution Forge'} → Destination: {shipment.destination || 'United States'}
                          </span>
                        </div>

                        <div className="space-y-3 relative before:absolute before:inset-0 before:left-3 before:w-0.5 before:bg-stone-200 dark:before:bg-stone-700 ml-1">
                          {shipment.checkpoints.map((cp, cpIdx) => (
                            <div key={cpIdx} className="relative flex items-start gap-4 text-xs pl-1">
                              <div className={cn(
                                "w-5 h-5 rounded-full flex items-center justify-center shrink-0 z-10 shadow-2xs mt-0.5",
                                cpIdx === 0 && isDelivered
                                  ? "bg-emerald-500 text-white"
                                  : cpIdx === 0
                                    ? "bg-sky-500 text-white"
                                    : "bg-stone-200 dark:bg-stone-700 text-stone-500 dark:text-stone-400"
                              )}>
                                {cpIdx === 0 && isDelivered ? <Check size={11} /> : <div className="w-1.5 h-1.5 rounded-full bg-current" />}
                              </div>

                              <div className="flex-1 space-y-0.5 bg-white dark:bg-stone-900 p-2.5 rounded-xl border border-stone-200/60 dark:border-stone-750">
                                <div className="flex items-center justify-between flex-wrap gap-1">
                                  <span className="font-bold text-stone-900 dark:text-stone-100">
                                    {cp.status}
                                  </span>
                                  <span className="text-[10px] font-mono text-stone-400">
                                    {cp.date} • {cp.time}
                                  </span>
                                </div>
                                <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                                  {cp.location}
                                </div>
                                <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                                  {cp.detail}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
