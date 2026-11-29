import React, { useState, useEffect, useMemo } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, doc, getDocs, updateDoc, query, limit } from 'firebase/firestore';
import { 
  Package, 
  Truck, 
  Search, 
  Filter, 
  ArrowUpDown, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  X, 
  Send, 
  Mail, 
  Phone, 
  MapPin, 
  DollarSign, 
  User, 
  Copy, 
  Check, 
  Loader2, 
  RefreshCw, 
  ChevronRight, 
  Eye, 
  Tag, 
  ShoppingBag,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  FileText,
  Ban
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { sendOrderReceiptEmail, sendTrackingUpdateEmail } from '../lib/receiptEmailService';

export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
  thumbnail?: string;
  variantId?: string | null;
}

export interface OrderShipping {
  name: string;
  email: string;
  phone?: string;
  street1: string;
  street2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  carrier?: string;
  trackingNumber?: string;
  trackingLink?: string;
  adminNotes?: string;
  printfulOrderId?: string | null;
  redeemedCredits?: number;
  creditDiscount?: number;
}

export interface Order {
  id: string;
  userId?: string;
  customerEmail?: string;
  paymentIntentId?: string;
  items: OrderItem[];
  shipping: OrderShipping;
  subtotal: number;
  discountAmount?: number;
  shippingCost?: number;
  tax?: number;
  earnedCredits?: number;
  total: number;
  status: string;
  createdAt: any;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  refundId?: string | null;
  refundStatus?: string | null;
  refundAmount?: number | null;
}

interface AdminOrdersManagementProps {
  onNavigateToCustomer?: (customerEmailOrId: string) => void;
}

const STORAGE_ORDERS_KEY = 'fantasy_forge_orders_backup';

function getStoredOrdersBackup(): Order[] {
  try {
    const raw = localStorage.getItem(STORAGE_ORDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredOrdersBackup(orders: Order[]) {
  try {
    localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
  } catch (e) {
    console.warn('Failed to save orders backup:', e);
  }
}

export default function AdminOrdersManagement({ onNavigateToCustomer }: AdminOrdersManagementProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters, Search & Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled'>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'total_desc' | 'total_asc'>('date_desc');

  // Selected Order for Details Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Edit State inside Details Modal
  const [editStatus, setEditStatus] = useState<string>('paid');
  const [editCarrier, setEditCarrier] = useState<string>('');
  const [editTrackingNumber, setEditTrackingNumber] = useState<string>('');
  const [editTrackingLink, setEditTrackingLink] = useState<string>('');
  const [editAdminNotes, setEditAdminNotes] = useState<string>('');
  const [sendEmailOnSave, setSendEmailOnSave] = useState(true);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Email dispatch status
  const [isSendingManualEmail, setIsSendingManualEmail] = useState(false);
  const [manualEmailResult, setManualEmailResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isSendingReceipt, setIsSendingReceipt] = useState(false);
  const [receiptResult, setReceiptResult] = useState<{ success: boolean; message: string } | null>(null);

  // Copied state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Cancel Order Modal state
  const [cancelModalOrder, setCancelModalOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelIssueRefund, setCancelIssueRefund] = useState(true);
  const [cancelNotifyCustomer, setCancelNotifyCustomer] = useState(true);
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);
  const [orderActionBanner, setOrderActionBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchOrders = async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
      try {
        await fetch('/api/orders/refresh-customer-orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
      } catch (syncErr) {
        console.warn('Partner sync notice on admin refresh:', syncErr);
      }
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const backupOrders = getStoredOrdersBackup();
      const ordersSnap = await getDocs(query(collection(db, 'orders'), limit(100)));

      const fetchedList: Order[] = ordersSnap.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ...data,
          items: Array.isArray(data.items) ? data.items : [],
          shipping: {
            name: '',
            email: '',
            street1: '',
            city: '',
            state: '',
            zip: '',
            country: 'United States',
            carrier: '',
            trackingNumber: '',
            trackingLink: '',
            adminNotes: '',
            ...data.shipping
          },
          subtotal: Number(data.subtotal || data.total || 0),
          total: Number(data.total || 0),
          status: data.status || 'paid',
          createdAt: data.createdAt
        } as Order;
      });

      // Merge with backup orders if any exist and aren't duplicate
      const combinedMap = new Map<string, Order>();
      backupOrders.forEach(o => combinedMap.set(o.id, o));
      fetchedList.forEach(o => combinedMap.set(o.id, o));

      const merged = Array.from(combinedMap.values());
      saveStoredOrdersBackup(merged);
      setOrders(merged);
    } catch (err: any) {
      console.warn('Notice loading orders from Firestore:', err);
      // Fallback to local stored backup
      const local = getStoredOrdersBackup();
      if (local.length > 0) {
        setOrders(local);
      } else {
        setError('Could not load orders from database. Verify internet connection.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // Sync edit state whenever an order is selected
  useEffect(() => {
    if (selectedOrder) {
      setEditStatus(selectedOrder.status || 'paid');
      setEditCarrier(selectedOrder.shipping?.carrier || '');
      setEditTrackingNumber(selectedOrder.shipping?.trackingNumber || '');
      setEditTrackingLink(selectedOrder.shipping?.trackingLink || '');
      setEditAdminNotes(selectedOrder.shipping?.adminNotes || '');
      setSaveSuccessMsg(null);
      setManualEmailResult(null);
      setReceiptResult(null);
    }
  }, [selectedOrder]);

  // Order stats KPIs
  const stats = useMemo(() => {
    const isCancelledStatus = (s: string) => ['cancelled', 'canceled', 'refunded'].includes((s || '').toLowerCase().trim());
    const totalCount = orders.length;
    const totalRevenue = orders.reduce((sum, o) => sum + (isCancelledStatus(o.status) ? 0 : (Number(o.total) || 0)), 0);
    const inProduction = orders.filter(o => o.status === 'processing' || o.status === 'paid').length;
    const shipped = orders.filter(o => o.status === 'shipped').length;
    const delivered = orders.filter(o => o.status === 'delivered').length;

    return { totalCount, totalRevenue, inProduction, shipped, delivered };
  }, [orders]);

  // Filtered & Sorted orders list
  const filteredOrders = useMemo(() => {
    let list = [...orders];

    // Status filter
    if (statusFilter !== 'all') {
      list = list.filter(o => {
        if (statusFilter === 'cancelled') {
          return o.status === 'cancelled' || o.status === 'refunded';
        }
        return (o.status || 'paid').toLowerCase() === statusFilter;
      });
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(o => {
        const orderId = (o.id || '').toLowerCase();
        const custName = ((o.shipping?.name || (o.shipping as any)?.fullName || '')).toLowerCase();
        const custEmail = (o.shipping?.email || o.customerEmail || '').toLowerCase();
        const tracking = (o.shipping?.trackingNumber || '').toLowerCase();
        const itemNames = (o.items || []).map(i => (i.name || '').toLowerCase()).join(' ');

        return (
          orderId.includes(q) ||
          custName.includes(q) ||
          custEmail.includes(q) ||
          tracking.includes(q) ||
          itemNames.includes(q)
        );
      });
    }

    // Sorting
    list.sort((a, b) => {
      const dateA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.createdAt || 0).getTime();
      const dateB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.createdAt || 0).getTime();
      const totalA = Number(a.total || 0);
      const totalB = Number(b.total || 0);

      switch (sortBy) {
        case 'date_asc':
          return dateA - dateB;
        case 'total_desc':
          return totalB - totalA;
        case 'total_asc':
          return totalA - totalB;
        case 'date_desc':
        default:
          return dateB - dateA;
      }
    });

    return list;
  }, [orders, statusFilter, searchQuery, sortBy]);

  const copyToClipboard = (text: string, type: 'id' | 'email') => {
    navigator.clipboard.writeText(text);
    if (type === 'id') {
      setCopiedId(text);
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const handleSaveOrderChanges = async () => {
    if (!selectedOrder) return;
    setIsSavingDetails(true);
    setSaveSuccessMsg(null);
    setManualEmailResult(null);

    try {
      const updatedShipping: OrderShipping = {
        ...selectedOrder.shipping,
        carrier: editCarrier.trim(),
        trackingNumber: editTrackingNumber.trim(),
        trackingLink: editTrackingLink.trim(),
        adminNotes: editAdminNotes.trim(),
      };

      const updatedOrder: Order = {
        ...selectedOrder,
        status: editStatus,
        shipping: updatedShipping
      };

      // Try updating in Firestore
      try {
        const orderRef = doc(db, 'orders', selectedOrder.id);
        await updateDoc(orderRef, {
          status: editStatus,
          shipping: updatedShipping
        });
      } catch (dbErr) {
        console.warn('Notice saving order update to Firestore:', dbErr);
      }

      // Update state & local backup
      setOrders(prev => {
        const next = prev.map(o => o.id === selectedOrder.id ? updatedOrder : o);
        saveStoredOrdersBackup(next);
        return next;
      });
      setSelectedOrder(updatedOrder);

      // Automated customer tracking update email
      let emailNotice = '';
      if (sendEmailOnSave) {
        const customerEmail = (
          selectedOrder.shipping?.email || 
          selectedOrder.customerEmail || 
          ''
        ).trim();

        if (customerEmail && customerEmail.includes('@')) {
          try {
            const idToken = await auth.currentUser?.getIdToken();
            const emailRes = await sendTrackingUpdateEmail({
              orderId: selectedOrder.id,
              to: customerEmail,
              status: editStatus,
              carrier: editCarrier || 'USPS Priority Mail',
              trackingCode: editTrackingNumber || 'In Workshop Production',
              customerName: selectedOrder.shipping?.name || 'Valued Adventurer',
              customMessage: editAdminNotes ? `Guild update: ${editAdminNotes}` : undefined,
              idToken
            });

            if (emailRes.success) {
              emailNotice = ` Email notification successfully dispatched to ${customerEmail}.`;
            }
          } catch (e) {
            console.warn('Could not dispatch tracking email:', e);
          }
        }
      }

      setSaveSuccessMsg(`Order updated successfully!${emailNotice}`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Failed to update order:', err);
      alert('Error updating order: ' + (err.message || String(err)));
    } finally {
      setIsSavingDetails(false);
    }
  };

  const openCancelOrderModal = (order: Order, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCancelModalOrder(order);
    setCancelReason('');
    setCancelIssueRefund(true);
    setCancelNotifyCustomer(true);
    setCancelModalError(null);
  };

  const handleConfirmCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelModalOrder || isCancellingOrder) return;

    setIsCancellingOrder(true);
    setCancelModalError(null);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/orders/${encodeURIComponent(cancelModalOrder.id)}/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          reason: cancelReason.trim() || 'Cancelled by store administrator',
          refundPayment: cancelIssueRefund
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setCancelModalError(data.error || 'Failed to cancel order. Please try again.');
        return;
      }

      const cancelledUpdate: Partial<Order> = {
        status: 'cancelled',
        cancelledAt: data.cancelledAt || new Date().toISOString(),
        cancelledBy: data.cancelledBy || 'admin',
        cancelReason: data.cancelReason || cancelReason.trim() || 'Cancelled by store administrator',
        refundId: data.refund?.id || null,
        refundStatus: data.refund?.status || null,
        refundAmount: data.refund?.amount ?? null
      };

      // Update local orders state and backup cache immediately
      setOrders(prev => {
        const next = prev.map(o => o.id === cancelModalOrder.id ? { ...o, ...cancelledUpdate } : o);
        saveStoredOrdersBackup(next);
        return next;
      });

      if (selectedOrder?.id === cancelModalOrder.id) {
        setSelectedOrder(prev => prev ? { ...prev, ...cancelledUpdate } : prev);
        setEditStatus('cancelled');
      }

      // Optional customer cancellation email notification
      let emailNote = '';
      if (cancelNotifyCustomer) {
        const recipient = (cancelModalOrder.shipping?.email || cancelModalOrder.customerEmail || '').trim();
        if (recipient && recipient.includes('@')) {
          try {
            const emailRes = await sendTrackingUpdateEmail({
              orderId: cancelModalOrder.id,
              to: recipient,
              status: 'cancelled',
              customerName: cancelModalOrder.shipping?.name || (cancelModalOrder.shipping as any)?.fullName || 'Valued Adventurer',
              customMessage: `Your order #${cancelModalOrder.id.slice(0, 8).toUpperCase()} has been cancelled${cancelledUpdate.cancelReason ? ` (${cancelledUpdate.cancelReason})` : ''}.${data.refund?.id ? ` A refund of $${Number(data.refund.amount || 0).toFixed(2)} has been issued back to your original payment method.` : ''}`,
              idToken
            });
            if (emailRes.success) {
              emailNote = ` Customer emailed at ${recipient}.`;
            }
          } catch (_) {}
        }
      }

      setOrderActionBanner({
        type: 'success',
        text: `${data.message || `Order #${cancelModalOrder.id.slice(0, 8).toUpperCase()} cancelled.`}${emailNote}`
      });
      setTimeout(() => setOrderActionBanner(null), 6500);
      setCancelModalOrder(null);
    } catch (err: any) {
      setCancelModalError(err?.message || 'Network error while cancelling order.');
    } finally {
      setIsCancellingOrder(false);
    }
  };

  const handleSendManualTrackingEmail = async () => {
    if (!selectedOrder) return;
    const recipient = (selectedOrder.shipping?.email || selectedOrder.customerEmail || '').trim();
    if (!recipient || !recipient.includes('@')) {
      setManualEmailResult({ success: false, message: 'No valid recipient email address on this order.' });
      return;
    }

    setIsSendingManualEmail(true);
    setManualEmailResult(null);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await sendTrackingUpdateEmail({
        orderId: selectedOrder.id,
        to: recipient,
        status: editStatus,
        carrier: editCarrier || selectedOrder.shipping?.carrier || 'USPS Priority Mail',
        trackingCode: editTrackingNumber || selectedOrder.shipping?.trackingNumber || 'In Workshop Production',
        customerName: selectedOrder.shipping?.name || 'Valued Adventurer',
        customMessage: editAdminNotes || undefined,
        idToken
      });

      if (res.success) {
        setManualEmailResult({ success: true, message: `Tracking notification delivered to ${recipient}!` });
      } else {
        setManualEmailResult({ success: false, message: res.error || 'Failed to send tracking update.' });
      }
    } catch (err: any) {
      setManualEmailResult({ success: false, message: err.message || 'Error sending tracking update email.' });
    } finally {
      setIsSendingManualEmail(false);
    }
  };

  const handleResendReceipt = async () => {
    if (!selectedOrder) return;
    const recipient = (selectedOrder.shipping?.email || selectedOrder.customerEmail || '').trim();
    if (!recipient || !recipient.includes('@')) {
      setReceiptResult({ success: false, message: 'No valid recipient email address found.' });
      return;
    }

    setIsSendingReceipt(true);
    setReceiptResult(null);

    try {
      const res = await sendOrderReceiptEmail({
        orderId: selectedOrder.id,
        to: recipient,
        orderData: selectedOrder
      });

      if (res.success) {
        setReceiptResult({ success: true, message: `Receipt email resent to ${recipient}!` });
      } else {
        setReceiptResult({ success: false, message: res.error || 'Failed to resend receipt.' });
      }
    } catch (err: any) {
      setReceiptResult({ success: false, message: err.message || 'Error resending receipt email.' });
    } finally {
      setIsSendingReceipt(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const s = (status || 'paid').toLowerCase();
    switch (s) {
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            <CheckCircle2 size={12} /> Delivered
          </span>
        );
      case 'shipped':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono uppercase bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-300 dark:border-sky-800">
            <Truck size={12} /> Shipped
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono uppercase bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            <Clock size={12} /> In Production
          </span>
        );
      case 'cancelled':
      case 'refunded':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono uppercase bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
            <X size={12} /> Cancelled
          </span>
        );
      case 'paid':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono uppercase bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
            <DollarSign size={12} /> Confirmed
          </span>
        );
    }
  };

  const formatDate = (raw: any) => {
    if (!raw) return 'Recent';
    try {
      const date = raw.seconds ? new Date(raw.seconds * 1000) : new Date(raw);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    } catch {
      return 'Recent';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Page Banner */}
      <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Package size={20} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black text-gray-900 dark:text-stone-100">
              Orders Management
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-stone-400 max-w-2xl">
            Track all orders placed across the store, monitor workshop production status, view purchased items, inspect shipping addresses, and manage carrier tracking updates.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => fetchOrders(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-stone-750 bg-gray-50 dark:bg-stone-850 hover:bg-gray-100 dark:hover:bg-stone-800 text-gray-700 dark:text-stone-300 text-xs font-bold transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            title="Refresh orders from database"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-amber-500' : ''} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Orders'}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-gray-400 dark:text-stone-500">
            Total Orders
          </span>
          <p className="text-2xl font-black text-gray-900 dark:text-stone-100 mt-1 font-heading">
            {stats.totalCount}
          </p>
          <span className="text-[10px] text-gray-400 dark:text-stone-500 font-medium">All recorded orders</span>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-emerald-600 dark:text-emerald-400">
            Total Revenue
          </span>
          <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1 font-heading">
            ${stats.totalRevenue.toFixed(2)}
          </p>
          <span className="text-[10px] text-gray-400 dark:text-stone-500 font-medium">Gross orders value</span>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-amber-600 dark:text-amber-400">
            In Production
          </span>
          <p className="text-2xl font-black text-amber-700 dark:text-amber-400 mt-1 font-heading">
            {stats.inProduction}
          </p>
          <span className="text-[10px] text-gray-400 dark:text-stone-500 font-medium">Pending fulfillment</span>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-sky-600 dark:text-sky-400">
            Shipped
          </span>
          <p className="text-2xl font-black text-sky-700 dark:text-sky-400 mt-1 font-heading">
            {stats.shipped}
          </p>
          <span className="text-[10px] text-gray-400 dark:text-stone-500 font-medium">In transit to party</span>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-2xl p-4 shadow-2xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-teal-600 dark:text-teal-400">
            Delivered
          </span>
          <p className="text-2xl font-black text-teal-700 dark:text-teal-400 mt-1 font-heading">
            {stats.delivered}
          </p>
          <span className="text-[10px] text-gray-400 dark:text-stone-500 font-medium">Completed orders</span>
        </div>
      </div>

      {/* Search, Filter Tabs & Sort Controls */}
      <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-2xl p-4 shadow-2xs space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" size={16} />
            <input
              type="text"
              placeholder="Search by Order ID, customer name, email, product, or tracking #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-50 dark:bg-stone-800/80 border border-gray-200 dark:border-stone-700 rounded-xl pl-10 pr-4 py-2 text-xs text-gray-900 dark:text-stone-100 placeholder:text-gray-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-stone-300 p-0.5 rounded cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold uppercase text-gray-400 dark:text-stone-500 font-mono flex items-center gap-1">
              <ArrowUpDown size={12} /> Sort:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-gray-50 dark:bg-stone-850 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold text-gray-700 dark:text-stone-300 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="total_desc">Highest Amount ($)</option>
              <option value="total_asc">Lowest Amount ($)</option>
            </select>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-100 dark:border-stone-800">
          <span className="text-[11px] font-bold uppercase text-gray-400 dark:text-stone-500 font-mono mr-1">
            Status:
          </span>
          {[
            { id: 'all', label: 'All Orders', count: orders.length },
            { id: 'paid', label: 'Confirmed / Paid', count: orders.filter(o => o.status === 'paid').length },
            { id: 'processing', label: 'In Production', count: orders.filter(o => o.status === 'processing').length },
            { id: 'shipped', label: 'Shipped', count: orders.filter(o => o.status === 'shipped').length },
            { id: 'delivered', label: 'Delivered', count: orders.filter(o => o.status === 'delivered').length },
            { id: 'cancelled', label: 'Cancelled', count: orders.filter(o => o.status === 'cancelled' || o.status === 'refunded').length },
          ].map(pill => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id as any)}
              className={cn(
                "px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                statusFilter === pill.id
                  ? "bg-amber-500 text-stone-950 shadow-xs"
                  : "bg-gray-100 dark:bg-stone-800 text-gray-600 dark:text-stone-400 hover:bg-gray-200 dark:hover:bg-stone-750"
              )}
            >
              <span>{pill.label}</span>
              <span className={cn(
                "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                statusFilter === pill.id ? "bg-amber-600/40 text-stone-950 font-black" : "bg-gray-200 dark:bg-stone-700 text-gray-500 dark:text-stone-300"
              )}>
                {pill.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Global Order Cancellation / Action Feedback */}
      {orderActionBanner && (
        <div className={cn(
          "p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3",
          orderActionBanner.type === 'success'
            ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
            : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300"
        )}>
          <div className="flex items-center gap-2">
            {orderActionBanner.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{orderActionBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setOrderActionBanner(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Orders Table & Cards */}
      {loading ? (
        <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center space-y-3">
          <Loader2 size={32} className="animate-spin text-amber-500" />
          <p className="text-sm font-bold text-gray-600 dark:text-stone-300">Loading store orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
            <ShoppingBag size={28} />
          </div>
          <h3 className="text-lg font-heading font-black text-gray-900 dark:text-stone-100">
            No Orders Found
          </h3>
          <p className="text-xs text-gray-500 dark:text-stone-400 max-w-md mx-auto">
            {searchQuery || statusFilter !== 'all'
              ? 'No orders match your active search and filter criteria. Try clearing filters.'
              : 'No orders have been recorded in the guild store database yet. Place a test checkout to see it live here!'}
          </p>
          {(searchQuery || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setStatusFilter('all'); }}
              className="px-4 py-2 bg-amber-500 text-stone-950 text-xs font-bold rounded-xl hover:bg-amber-400 cursor-pointer"
            >
              Clear Search & Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map(order => {
            const itemCount = (order.items || []).reduce((acc, i) => acc + (Number(i.quantity) || 1), 0);
            const customerName = order.shipping?.name || (order.shipping as any)?.fullName || 'Adventurer';
            const customerEmail = order.shipping?.email || order.customerEmail || 'No email';
            const tracking = order.shipping?.trackingNumber;
            const carrier = order.shipping?.carrier;

            return (
              <div
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 hover:border-amber-500/50 dark:hover:border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Left: Order Info & Customer */}
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                    <Package size={20} />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading font-black text-sm sm:text-base text-gray-900 dark:text-stone-100 font-mono tracking-tight group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                        #{order.id.slice(0, 8).toUpperCase()}
                      </span>
                      {getStatusBadge(order.status)}
                      <span className="text-[11px] text-gray-400 dark:text-stone-500 font-mono flex items-center gap-1">
                        <Calendar size={11} /> {formatDate(order.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-600 dark:text-stone-300">
                      <span className="font-bold text-gray-900 dark:text-stone-100 flex items-center gap-1">
                        <User size={12} className="text-gray-400" /> {customerName}
                      </span>
                      <span className="text-gray-300 dark:text-stone-600">•</span>
                      <span className="text-gray-500 dark:text-stone-400 font-mono truncate max-w-[200px] sm:max-w-[280px]">
                        {customerEmail}
                      </span>
                    </div>

                    {/* Items snippet preview */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] font-bold text-gray-500 dark:text-stone-400">
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}:
                      </span>
                      <span className="text-[11px] text-gray-700 dark:text-stone-300 truncate max-w-sm">
                        {(order.items || []).map(i => `${i.name}${i.size ? ` (${i.size})` : ''}`).join(', ') || 'Custom merchandise'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Thumbnails, Tracking & Total */}
                <div className="flex items-center justify-between md:justify-end gap-5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100 dark:border-stone-800">
                  {/* Thumbnails preview */}
                  <div className="flex -space-x-2 overflow-hidden items-center">
                    {(order.items || []).slice(0, 3).map((item, idx) => (
                      <div
                        key={idx}
                        className="w-9 h-9 rounded-xl border-2 border-white dark:border-stone-900 bg-stone-100 dark:bg-stone-800 overflow-hidden shrink-0 shadow-2xs"
                      >
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-400 text-[10px] font-bold">
                            {item.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                    ))}
                    {(order.items || []).length > 3 && (
                      <div className="w-9 h-9 rounded-xl border-2 border-white dark:border-stone-900 bg-gray-200 dark:bg-stone-750 flex items-center justify-center text-[10px] font-black font-mono text-gray-700 dark:text-stone-300 shadow-2xs">
                        +{order.items.length - 3}
                      </div>
                    )}
                  </div>

                  {/* Tracking snippet */}
                  {tracking && (
                    <div className="hidden lg:flex flex-col items-end text-right text-[11px]">
                      <span className="font-bold text-gray-700 dark:text-stone-300 font-mono flex items-center gap-1">
                        <Truck size={12} className="text-sky-500" /> {carrier || 'Carrier'}
                      </span>
                      <span className="text-gray-400 dark:text-stone-500 font-mono text-[10px]">
                        {tracking.slice(0, 16)}...
                      </span>
                    </div>
                  )}

                  {/* Total & Action Buttons */}
                  <div className="text-right space-y-1.5">
                    <span className="block text-base sm:text-lg font-black font-heading text-gray-900 dark:text-stone-100">
                      ${(Number(order.total) || 0).toFixed(2)}
                    </span>
                    <div className="flex items-center justify-end gap-2">
                      {!['cancelled', 'canceled', 'refunded'].includes((order.status || '').toLowerCase()) && (
                        <button
                          type="button"
                          onClick={(e) => openCancelOrderModal(order, e)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-[11px] font-bold transition-colors cursor-pointer"
                          title="Cancel Order & Issue Optional Refund"
                        >
                          <Ban size={11} />
                          <span>Cancel</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrder(order);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        <span>View Details</span>
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* FULL ORDER DETAILS MODAL */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl max-w-3xl w-full max-h-[92vh] shadow-2xl p-6 sm:p-7 space-y-6 flex flex-col overflow-hidden my-auto"
            >
              {/* Header */}
              <div className="flex items-start justify-between border-b border-gray-100 dark:border-stone-800 pb-4 shrink-0">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
                    <Package size={24} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-heading font-black text-xl sm:text-2xl text-gray-900 dark:text-stone-100 font-mono">
                        Order #{selectedOrder.id.slice(0, 8).toUpperCase()}
                      </h3>
                      {getStatusBadge(editStatus)}
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedOrder.id, 'id')}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-stone-200 rounded cursor-pointer transition-colors"
                        title="Copy full Order ID"
                      >
                        {copiedId === selectedOrder.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-stone-400 font-medium mt-0.5 flex flex-wrap items-center gap-2">
                      <span>Placed on {formatDate(selectedOrder.createdAt)}</span>
                      <span>•</span>
                      <span className="font-mono text-gray-700 dark:text-stone-300">
                        Total Paid: <strong>${(Number(selectedOrder.total) || 0).toFixed(2)}</strong>
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-800 cursor-pointer transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Scrollable Modal Content */}
              <div className="flex-1 overflow-y-auto space-y-6 pr-1 text-xs">
                {/* 1. Fulfillment Status Switcher */}
                <div className="bg-gray-50 dark:bg-stone-850 rounded-2xl p-4 sm:p-5 border border-gray-200 dark:border-stone-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black uppercase text-gray-500 dark:text-stone-400 font-mono tracking-wider flex items-center gap-1.5">
                      <Truck size={14} className="text-amber-500" />
                      Fulfillment & Production Status
                    </label>
                    <span className="text-[10px] text-gray-400 font-mono">Select to change status</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { key: 'paid', label: 'Order Confirmed', color: 'border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-300' },
                      { key: 'processing', label: 'In Production', color: 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300' },
                      { key: 'shipped', label: 'Shipped / In Transit', color: 'border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-300' },
                      { key: 'delivered', label: 'Delivered', color: 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300' },
                    ].map(st => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setEditStatus(st.key)}
                        className={cn(
                          "py-2.5 px-3 rounded-xl border font-bold text-center transition-all cursor-pointer text-xs",
                          editStatus === st.key
                            ? `${st.color} shadow-xs ring-2 ring-amber-500/30 font-black scale-[1.02]`
                            : "bg-white dark:bg-stone-800 border-gray-200 dark:border-stone-700 text-gray-600 dark:text-stone-400 hover:bg-gray-100 dark:hover:bg-stone-750"
                        )}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  {/* Tracking details form */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase font-mono mb-1">
                        Carrier Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. USPS, UPS, FedEx, DHL"
                        value={editCarrier}
                        onChange={(e) => setEditCarrier(e.target.value)}
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase font-mono mb-1">
                        Tracking Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 9400111899562837190022"
                        value={editTrackingNumber}
                        onChange={(e) => setEditTrackingNumber(e.target.value)}
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-mono text-gray-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase font-mono mb-1">
                        Direct Carrier Tracking URL (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="https://tools.usps.com/go/TrackConfirmAction?tLabels=..."
                        value={editTrackingLink}
                        onChange={(e) => setEditTrackingLink(e.target.value)}
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-mono text-gray-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase font-mono mb-1">
                        Workshop Internal Notes
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Add notes for blacksmiths, packaging nuances, or fulfillment status..."
                        value={editAdminNotes}
                        onChange={(e) => setEditAdminNotes(e.target.value)}
                        className="w-full bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl p-3 text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-amber-500 resize-none"
                      />
                    </div>
                  </div>

                  {['cancelled', 'canceled', 'refunded'].includes((selectedOrder.status || '').toLowerCase()) && (
                    <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl space-y-1 text-xs text-rose-900 dark:text-rose-200">
                      <div className="font-bold flex items-center gap-1.5">
                        <Ban size={14} className="text-rose-600 dark:text-rose-400" />
                        <span>Order Cancelled {selectedOrder.cancelledAt ? `on ${formatDate(selectedOrder.cancelledAt)}` : ''}</span>
                      </div>
                      {selectedOrder.cancelReason && (
                        <p className="text-[11px] text-rose-800/90 dark:text-rose-300/90">Reason: {selectedOrder.cancelReason}</p>
                      )}
                      {selectedOrder.refundId && (
                        <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                          Stripe Refund: {selectedOrder.refundId} {selectedOrder.refundAmount ? `($${Number(selectedOrder.refundAmount).toFixed(2)})` : ''}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Save changes button */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-gray-200/60 dark:border-stone-750">
                    <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-gray-700 dark:text-stone-300">
                      <input
                        type="checkbox"
                        checked={sendEmailOnSave}
                        onChange={(e) => setSendEmailOnSave(e.target.checked)}
                        className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span className="font-medium">Send automatic email update to customer when saving</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                      {!['cancelled', 'canceled', 'refunded'].includes((selectedOrder.status || '').toLowerCase()) && (
                        <button
                          type="button"
                          onClick={(e) => openCancelOrderModal(selectedOrder, e)}
                          className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Ban size={14} />
                          <span>Cancel Order</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveOrderChanges}
                        disabled={isSavingDetails}
                        className="w-full sm:w-auto px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-black rounded-xl transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-xs"
                      >
                        {isSavingDetails ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>Saving Changes...</span>
                          </>
                        ) : (
                          <>
                            <Check size={14} />
                            <span>Save Order & Tracking Updates</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {saveSuccessMsg && (
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                      <span>{saveSuccessMsg}</span>
                    </div>
                  )}
                </div>

                {/* 2. Purchased Items Breakdown */}
                <div className="bg-white dark:bg-stone-850 rounded-2xl p-4 sm:p-5 border border-gray-200 dark:border-stone-800 space-y-3">
                  <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-2.5">
                    <span className="font-heading font-black text-sm text-gray-900 dark:text-stone-100 flex items-center gap-2">
                      <ShoppingBag size={16} className="text-amber-500" />
                      Order Items ({selectedOrder.items?.length || 0})
                    </span>
                    <span className="text-[11px] font-mono text-gray-400">
                      Subtotal: ${(Number(selectedOrder.subtotal || selectedOrder.total || 0)).toFixed(2)}
                    </span>
                  </div>

                  <div className="divide-y divide-gray-100 dark:divide-stone-800">
                    {(selectedOrder.items || []).map((item, idx) => {
                      const itemPrice = Number(item.price || 0);
                      const qty = Number(item.quantity || 1);
                      const lineTotal = itemPrice * qty;

                      return (
                        <div key={idx} className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-stone-800 overflow-hidden shrink-0 border border-gray-200 dark:border-stone-750">
                              {item.thumbnail ? (
                                <img
                                  src={item.thumbnail}
                                  alt={item.name}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400 font-bold text-xs">
                                  {item.name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="font-bold text-gray-900 dark:text-stone-100 text-xs sm:text-sm truncate">
                                {item.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 dark:text-stone-400 font-mono mt-0.5">
                                {item.size && <span>Size: <strong>{item.size}</strong></span>}
                                {item.size && item.color && <span>•</span>}
                                {item.color && <span>Color: <strong>{item.color}</strong></span>}
                                <span>•</span>
                                <span>Qty: <strong>{qty}</strong></span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-mono font-bold text-gray-900 dark:text-stone-100 text-xs sm:text-sm">
                              ${lineTotal.toFixed(2)}
                            </span>
                            <span className="block text-[10px] text-gray-400 font-mono">
                              (${itemPrice.toFixed(2)} ea)
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Customer & Shipping Destination */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Customer Info Card */}
                  <div className="bg-gray-50 dark:bg-stone-850 rounded-2xl p-4 border border-gray-200 dark:border-stone-800 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-gray-200/60 dark:border-stone-750 pb-2">
                      <span className="font-heading font-black text-xs text-gray-900 dark:text-stone-100 flex items-center gap-1.5">
                        <User size={14} className="text-amber-500" />
                        Customer Information
                      </span>
                      {onNavigateToCustomer && (
                        <button
                          type="button"
                          onClick={() => {
                            const emailOrId = selectedOrder.shipping?.email || selectedOrder.userId || '';
                            if (emailOrId) {
                              setSelectedOrder(null);
                              onNavigateToCustomer(emailOrId);
                            }
                          }}
                          className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <span>Open Profile</span>
                          <ExternalLink size={11} />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <p className="font-bold text-gray-900 dark:text-stone-100">
                        {selectedOrder.shipping?.name || (selectedOrder.shipping as any)?.fullName || 'Adventurer'}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-gray-600 dark:text-stone-400">
                        <span className="font-mono truncate">{selectedOrder.shipping?.email || selectedOrder.customerEmail || 'No email'}</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(selectedOrder.shipping?.email || selectedOrder.customerEmail || '', 'email')}
                          className="p-1 hover:bg-gray-200 dark:hover:bg-stone-700 rounded text-gray-400 hover:text-gray-700 cursor-pointer shrink-0"
                          title="Copy Email"
                        >
                          {copiedEmail ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        </button>
                      </div>
                      {selectedOrder.shipping?.phone && (
                        <p className="text-gray-600 dark:text-stone-400 font-mono flex items-center gap-1.5">
                          <Phone size={11} /> {selectedOrder.shipping.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Shipping Address Card */}
                  <div className="bg-gray-50 dark:bg-stone-850 rounded-2xl p-4 border border-gray-200 dark:border-stone-800 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-gray-200/60 dark:border-stone-750 pb-2">
                      <span className="font-heading font-black text-xs text-gray-900 dark:text-stone-100 flex items-center gap-1.5">
                        <MapPin size={14} className="text-amber-500" />
                        Shipping Destination
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-gray-700 dark:text-stone-300 leading-snug">
                      <p className="font-bold text-gray-900 dark:text-stone-100">
                        {selectedOrder.shipping?.name || 'Adventurer'}
                      </p>
                      <p>{selectedOrder.shipping?.street1 || 'No street address specified'}</p>
                      {selectedOrder.shipping?.street2 && <p>{selectedOrder.shipping.street2}</p>}
                      <p>
                        {[selectedOrder.shipping?.city, selectedOrder.shipping?.state, selectedOrder.shipping?.zip]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                      <p className="font-bold text-gray-500 dark:text-stone-400">
                        {selectedOrder.shipping?.country || 'United States'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 4. Financial Summary & Actions */}
                <div className="bg-gray-50 dark:bg-stone-850 rounded-2xl p-4 sm:p-5 border border-gray-200 dark:border-stone-800 space-y-3">
                  <span className="font-heading font-black text-xs text-gray-900 dark:text-stone-100 uppercase tracking-wider font-mono block border-b border-gray-200/60 dark:border-stone-750 pb-2">
                    Payment & Financial Totals
                  </span>

                  <div className="space-y-1.5 text-xs text-gray-600 dark:text-stone-400">
                    <div className="flex justify-between">
                      <span>Items Subtotal:</span>
                      <span className="font-mono text-gray-900 dark:text-stone-100 font-bold">
                        ${(Number(selectedOrder.subtotal || selectedOrder.total || 0)).toFixed(2)}
                      </span>
                    </div>

                    {Number(selectedOrder.discountAmount || 0) > 0 && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                        <span>Discount Applied:</span>
                        <span className="font-mono font-bold">
                          -${(Number(selectedOrder.discountAmount)).toFixed(2)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between">
                      <span>Shipping Fee:</span>
                      <span className="font-mono text-gray-900 dark:text-stone-100">
                        ${(Number(selectedOrder.shippingCost || 0)).toFixed(2)}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span>Sales Tax:</span>
                      <span className="font-mono text-gray-900 dark:text-stone-100">
                        ${(Number(selectedOrder.tax || 0)).toFixed(2)}
                      </span>
                    </div>

                    <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-stone-700 text-sm font-black text-gray-900 dark:text-stone-100">
                      <span>Total Paid:</span>
                      <span className="font-mono text-base text-amber-600 dark:text-amber-400">
                        ${(Number(selectedOrder.total || 0)).toFixed(2)}
                      </span>
                    </div>

                    {selectedOrder.paymentIntentId && (
                      <div className="flex items-center justify-between text-[10px] text-gray-400 dark:text-stone-500 pt-1 font-mono">
                        <span>Payment Reference:</span>
                        <span className="truncate max-w-[200px]">{selectedOrder.paymentIntentId}</span>
                      </div>
                    )}
                  </div>

                  {/* Manual Dispatch Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-gray-200/60 dark:border-stone-750">
                    <button
                      type="button"
                      onClick={handleSendManualTrackingEmail}
                      disabled={isSendingManualEmail}
                      className="px-3.5 py-2 rounded-xl bg-gray-200 dark:bg-stone-750 hover:bg-gray-300 dark:hover:bg-stone-700 text-gray-800 dark:text-stone-200 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send size={12} />
                      <span>{isSendingManualEmail ? 'Sending...' : 'Dispatch Tracking Email Now'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResendReceipt}
                      disabled={isSendingReceipt}
                      className="px-3.5 py-2 rounded-xl bg-gray-200 dark:bg-stone-750 hover:bg-gray-300 dark:hover:bg-stone-700 text-gray-800 dark:text-stone-200 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <FileText size={12} />
                      <span>{isSendingReceipt ? 'Sending Receipt...' : 'Resend Order Receipt Email'}</span>
                    </button>
                  </div>

                  {manualEmailResult && (
                    <div className={cn(
                      "p-2.5 rounded-xl text-xs flex items-center gap-2",
                      manualEmailResult.success ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                    )}>
                      {manualEmailResult.success ? <CheckCircle2 size={14} className="text-emerald-500" /> : <AlertCircle size={14} className="text-rose-500" />}
                      <span>{manualEmailResult.message}</span>
                    </div>
                  )}

                  {receiptResult && (
                    <div className={cn(
                      "p-2.5 rounded-xl text-xs flex items-center gap-2",
                      receiptResult.success ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"
                    )}>
                      {receiptResult.success ? <CheckCircle2 size={14} className="text-emerald-500" /> : <AlertCircle size={14} className="text-rose-500" />}
                      <span>{receiptResult.message}</span>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CANCEL ORDER CONFIRMATION MODAL */}
      <AnimatePresence>
        {cancelModalOrder && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 border border-gray-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Ban size={20} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-lg text-gray-900 dark:text-stone-100">
                      Cancel Order #{cancelModalOrder.id.slice(0, 8).toUpperCase()}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-stone-400">
                      {cancelModalOrder.shipping?.name || (cancelModalOrder.shipping as any)?.fullName || 'Customer'} • ${(Number(cancelModalOrder.total) || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelModalOrder(null)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleConfirmCancelOrder} className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700 dark:text-stone-300 block">
                    Cancellation Reason (shown on order record &amp; Discord alert)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Customer requested cancellation before printing, out of stock, or test order..."
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl p-3 text-xs text-gray-900 dark:text-stone-100 focus:outline-none focus:border-rose-500 resize-none"
                  />
                </div>

                {cancelModalOrder.paymentIntentId?.startsWith('pi_') && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50 dark:bg-stone-850 border border-gray-200 dark:border-stone-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={cancelIssueRefund}
                      onChange={(e) => setCancelIssueRefund(e.target.checked)}
                      className="mt-0.5 rounded border-gray-300 text-rose-600 focus:ring-rose-500"
                    />
                    <div>
                      <span className="font-bold text-gray-900 dark:text-stone-100 block">
                        Issue automatic full Stripe card refund (${(Number(cancelModalOrder.total) || 0).toFixed(2)})
                      </span>
                      <span className="text-[11px] text-gray-500 dark:text-stone-400">
                        Also attempts to cancel unfulfilled orders with Printful / Printify / Gelato if applicable.
                      </span>
                    </div>
                  </label>
                )}

                <label className="flex items-center gap-2.5 cursor-pointer select-none text-gray-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={cancelNotifyCustomer}
                    onChange={(e) => setCancelNotifyCustomer(e.target.checked)}
                    className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-semibold">Send cancellation confirmation email to customer</span>
                </label>

                {cancelModalError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{cancelModalError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCancelModalOrder(null)}
                    disabled={isCancellingOrder}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-stone-700 text-gray-700 dark:text-stone-300 font-bold hover:bg-gray-50 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    Keep Order
                  </button>
                  <button
                    type="submit"
                    disabled={isCancellingOrder}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isCancellingOrder ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Cancelling...</span>
                      </>
                    ) : (
                      <>
                        <Ban size={14} />
                        <span>Confirm Cancel Order</span>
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
