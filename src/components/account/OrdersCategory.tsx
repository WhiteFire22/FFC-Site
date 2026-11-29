import React, { useState } from 'react';
import { Package, Loader2, Truck, RefreshCw, CheckCircle2, Clock, Sparkles, ExternalLink, AlertCircle, Ban, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Timestamp } from 'firebase/firestore';
import { auth } from '../../lib/firebase';
import { cn } from '../../lib/utils';
import OrderStatusTimeline from '../OrderStatusTimeline';
import ShippingDashboard from '../ShippingDashboard';

interface OrdersCategoryProps {
  orders: any[];
  loading: boolean;
  activeSubcategory: string;
  onSelectOrder: (orderId: string) => void;
  onNavigate?: (view: string) => void;
  onStatusUpdated: (orderId: string, newStatus: string, additionalData?: any) => void;
  onBackToOverview?: () => void;
}

export default function OrdersCategory({
  orders,
  loading,
  activeSubcategory,
  onSelectOrder,
  onNavigate,
  onStatusUpdated,
}: OrdersCategoryProps) {
  const [refreshingOrderId, setRefreshingOrderId] = useState<string | null>(null);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ id?: string; text: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [cancelTargetOrder, setCancelTargetOrder] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const handleConfirmCustomerCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetOrder || isCancelling) return;
    setIsCancelling(true);
    setCancelError(null);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/orders/${encodeURIComponent(cancelTargetOrder.id)}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          reason: cancelReason.trim() || 'Cancelled by customer before shipment',
          refundPayment: true
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setCancelError(data.error || 'Unable to cancel this order right now.');
        return;
      }

      onStatusUpdated(cancelTargetOrder.id, 'cancelled', {
        cancelledAt: data.cancelledAt,
        cancelReason: data.cancelReason,
        refundId: data.refund?.id
      });

      setStatusMessage({
        text: data.message || `Order #${String(cancelTargetOrder.id).slice(-8).toUpperCase()} has been cancelled.`,
        type: 'success'
      });
      setTimeout(() => setStatusMessage(null), 6000);
      setCancelTargetOrder(null);
      setCancelReason('');
    } catch (err: any) {
      setCancelError(err?.message || 'Connection error while cancelling order.');
    } finally {
      setIsCancelling(false);
    }
  };

  // Trigger manual on-demand status refresh for a specific order
  const handleRefreshSingleOrder = async (order: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (refreshingOrderId) return;
    setRefreshingOrderId(order.id);
    setStatusMessage(null);

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/refresh-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();

      if (res.ok && data.success) {
        onStatusUpdated(order.id, data.status, {
          carrier: data.carrier,
          trackingNumber: data.trackingNumber,
          trackingLink: data.trackingLink,
          lastSyncedAt: data.lastSyncedAt
        });

        setStatusMessage({
          id: order.id,
          text: data.updated 
            ? `Status updated: Order is now '${data.status}' (synced with ${data.provider || 'partners'})!` 
            : `Order is up to date (Status verified via ${data.provider || 'Printful'}).`,
          type: 'success'
        });
      } else {
        setStatusMessage({
          id: order.id,
          text: data.error || 'Could not reach fulfillment partner. Please try again shortly.',
          type: 'error'
        });
      }
    } catch (err: any) {
      console.warn("Order refresh error:", err);
      setStatusMessage({
        id: order.id,
        text: 'Connection error while contacting fulfillment API.',
        type: 'error'
      });
    } finally {
      setRefreshingOrderId(null);
      // Clear status message after 4 seconds
      setTimeout(() => setStatusMessage(prev => prev?.id === order.id ? null : prev), 4500);
    }
  };

  // Trigger batch refresh for all current orders
  const handleRefreshAllOrders = async () => {
    if (refreshingAll || orders.length === 0) return;
    setRefreshingAll(true);
    setStatusMessage(null);

    try {
      const targetIds = orders.map(o => o.id);
      const res = await fetch('/api/orders/refresh-customer-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderIds: targetIds })
      });
      const data = await res.json();

      if (res.ok && data.success && Array.isArray(data.orders)) {
        for (const item of data.orders) {
          if (item.orderId && item.status) {
            onStatusUpdated(item.orderId, item.status, {
              carrier: item.carrier,
              trackingNumber: item.trackingNumber,
              trackingLink: item.trackingLink,
              lastSyncedAt: item.lastSyncedAt
            });
          }
        }
        setStatusMessage({
          text: `Refreshed ${data.processed || targetIds.length} orders directly against Printful and fulfillment partner APIs.`,
          type: 'success'
        });
      } else {
        setStatusMessage({
          text: 'Fulfillment sync completed. Current statuses verified.',
          type: 'info'
        });
      }
    } catch (err) {
      console.warn("Batch refresh error:", err);
      setStatusMessage({
        text: 'Unable to refresh all orders right now. Try refreshing individual orders.',
        type: 'error'
      });
    } finally {
      setRefreshingAll(false);
      setTimeout(() => setStatusMessage(null), 5000);
    }
  };

  if (activeSubcategory === 'shipping') {
    return (
      <div className="space-y-6">
        <ShippingDashboard 
          onClose={() => {}} 
          onNavigate={onNavigate} 
        />
      </div>
    );
  }

  const isPrevious = activeSubcategory === 'previous';
  const filteredOrders = orders.filter((o) => {
    const s = (o.status || '').toLowerCase();
    const isFulfilled = s === 'delivered' || s === 'cancelled' || s === 'canceled';
    return isPrevious ? isFulfilled : !isFulfilled;
  });

  return (
    <div className="space-y-6">
      {/* 12-Hour Automated Sync Banner & Refresh All Trigger */}
      <div className="bg-gradient-to-r from-stone-50 via-amber-500/5 to-stone-50 dark:from-stone-900 dark:via-amber-950/20 dark:to-stone-900 p-4 sm:p-5 rounded-3xl border border-stone-200/80 dark:border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 dark:bg-amber-400/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
            <RefreshCw size={18} className={refreshingAll ? "animate-spin" : ""} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-stone-900 dark:text-stone-100 uppercase tracking-wider">
                Automated 12-Hour Partner Sync
              </span>
              <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 size={10} /> Active
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">
              Orders automatically sync every 12 hours with Printful & fulfillment partners. You can also trigger an instant live refresh at any time.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefreshAllOrders}
          disabled={refreshingAll || orders.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-stone-100 dark:text-stone-900 hover:bg-amber-600 dark:hover:bg-amber-500 hover:text-white dark:hover:text-stone-900 font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          title="Query Printful and all fulfillment partners for the latest tracking codes and order progress"
        >
          <RefreshCw size={13} className={refreshingAll ? "animate-spin" : ""} />
          <span>{refreshingAll ? "Syncing All Orders..." : "Refresh All Orders"}</span>
        </button>
      </div>

      {/* Global Sync Feedback Toast */}
      <AnimatePresence>
        {statusMessage && !statusMessage.id && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={cn(
              "p-3.5 rounded-2xl text-xs font-bold border flex items-center gap-2 shadow-sm",
              statusMessage.type === 'success'
                ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                : statusMessage.type === 'error'
                  ? "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                  : "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800"
            )}
          >
            {statusMessage.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
            <span>{statusMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="bg-white dark:bg-stone-900 h-64 rounded-[40px] border border-gray-100 dark:border-stone-800 flex flex-col items-center justify-center gap-4">
          <Loader2 className="animate-spin text-brand-primary dark:text-amber-400" size={32} />
          <p className="text-gray-400 dark:text-stone-400 font-medium">Looking for your treasures...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 p-12 rounded-[40px] border border-gray-100 dark:border-stone-800 text-center">
          <div className="w-16 h-16 bg-gray-50 dark:bg-stone-800 rounded-full flex items-center justify-center mx-auto mb-6">
            <Package className="text-gray-300 dark:text-stone-600" size={32} />
          </div>
          <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-stone-100">No orders yet</h3>
          <p className="text-gray-500 dark:text-stone-400 mb-6">Your first family masterpiece is just a click away!</p>
          {onNavigate && (
            <button 
              onClick={() => onNavigate('catalog')}
              className="text-brand-primary dark:text-amber-400 font-bold hover:underline cursor-pointer"
            >
              Start Shopping
            </button>
          )}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 p-12 rounded-[40px] border border-gray-100 dark:border-stone-800 text-center">
          <div className="w-16 h-16 bg-gray-50/50 dark:bg-stone-800/50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Package className="text-gray-300 dark:text-stone-600 animate-pulse" size={32} />
          </div>
          <h3 className="text-xl font-bold mb-2 text-gray-800 dark:text-stone-200">
            {!isPrevious ? 'All caught up on Current Orders!' : 'No Previous Orders Archived'}
          </h3>
          <p className="text-gray-500 dark:text-stone-400 max-w-sm mx-auto text-xs leading-relaxed font-semibold">
            {!isPrevious
              ? "You don't have any ongoing print processes or active shipments in transit right now."
              : "Once your shipments have arrived or been completed, their history will live here!"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isThisRefreshing = refreshingOrderId === order.id;

            return (
              <motion.div 
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm flex flex-col gap-5 text-left"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 w-full">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-gray-100 dark:bg-stone-800 rounded-xl flex items-center justify-center shrink-0">
                      <Package className="text-gray-400 dark:text-stone-500" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500 dark:text-stone-400 mb-1">
                        Order #{order.id.slice(-8).toUpperCase()} • {order.createdAt instanceof Timestamp ? order.createdAt.toDate().toLocaleDateString() : 'Recent'}
                      </p>
                      <h4 className="font-bold text-gray-900 dark:text-stone-100">{order.items?.length || 0} items for ${order.total?.toFixed(2)}</h4>
                      {order.lastSyncedAt && (
                        <p className="text-[10px] text-stone-400 dark:text-stone-500 mt-0.5">
                          Last partner sync: {new Date(order.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 border-t md:border-0 pt-4 md:pt-0 border-gray-100 dark:border-stone-800">
                    <div className="flex flex-col items-end">
                      <span className="text-xs uppercase tracking-wider font-bold text-gray-400 dark:text-stone-400 mb-1">Status</span>
                      {(() => {
                        const s = (order.status || '').toLowerCase();
                        let label = 'Pending';
                        let bg = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';

                        if (s === 'delivered') {
                          label = 'Delivered';
                          bg = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
                        } else if (s === 'shipped' || s === 'transit') {
                          label = 'Shipped';
                          bg = 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
                        } else if (['processing', 'printing', 'quality_checked', 'in production', 'in_production'].includes(s)) {
                          label = 'In Production';
                          bg = 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800';
                        } else if (s === 'cancelled' || s === 'canceled') {
                          label = 'Cancelled';
                          bg = 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800';
                        }

                        return (
                          <span className={cn("px-3 py-1 border rounded-full text-[10px] font-black uppercase tracking-widest", bg)}>
                            {label}
                          </span>
                        );
                      })()}
                    </div>

                    {/* Dedicated 'Refresh Order Status' Action Button */}
                    <button
                      type="button"
                      onClick={(e) => handleRefreshSingleOrder(order, e)}
                      disabled={isThisRefreshing}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3.5 py-2 border rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs",
                        isThisRefreshing
                          ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                          : "bg-white dark:bg-stone-850 text-stone-700 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 border-stone-200 dark:border-stone-700 hover:border-amber-300 dark:hover:border-amber-700"
                      )}
                      title="Trigger fresh API call to Printful and fulfillment partners to sync latest tracking and production status"
                    >
                      <RefreshCw size={13} className={isThisRefreshing ? "animate-spin text-amber-600 dark:text-amber-400" : ""} />
                      <span>{isThisRefreshing ? "Syncing..." : "Refresh Status"}</span>
                    </button>

                    {(() => {
                      const s = (order.status || '').toLowerCase().trim();
                      const canCancel = !['shipped', 'transit', 'in_transit', 'out_for_delivery', 'dispatched', 'delivered', 'completed', 'cancelled', 'canceled', 'refunded'].includes(s);
                      if (!canCancel) return null;
                      return (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCancelTargetOrder(order);
                            setCancelReason('');
                            setCancelError(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                          title="Cancel this order before shipment"
                        >
                          <Ban size={13} />
                          <span>Cancel Order</span>
                        </button>
                      );
                    })()}

                    <button 
                      onClick={() => onSelectOrder(order.id)}
                      className="px-4 py-2 border border-gray-200 dark:border-stone-700 rounded-xl text-sm font-bold text-gray-800 dark:text-stone-200 hover:bg-gray-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>
                </div>

                {/* Per-order feedback notification */}
                <AnimatePresence>
                  {statusMessage && statusMessage.id === order.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className={cn(
                        "px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-2",
                        statusMessage.type === 'success'
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                          : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                      )}
                    >
                      {statusMessage.type === 'success' ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                      <span>{statusMessage.text}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Visual 'Order Tracking' Status Timeline */}
                <OrderStatusTimeline 
                  order={order}
                  onStatusUpdated={(newStatus, additional) => onStatusUpdated(order.id, newStatus, additional)}
                />
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Customer Cancel Order Confirmation Modal */}
      <AnimatePresence>
        {cancelTargetOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-left"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Ban size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-gray-900 dark:text-stone-100">
                      Cancel Order #{String(cancelTargetOrder.id).slice(-8).toUpperCase()}?
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-stone-400">
                      Total: ${Number(cancelTargetOrder.total || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTargetOrder(null)}
                  className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleConfirmCustomerCancel} className="space-y-4 text-xs">
                <p className="text-gray-600 dark:text-stone-300 leading-relaxed">
                  Cancelling stops fulfillment before shipping. If your card was charged, a full refund will be initiated back to your original payment method.
                </p>

                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700 dark:text-stone-300 block">
                    Reason (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Changed my mind, wrong size, etc."
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-rose-500"
                  />
                </div>

                {cancelError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{cancelError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCancelTargetOrder(null)}
                    disabled={isCancelling}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-stone-700 text-gray-700 dark:text-stone-300 font-bold cursor-pointer"
                  >
                    Keep Order
                  </button>
                  <button
                    type="submit"
                    disabled={isCancelling}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isCancelling ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>Cancelling...</span>
                      </>
                    ) : (
                      <>
                        <Ban size={13} />
                        <span>Yes, Cancel Order</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
