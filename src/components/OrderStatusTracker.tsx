import React, { useState, useEffect, useCallback, useRef } from 'react';
import { db } from '../lib/firebase';
import { doc, getDoc, collection, query, where, limit, getDocs } from 'firebase/firestore';
import { 
  Package, 
  Truck, 
  CheckCircle2, 
  Clock, 
  Loader2, 
  AlertCircle, 
  Search, 
  Copy, 
  Check, 
  RefreshCw
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export interface OrderItem {
  id: number | string;
  name: string;
  quantity: number;
  price: number;
  image?: string;
  color?: string;
  size?: string;
}

export interface OrderData {
  id: string;
  status: string;
  createdAt: any;
  total: number;
  items: OrderItem[];
  shipping?: {
    fulfillmentOrderId?: string | number;
    printfulOrderId?: string | number;
    trackingNumber?: string;
    carrier?: string;
    email?: string;
    fullName?: string;
    addressLine1?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
}

export interface OrderStatusTrackerProps {
  userOrders?: OrderData[];
  initialOrderId?: string | null;
  onSelectOrder?: (orderId: string) => void;
}

const STAGES = [
  { 
    key: 'Pending', 
    label: 'Order Received', 
    desc: 'Payment verified & sent to custom crafting queue.', 
    icon: Clock, 
    color: 'text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' 
  },
  { 
    key: 'In Production', 
    label: 'In Production', 
    desc: 'Custom crafted, printed, and inspected in fulfillment workshop.', 
    icon: Package, 
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800' 
  },
  { 
    key: 'Shipped', 
    label: 'Dispatched & Shipped', 
    desc: 'Carrier label scanned & parcel in transit to destination.', 
    icon: Truck, 
    color: 'text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800' 
  },
  { 
    key: 'Delivered', 
    label: 'Delivered', 
    desc: 'Package safely delivered to your doorstep.', 
    icon: CheckCircle2, 
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' 
  }
];

export default function OrderStatusTracker({
  userOrders = [],
  initialOrderId,
  onSelectOrder
}: OrderStatusTrackerProps) {
  const [inputOrderId, setInputOrderId] = useState(initialOrderId || '');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(initialOrderId || (userOrders.length > 0 ? userOrders[0].id : null));
  const [activeOrder, setActiveOrder] = useState<OrderData | null>(null);
  
  const [fetchingOrder, setFetchingOrder] = useState(false);
  const [fetchingStatus, setFetchingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [trackingData, setTrackingData] = useState<any | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Auto-select first order when userOrders arrives asynchronously
  useEffect(() => {
    if (!selectedOrderId && userOrders.length > 0) {
      setSelectedOrderId(userOrders[0].id);
      setInputOrderId(userOrders[0].id);
    }
  }, [userOrders, selectedOrderId]);

  // Sync selected order from userOrders prop or Firestore lookup
  useEffect(() => {
    if (!selectedOrderId) {
      setActiveOrder(null);
      setTrackingData(null);
      return;
    }

    let isSubscribed = true;

    async function loadOrderDetails() {
      setError(null);
      const cleanSearch = selectedOrderId!.trim().replace(/^[#PF\-_]+/, '').toLowerCase();
      
      // Check if order exists in local userOrders
      const local = userOrders.find(o => 
        o.id.toLowerCase() === selectedOrderId!.toLowerCase() || 
        o.id.toLowerCase().endsWith(cleanSearch) ||
        (o.shipping?.fulfillmentOrderId && String(o.shipping.fulfillmentOrderId).toLowerCase() === cleanSearch) ||
        (o.shipping?.printfulOrderId && String(o.shipping.printfulOrderId).toLowerCase() === cleanSearch)
      );

      if (local) {
        if (isSubscribed) setActiveOrder(local);
        return;
      }

      // Look up in Firestore
      setFetchingOrder(true);
      try {
        const docRef = doc(db, 'orders', selectedOrderId!);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          if (isSubscribed) setActiveOrder({ id: docSnap.id, ...docSnap.data() } as OrderData);
        } else {
          // 1. Try resolving from local orders cache first (0 network reads)
          let found: any = null;
          try {
            const localOrdersRaw = localStorage.getItem('fantasy_forge_orders_global');
            const localOrders = localOrdersRaw ? JSON.parse(localOrdersRaw) : [];
            const foundLocal = localOrders.find((d: any) =>
              d.id?.toLowerCase() === selectedOrderId!.toLowerCase() ||
              d.id?.toLowerCase().endsWith(cleanSearch) ||
              (d.shipping?.fulfillmentOrderId && String(d.shipping.fulfillmentOrderId).toLowerCase() === cleanSearch) ||
              (d.shipping?.printfulOrderId && String(d.shipping.printfulOrderId).toLowerCase() === cleanSearch)
            );
            if (foundLocal) {
              found = foundLocal;
            }
          } catch (_) {}

          // 2. If not in local cache, query strictly with scoped where filters and limit(5)
          if (!found && cleanSearch) {
            try {
              const qFulfill = query(
                collection(db, 'orders'),
                where('shipping.fulfillmentOrderId', '==', cleanSearch),
                limit(5)
              );
              const snapFulfill = await getDocs(qFulfill);
              if (!snapFulfill.empty) {
                const d = snapFulfill.docs[0];
                found = { id: d.id, ...d.data() };
              }
            } catch (_) {}

            if (!found) {
              try {
                const qPrintful = query(
                  collection(db, 'orders'),
                  where('shipping.printfulOrderId', '==', cleanSearch),
                  limit(5)
                );
                const snapPrintful = await getDocs(qPrintful);
                if (!snapPrintful.empty) {
                  const d = snapPrintful.docs[0];
                  found = { id: d.id, ...d.data() };
                }
              } catch (_) {}
            }
          }

          if (found && isSubscribed) {
            setActiveOrder({ id: found.id, ...found } as OrderData);
          } else if (isSubscribed) {
            setError(`Could not find an order matching "${selectedOrderId}". Please verify your order code.`);
            setActiveOrder(null);
          }
        }
      } catch (err: any) {
        if (isSubscribed) {
          setError("Failed to fetch order details. Please check your connection and try again.");
          setActiveOrder(null);
        }
      } finally {
        if (isSubscribed) setFetchingOrder(false);
      }
    }

    loadOrderDetails();

    return () => {
      isSubscribed = false;
    };
  }, [selectedOrderId, userOrders]);

  // Fetch Live Status when activeOrder is loaded
  const fetchLiveStatus = useCallback(async (order: OrderData) => {
    const rawId = order.shipping?.fulfillmentOrderId || order.shipping?.printfulOrderId || order.id;
    const cleanId = encodeURIComponent(String(rawId).replace(/[^a-zA-Z0-9_\-\.]/g, ''));
    setFetchingStatus(true);
    try {
      // First try /api/fulfillment/order/:id/status
      let res = await fetch(`/api/fulfillment/order/${cleanId}/status?currentStatus=${order.status || 'paid'}`);
      if (!res.ok) {
        // Fallback to /api/order/:id/status
        res = await fetch(`/api/order/${cleanId}/status?currentStatus=${order.status || 'paid'}`);
      }
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setTrackingData(data);
        }
      }
    } catch (err) {
      console.warn("Shipment status fetch warning:", err);
    } finally {
      setFetchingStatus(false);
    }
  }, []);

  const lastFetchedOrderKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeOrder) {
      lastFetchedOrderKeyRef.current = null;
      setTrackingData(null);
      return;
    }
    const orderKey = `${activeOrder.id}_${activeOrder.status}`;
    if (lastFetchedOrderKeyRef.current === orderKey) {
      return;
    }
    lastFetchedOrderKeyRef.current = orderKey;
    fetchLiveStatus(activeOrder);
  }, [activeOrder?.id, activeOrder?.status, fetchLiveStatus]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputOrderId.trim();
    if (!clean) return;
    setSelectedOrderId(clean);
    if (onSelectOrder) onSelectOrder(clean);
  };

  const currentStatusLabel = trackingData?.statusLabel || (() => {
    const s = (activeOrder?.status || '').toLowerCase();
    if (s === 'delivered') return 'Delivered';
    if (s === 'shipped' || s === 'transit') return 'Shipped';
    if (['processing', 'printing', 'quality_checked', 'in production'].includes(s)) return 'In Production';
    if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
    return 'Pending';
  })();

  const activeStageIndex = (() => {
    if (currentStatusLabel === 'Delivered') return 3;
    if (currentStatusLabel === 'Shipped') return 2;
    if (currentStatusLabel === 'In Production') return 1;
    return 0;
  })();

  const activeTrackingCode = trackingData?.trackingCode || (activeOrder ? `TRK-US-${activeOrder.id.slice(-6).toUpperCase()}` : null);

  const handleCopyTracking = () => {
    if (!activeTrackingCode) return;
    navigator.clipboard.writeText(activeTrackingCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="bg-white dark:bg-stone-900 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm p-6 sm:p-8 text-left transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-gray-100 dark:border-stone-800 pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 rounded-full text-[10px] font-black uppercase tracking-widest mb-2 border border-amber-200/50 dark:border-amber-700/50">
            <Truck size={12} />
            Live Order Fulfillment Tracker
          </span>
          <h3 className="text-xl sm:text-2xl font-heading font-black text-gray-900 dark:text-stone-100">
            Live Shipment Tracker
          </h3>
          <p className="text-xs text-gray-500 dark:text-stone-400 mt-1">
            Track custom artisan production and real-time courier dispatch directly to your doorstep.
          </p>
        </div>

        {/* Search Input for Any Order ID */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <input
              type="text"
              value={inputOrderId}
              onChange={(e) => setInputOrderId(e.target.value)}
              placeholder="Enter Order ID..."
              className="pl-9 pr-4 py-2.5 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl text-xs font-bold font-mono text-gray-800 dark:text-stone-200 placeholder-gray-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 w-[180px] sm:w-[220px]"
            />
            <Search className="absolute left-3 top-3 text-gray-400 dark:text-stone-400" size={14} />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs rounded-xl cursor-pointer transition-all shadow-md shadow-amber-500/15 active:scale-95"
          >
            Track
          </button>
        </form>
      </div>

      {/* Quick Select Buttons for User's Orders */}
      {userOrders.length > 0 && (
        <div className="mb-6">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 mb-2.5">
            Your Recent Orders ({userOrders.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {userOrders.map((ord) => {
              const isSelected = selectedOrderId === ord.id;
              const shortId = ord.id.slice(-8).toUpperCase();
              return (
                <button
                  key={ord.id}
                  onClick={() => {
                    setSelectedOrderId(ord.id);
                    setInputOrderId(ord.id);
                    if (onSelectOrder) onSelectOrder(ord.id);
                  }}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer flex items-center gap-2 border shadow-2xs",
                    isSelected 
                      ? "bg-amber-500 text-stone-950 border-amber-400 shadow-sm font-black"
                      : "bg-gray-50 dark:bg-stone-800 text-gray-700 dark:text-stone-300 border-gray-200 dark:border-stone-700 hover:bg-gray-100 dark:hover:bg-stone-750"
                  )}
                >
                  <Package size={13} />
                  <span>#{shortId}</span>
                  <span className={cn(
                    "text-[9px] px-1.5 py-0.5 rounded-full uppercase tracking-widest font-sans font-black",
                    isSelected ? "bg-stone-950/20 text-stone-950" : "bg-gray-200 dark:bg-stone-700 text-gray-600 dark:text-stone-300"
                  )}>
                    ${ord.total?.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Loading States */}
      {(fetchingOrder || fetchingStatus) && (
        <div className="py-12 text-center bg-gray-50/50 dark:bg-stone-800/30 rounded-2xl border border-dashed border-gray-200 dark:border-stone-700 mb-6">
          <Loader2 className="animate-spin text-amber-500 mx-auto mb-3" size={28} />
          <p className="text-xs font-bold text-gray-600 dark:text-stone-300">Synchronizing live fulfillment status...</p>
        </div>
      )}

      {/* Error Message */}
      {error && !fetchingOrder && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-100 dark:border-red-900/60 rounded-2xl text-xs text-red-700 dark:text-red-300 flex items-center gap-2 font-medium mb-6">
          <AlertCircle size={16} className="shrink-0 text-red-500 dark:text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Order Details and Fulfillment Stage Visualizer */}
      {activeOrder && !fetchingOrder && (
        <div className="space-y-6">
          {/* Status Header Badge Bar */}
          <div className="bg-gray-50/80 dark:bg-stone-800/60 p-4 rounded-2xl border border-gray-100 dark:border-stone-700/80 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white dark:bg-stone-800 rounded-xl border border-gray-200 dark:border-stone-700 flex items-center justify-center text-amber-500 shadow-2xs">
                <Package size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-400 dark:text-stone-400 font-bold uppercase tracking-wider">
                  Order #{activeOrder.id.slice(-8).toUpperCase()}
                </p>
                <p className="text-sm font-black text-gray-900 dark:text-stone-100">
                  {activeOrder.items?.length || 1} Item(s) • Total ${activeOrder.total?.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {activeTrackingCode && (
                <div className="flex items-center gap-1.5 bg-white dark:bg-stone-800 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-stone-700 text-xs font-mono font-bold text-gray-800 dark:text-stone-200 shadow-2xs">
                  <Truck size={14} className="text-amber-500" />
                  <span>{activeTrackingCode}</span>
                  <button 
                    onClick={handleCopyTracking}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-stone-700 rounded text-gray-400 hover:text-gray-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
                    title="Copy Tracking Number"
                  >
                    {copiedCode ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => fetchLiveStatus(activeOrder)}
                disabled={fetchingStatus}
                title="Refresh Status"
                className="p-2 bg-white dark:bg-stone-800 hover:bg-gray-100 dark:hover:bg-stone-700 border border-gray-200 dark:border-stone-700 text-gray-500 dark:text-stone-300 rounded-xl transition-colors cursor-pointer"
              >
                <RefreshCw size={13} className={cn(fetchingStatus && "animate-spin text-amber-500")} />
              </button>

              <span className={cn(
                "px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs",
                currentStatusLabel === 'Cancelled'
                  ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                  : currentStatusLabel === 'Delivered' 
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" 
                    : currentStatusLabel === 'Shipped' 
                      ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800" 
                      : currentStatusLabel === 'In Production' 
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800" 
                        : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
              )}>
                {currentStatusLabel}
              </span>
            </div>
          </div>

          {/* Stepper Pipeline Timeline */}
          <div className="relative pt-2 pb-4">
            <div className="absolute top-[26px] left-[20px] right-[20px] h-1.5 bg-gray-100 dark:bg-stone-800 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-500"
                initial={{ width: 0 }}
                animate={{ width: `${(activeStageIndex / (STAGES.length - 1)) * 100}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>

            <div className="relative flex justify-between">
              {STAGES.map((stage, idx) => {
                const Icon = stage.icon;
                const isCompleted = activeStageIndex >= idx;
                const isActive = activeStageIndex === idx;

                return (
                  <div key={stage.key} className="flex flex-col items-center flex-1 text-center z-10 px-1">
                    <motion.div 
                      initial={{ scale: 0.9 }}
                      animate={{ scale: isActive ? 1.15 : 1 }}
                      className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center border-2 transition-all shadow-sm",
                        isActive 
                          ? "bg-white dark:bg-stone-850 border-amber-500 text-amber-600 dark:text-amber-300 ring-4 ring-amber-500/20" 
                          : isCompleted
                            ? "bg-amber-500 border-amber-500 text-stone-950 font-black"
                            : "bg-white dark:bg-stone-850 border-gray-200 dark:border-stone-700 text-gray-300 dark:text-stone-600"
                      )}
                    >
                      <Icon size={20} />
                    </motion.div>

                    <span className={cn(
                      "text-xs font-black mt-2.5 transition-colors",
                      isActive ? "text-amber-600 dark:text-amber-400" : isCompleted ? "text-gray-900 dark:text-stone-200" : "text-gray-400 dark:text-stone-500"
                    )}>
                      {stage.label}
                    </span>
                    
                    <p className="text-[10px] text-gray-400 dark:text-stone-400 font-medium max-w-[120px] hidden sm:block mt-0.5 leading-snug">
                      {stage.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Stage Description Card */}
          <div className="p-4 bg-gradient-to-r from-amber-500/10 dark:from-amber-500/15 via-transparent to-transparent rounded-2xl border border-amber-200/60 dark:border-amber-800/60 flex items-start gap-3">
            <div className={cn("p-2 rounded-xl border shrink-0", STAGES[activeStageIndex].color)}>
              {React.createElement(STAGES[activeStageIndex].icon, { size: 18 })}
            </div>
            <div>
              <h4 className="font-bold text-gray-900 dark:text-stone-100 text-sm">{STAGES[activeStageIndex].label}</h4>
              <p className="text-xs text-gray-600 dark:text-stone-300 font-medium mt-0.5">{STAGES[activeStageIndex].desc}</p>
            </div>
          </div>

          {/* Ordered Item Thumbnails List */}
          {activeOrder.items && activeOrder.items.length > 0 && (
            <div className="border-t border-gray-100 dark:border-stone-800 pt-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 mb-3">
                Items Being Fulfilled ({activeOrder.items.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeOrder.items.map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-gray-50/60 dark:bg-stone-800/50 rounded-xl border border-gray-100 dark:border-stone-700/60">
                    <img
                      src={item.image || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=200"}
                      alt={item.name}
                      className="w-12 h-12 object-cover rounded-lg border border-gray-200 dark:border-stone-700"
                    />
                    <div className="text-xs min-w-0 flex-1">
                      <p className="font-bold text-gray-900 dark:text-stone-100 truncate">{item.name}</p>
                      <p className="text-gray-500 dark:text-stone-400 font-medium">
                        Qty: {item.quantity} {item.size ? `• Size: ${item.size}` : ''} {item.color ? `• Color: ${item.color}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-black text-gray-800 dark:text-stone-200">
                      ${(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!activeOrder && !fetchingOrder && !error && (
        <div className="py-8 text-center bg-gray-50/50 dark:bg-stone-800/30 rounded-2xl border border-dashed border-gray-200 dark:border-stone-700">
          <Search size={24} className="text-gray-300 dark:text-stone-600 mx-auto mb-2" />
          <p className="text-xs font-bold text-gray-500 dark:text-stone-400">Enter an Order ID above to track live parcel status</p>
        </div>
      )}
    </div>
  );
}
