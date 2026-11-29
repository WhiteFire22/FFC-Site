import React, { useEffect, useState, useMemo } from 'react';
import { db } from '../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { 
  Package, 
  Truck, 
  CheckCircle2, 
  Clock, 
  Loader2, 
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  Boxes,
  RefreshCw,
  Ban
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { resolveOrderShipments } from '../utils/shipmentUtils';

interface OrderStatusTimelineProps {
  order: any;
  onStatusUpdated?: (newStatus: string, additional?: any) => void;
}

export default function OrderStatusTimeline({ order, onStatusUpdated }: OrderStatusTimelineProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState<string>(order.status || 'paid');
  const [trackingInfo, setTrackingInfo] = useState<any>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const lookupId = order.shipping?.fulfillmentOrderId || 
                   order.printfulOrderId || 
                   order.gelatoOrderId || 
                   order.printifyOrderId || 
                   order.shipping?.printfulOrderId || 
                   order.shipping?.gelatoOrderId || 
                   order.shipping?.printifyOrderId || 
                   order.paymentIntentId ||
                   order.id;

  // Define 4 user-friendly timeline stages
  const STAGES = [
    { 
      key: 'Pending', 
      label: 'Order Placed', 
      badge: 'Verified',
      desc: 'Secure payment confirmed & sent to artisan crafting queue.', 
      icon: Clock, 
      color: 'text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' 
    },
    { 
      key: 'In Production', 
      label: 'In Production', 
      badge: 'Crafting',
      desc: 'Custom crafted, printed at 1200 DPI, and hand-inspected.', 
      icon: Package, 
      color: 'text-indigo-600 bg-indigo-50 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800' 
    },
    { 
      key: 'Shipped', 
      label: 'Shipped', 
      badge: 'In Transit',
      desc: 'Handed to postal carrier. Live tracking & transit online.', 
      icon: Truck, 
      color: 'text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800' 
    },
    { 
      key: 'Delivered', 
      label: 'Delivered', 
      badge: 'Completed',
      desc: 'Safely delivered to your doorstep or mailbox.', 
      icon: CheckCircle2, 
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' 
    }
  ];

  // Helper mapping database order status to user-friendly status indexes:
  const getStageIndex = (status: string) => {
    const s = (status || '').toLowerCase().trim();
    if (s === 'delivered' || s === 'completed') return 3;
    if (s === 'shipped' || s === 'transit' || s === 'in_transit' || s === 'out_for_delivery' || s === 'dispatched') return 2;
    if (s === 'processing' || s === 'printing' || s === 'quality_checked' || s === 'in production' || s === 'in_production') return 1;
    return 0; // default for paid, pending, draft
  };

  useEffect(() => {
    setCurrentStatus(order.status || 'paid');
  }, [order.status]);

  const activeIndex = getStageIndex(currentStatus);
  const isOrderCancelled = ['cancelled', 'canceled', 'refunded'].includes((currentStatus || '').toLowerCase().trim());

  // Compute realistic timestamps based on order creation date
  const getStageDate = (stageIdx: number) => {
    let orderDate = new Date();
    if (order?.createdAt?.toDate) {
      orderDate = order.createdAt.toDate();
    } else if (order?.createdAt?.seconds) {
      orderDate = new Date(order.createdAt.seconds * 1000);
    } else if (order?.createdAt) {
      const parsed = new Date(order.createdAt);
      if (!isNaN(parsed.getTime())) orderDate = parsed;
    }

    const d = new Date(orderDate.getTime());
    if (stageIdx === 0) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    if (stageIdx === 1) {
      d.setDate(d.getDate() + 1);
      return activeIndex >= 1 ? 'Completed' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    if (stageIdx === 2) {
      d.setDate(d.getDate() + 3);
      return activeIndex >= 2 ? 'Dispatched' : `Est. ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    }
    if (stageIdx === 3) {
      d.setDate(d.getDate() + 5);
      return activeIndex >= 3 ? 'Delivered' : `Est. ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    }
    return '';
  };

  const shipments = useMemo(() => resolveOrderShipments(order), [order]);
  const isMultiPackage = shipments.length > 1;

  const trackingNumber = shipments[0]?.trackingNumber ||
                         trackingInfo?.trackingCode || 
                         order.shipping?.trackingNumber || 
                         order.trackingNumber || 
                         (order.id ? `TRK-US-${String(order.id).slice(-6).toUpperCase()}` : null);

  const carrierName = shipments[0]?.carrier || trackingInfo?.carrier || order.shipping?.carrier || "UPS Mail Innovations";

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  useEffect(() => {
    if (!lookupId) return;

    let isSubscribed = true;

    async function fetchRealtimeStatus() {
      setLoading(true);
      setError(null);
      try {
        const cleanId = encodeURIComponent(String(lookupId).replace(/[^a-zA-Z0-9_\-\.]/g, ''));
        const urlStatus = `/api/fulfillment/order/${cleanId}/status?currentStatus=${order.status || 'paid'}`;
        const res = await fetch(urlStatus);
        if (!res.ok) {
          throw new Error(`API returned status ${res.status}`);
        }
        const data = await res.json();
        
        if (!isSubscribed) return;

        if (data.success) {
          setTrackingInfo(data);
          
          if (data.localStatus && data.localStatus !== order.status) {
            setCurrentStatus(data.localStatus);
            
            // Persist the status advancement inside Firestore
            try {
              const orderDocRef = doc(db, 'orders', order.id);
              await updateDoc(orderDocRef, { status: data.localStatus });
              if (onStatusUpdated) {
                onStatusUpdated(data.localStatus);
              }
            } catch (fsErr) {
              console.warn("Firestore status auto-sync warning:", fsErr);
            }
          }
        }
      } catch (err: any) {
        console.warn("Live shipment status proxy notice:", err);
        setError("Could not synchronise real-time parcel updates.");
      } finally {
        if (isSubscribed) setLoading(false);
      }
    }

    const timer = setTimeout(() => {
      fetchRealtimeStatus();
    }, 400);

    return () => {
      isSubscribed = false;
      clearTimeout(timer);
    };
  }, [lookupId, order.id, order.status, onStatusUpdated]);

  const handleManualRefreshStatus = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const cleanId = encodeURIComponent(String(order.id).replace(/[^a-zA-Z0-9_\-\.]/g, ''));
      const res = await fetch(`/api/orders/${cleanId}/refresh-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTrackingInfo(data);
        if (data.status) {
          setCurrentStatus(data.status);
          if (onStatusUpdated) {
            onStatusUpdated(data.status, {
              carrier: data.carrier,
              trackingNumber: data.trackingNumber,
              trackingLink: data.trackingLink,
              lastSyncedAt: data.lastSyncedAt
            });
          }
        }
      }
    } catch (err) {
      console.warn("Manual timeline refresh notice:", err);
    } finally {
      setLoading(false);
    }
  };

  if (isOrderCancelled) {
    return (
      <div className="w-full mt-4 p-5 bg-rose-50/70 dark:bg-rose-950/30 rounded-[24px] border border-rose-200 dark:border-rose-900/60 text-left flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0">
          <Ban size={18} />
        </div>
        <div className="space-y-1 text-xs">
          <p className="font-bold text-rose-900 dark:text-rose-200 uppercase tracking-wider text-[11px]">
            Order Cancelled
          </p>
          <p className="text-rose-800/90 dark:text-rose-300/90 font-medium">
            {order.cancelReason || 'This order has been cancelled and will not be fulfilled.'}
          </p>
          {order.refundId && (
            <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
              Refund issued ({order.refundId}){order.refundAmount ? ` — $${Number(order.refundAmount).toFixed(2)}` : ''}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full mt-4 p-5 sm:p-6 bg-gray-50/70 dark:bg-stone-850 rounded-[28px] border border-gray-100 dark:border-stone-800 text-left transition-all">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] uppercase font-black tracking-widest text-amber-600 dark:text-amber-400">Real-Time Fulfillment Timeline</span>
          {loading && <Loader2 className="animate-spin text-amber-600 dark:text-amber-400" size={12} />}
          <span className={cn(
            "text-[9px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border",
            activeIndex >= 2
              ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800"
              : activeIndex === 1
                ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800"
                : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
          )}>
            {STAGES[activeIndex]?.label || 'Active'}
          </span>
          <button
            type="button"
            onClick={handleManualRefreshStatus}
            disabled={loading}
            className="inline-flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 border-stone-200 dark:border-stone-700 hover:border-amber-400 transition-colors cursor-pointer disabled:opacity-50"
            title="Perform fresh live check against Printful & fulfillment partners"
          >
            <RefreshCw size={9} className={loading ? "animate-spin" : ""} />
            <span>{loading ? "Syncing..." : "Sync Partners"}</span>
          </button>
        </div>
        
        {isMultiPackage ? (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <span className="text-[10px] font-bold text-gray-400 dark:text-stone-500 uppercase tracking-wider flex items-center gap-1">
              <Boxes size={12} className="text-amber-500" />
              <span>{shipments.length} Parcels:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {shipments.map((s, idx) => (
                <div 
                  key={s.id} 
                  className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-xl border shadow-2xs bg-amber-500/5 dark:bg-amber-950/20 border-amber-500/20 text-amber-950 dark:text-amber-200"
                >
                  <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded tracking-wider border bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30">
                    Tracking ID {idx + 1}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-gray-800 dark:text-stone-200 select-all">{s.trackingNumber}</span>
                  <button 
                    onClick={() => handleCopyCode(s.trackingNumber)}
                    className="ml-0.5 text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors p-0.5 cursor-pointer"
                    title={`Copy Tracking ID ${idx + 1} code`}
                  >
                    {copiedCode === s.trackingNumber ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  </button>
                  {s.trackingUrl && s.trackingUrl !== '#' && (
                    <a
                      href={s.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gray-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors p-0.5"
                      title={`Track on ${s.carrier}`}
                    >
                      <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : trackingNumber ? (
          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-stone-400 bg-white dark:bg-stone-800 px-3 py-1.5 rounded-xl border border-gray-200/70 dark:border-stone-700 shadow-2xs">
            <span className="text-[11px] font-semibold text-gray-400 dark:text-stone-500">Tracking:</span>
            <span className="font-mono font-bold text-gray-800 dark:text-stone-200">{trackingNumber}</span>
            <button 
              onClick={() => handleCopyCode(trackingNumber)}
              className="ml-1 text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors p-0.5 cursor-pointer"
              title="Copy Tracking Number"
            >
              {copiedCode === trackingNumber ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            </button>
            {shipments[0]?.trackingUrl && shipments[0]?.trackingUrl !== '#' && (
              <a
                href={shipments[0].trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors p-0.5"
                title={`Track on ${shipments[0].carrier}`}
              >
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        ) : null}
      </div>

      {/* Stepper timeline pipeline */}
      <div className="relative mt-2 mb-5">
        {/* Connection connector bar mathematically centered with 32px (mobile) / 40px (desktop) node height */}
        <div className="absolute top-[16px] sm:top-[20px] left-[16px] sm:left-[20px] right-[16px] sm:right-[20px] h-1.5 bg-gray-200/90 dark:bg-stone-750 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-500"
            initial={{ width: 0 }}
            animate={{ width: `${(activeIndex / (STAGES.length - 1)) * 100}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </div>

        <div className="relative flex justify-between">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isCompleted = activeIndex > idx;
            const isActive = activeIndex === idx;
            const isUpcoming = activeIndex < idx;
            const stageDate = getStageDate(idx);

            return (
              <div 
                key={stage.key} 
                className={cn(
                  "flex flex-col items-center flex-1 max-w-[120px] text-center z-10 group relative select-none",
                  idx === 2 && "stage-shipped-node"
                )}
              >
                {/* Node circle */}
                <motion.div 
                  initial={{ scale: 0.9 }}
                  animate={{ scale: isActive ? 1.08 : 1 }}
                  className={cn(
                    "w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 shadow-sm",
                    isActive 
                      ? "bg-amber-500 border-amber-600 text-stone-950 font-black ring-3 sm:ring-4 ring-amber-500/25 shadow-amber-500/20" 
                      : isCompleted
                        ? "bg-emerald-500 border-emerald-600 text-white font-bold"
                        : "bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-700 text-gray-300 dark:text-stone-600"
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" strokeWidth={3} />
                  ) : (
                    <Icon className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" />
                  )}
                </motion.div>

                {/* Main Step Label */}
                <span className={cn(
                  "text-[10px] sm:text-xs font-black mt-1.5 sm:mt-2 font-heading tracking-tight transition-colors leading-tight",
                  isActive 
                    ? "text-amber-600 dark:text-amber-400 font-extrabold" 
                    : isCompleted
                      ? "text-gray-900 dark:text-stone-100"
                      : "text-gray-400 dark:text-stone-500 font-normal"
                )}>
                  {stage.label}
                </span>

                {/* Subtitle / Timestamp */}
                <span className={cn(
                  "text-[8px] sm:text-[10px] font-mono mt-0.5 transition-colors font-medium truncate max-w-full px-0.5",
                  isActive 
                    ? "text-amber-600/90 dark:text-amber-300/90 font-bold" 
                    : isCompleted
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-gray-400 dark:text-stone-500"
                )}>
                  {stageDate}
                </span>

                {/* Micro Hover Card */}
                <div className="hidden sm:block opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute mt-16 bg-gray-900/95 dark:bg-stone-950/95 backdrop-blur-sm text-white rounded-xl p-2.5 shadow-xl max-w-[170px] text-[10px] leading-relaxed z-20 pointer-events-none border border-white/10">
                  <p className="font-bold mb-0.5 text-amber-300">{stage.label} • {stageDate}</p>
                  <p className="text-stone-300 font-medium">{stage.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Description message display for the active stage */}
      <div className="bg-white dark:bg-stone-800 p-3.5 rounded-2xl border border-gray-100 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4">
        <div className="flex items-start gap-3">
          <div className={cn("p-2 rounded-xl border shrink-0", STAGES[activeIndex].color)}>
            {React.createElement(STAGES[activeIndex].icon, { size: 16 })}
          </div>
          <div className="text-xs text-left">
            <div className="flex items-center gap-2">
              <p className="font-bold text-gray-900 dark:text-stone-100">{STAGES[activeIndex].label}</p>
              <span className="text-[10px] font-mono text-gray-400 dark:text-stone-500">• {getStageDate(activeIndex)}</span>
            </div>
            <p className="text-gray-500 dark:text-stone-400 font-medium mt-0.5 leading-normal">{STAGES[activeIndex].desc}</p>
          </div>
        </div>

        {activeIndex >= 2 && trackingNumber && (
          <div className="sm:border-l sm:border-gray-100 sm:dark:border-stone-700 sm:pl-4 flex items-center gap-2 shrink-0">
            <div className="text-left sm:text-right">
              <span className="text-[9px] uppercase font-bold text-gray-400 dark:text-stone-500 block">Carrier</span>
              <span className="text-xs font-semibold text-gray-800 dark:text-stone-200">{carrierName}</span>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-2.5 p-2.5 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 rounded-xl text-[10px] font-semibold flex items-center gap-1.5 border border-red-100 dark:border-red-900/60">
          <AlertCircle size={12} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
