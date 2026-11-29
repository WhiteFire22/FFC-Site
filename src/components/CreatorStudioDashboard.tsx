import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Palette, 
  DollarSign, 
  Sparkles, 
  Package, 
  Clock, 
  CheckCircle2, 
  ArrowUpRight, 
  TrendingUp, 
  Send, 
  Upload, 
  Image as ImageIcon, 
  CreditCard, 
  AlertCircle, 
  Loader2, 
  HelpCircle,
  ShoppingBag,
  Share2,
  Tag,
  Check
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { RoyaltyRecord, DesignPitch } from '../types';
import { loadDesignerRoyalties, submitDesignPitch } from '../lib/royalty';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';

export default function CreatorStudioDashboard({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const { user, profile, payoutToStoreCredit } = useFirebase();

  const [loading, setLoading] = useState(true);
  const [royalties, setRoyalties] = useState<RoyaltyRecord[]>([]);
  const [assignedProducts, setAssignedProducts] = useState<any[]>([]);
  const [creatorProfile, setCreatorProfile] = useState<any>(null);

  // Payout Settings State
  const [payoutMethod, setPayoutMethod] = useState<'paypal' | 'venmo' | 'bank' | 'store_credit'>('paypal');
  const [payoutHandle, setPayoutHandle] = useState('');
  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutSavedMsg, setPayoutSavedMsg] = useState(false);
  const [claimingCreditId, setClaimingCreditId] = useState<string | null>(null);

  // Pitch New Idea Form State
  const [showPitchModal, setShowPitchModal] = useState(false);
  const [pitchTitle, setPitchTitle] = useState('');
  const [pitchDescription, setPitchDescription] = useState('');
  const [pitchCategory, setPitchCategory] = useState('Hoodie');
  const [pitchRoyaltyRate, setPitchRoyaltyRate] = useState('20');
  const [pitchImageUrl, setPitchImageUrl] = useState('');
  const [pitchSubmitting, setPitchSubmitting] = useState(false);
  const [pitchSuccess, setPitchSuccess] = useState(false);

  // Filter for Royalties Ledger
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'paid'>('all');

  useEffect(() => {
    async function loadCreatorData() {
      if (!user) return;
      setLoading(true);
      try {
        const userEmail = (user.email || '').toLowerCase().trim();

        // 1. Load Royalties
        const records = await loadDesignerRoyalties(user.uid, userEmail);
        setRoyalties(records);

        // 2. Load Designer Profile & Payout info
        const creatorKey = (userEmail || user.uid).replace(/[^a-zA-Z0-9_-]/g, '_');
        const profRef = doc(db, 'designer_profiles', creatorKey);
        const profSnap = await getDoc(profRef);
        if (profSnap.exists()) {
          const pData = profSnap.data();
          setCreatorProfile(pData);
          if (pData.payoutMethod) setPayoutMethod(pData.payoutMethod);
          if (pData.payoutHandle) setPayoutHandle(pData.payoutHandle);
        }

        // 3. Query all product_meta where designerEmail matches or designerId matches
        const qMeta = query(
          collection(db, 'product_meta'),
          where('designerEmail', '==', userEmail)
        );
        const metaSnap = await getDocs(qMeta);
        const prods: any[] = [];
        metaSnap.forEach(d => {
          prods.push({ id: d.id, ...d.data() });
        });
        setAssignedProducts(prods);

      } catch (err) {
        console.error("Error loading creator studio:", err);
      } finally {
        setLoading(false);
      }
    }

    loadCreatorData();
  }, [user]);

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !payoutHandle.trim()) return;
    setSavingPayout(true);
    try {
      const userEmail = (user.email || '').toLowerCase().trim();
      const creatorKey = (userEmail || user.uid).replace(/[^a-zA-Z0-9_-]/g, '_');
      const profRef = doc(db, 'designer_profiles', creatorKey);
      await setDoc(profRef, {
        designerId: user.uid,
        designerEmail: userEmail,
        designerName: profile?.displayName || user.displayName || 'Co-Designer',
        payoutMethod,
        payoutHandle: payoutHandle.trim(),
        updatedAt: new Date().toISOString()
      }, { merge: true });
      setPayoutSavedMsg(true);
      setTimeout(() => setPayoutSavedMsg(false), 3000);
    } catch (err) {
      console.error("Failed to save payout info:", err);
    } finally {
      setSavingPayout(false);
    }
  };

  const handlePitchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !pitchTitle.trim() || !pitchDescription.trim()) return;
    setPitchSubmitting(true);
    try {
      await submitDesignPitch({
        userId: user.uid,
        userName: profile?.displayName || user.displayName || 'Guild Creator',
        userEmail: user.email || '',
        title: pitchTitle.trim(),
        description: pitchDescription.trim(),
        targetCategory: pitchCategory,
        proposedRoyaltyRate: Number(pitchRoyaltyRate) || 20,
        imageUrl: pitchImageUrl.trim() || undefined
      });
      setPitchSuccess(true);
      setTimeout(() => {
        setPitchSuccess(false);
        setShowPitchModal(false);
        setPitchTitle('');
        setPitchDescription('');
        setPitchImageUrl('');
      }, 2000);
    } catch (err) {
      console.error("Failed to submit pitch:", err);
    } finally {
      setPitchSubmitting(false);
    }
  };

  // Aggregated Stats
  const totalEarned = royalties.reduce((sum, r) => sum + (r.royaltyAmount || 0), 0);
  const pendingBalance = royalties
    .filter(r => r.status === 'pending' || r.status === 'approved')
    .reduce((sum, r) => sum + (r.royaltyAmount || 0), 0);
  const paidBalance = royalties
    .filter(r => r.status === 'paid')
    .reduce((sum, r) => sum + (r.royaltyAmount || 0), 0);
  const totalUnitsSold = royalties.reduce((sum, r) => sum + (r.quantity || 1), 0);

  const filteredRoyalties = royalties.filter(r => {
    if (statusFilter === 'all') return true;
    return r.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Hero Creator Header */}
      <div className="bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-teal-500/10 border border-amber-300/40 rounded-3xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20 shrink-0">
              <Palette size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-heading font-black text-2xl text-gray-900">
                  Co-Designer & Creator Studio
                </h2>
                <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  Profit-Share Active
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-1 max-w-xl leading-relaxed">
                Welcome to the Artisan Guild. When someone purchases custom gear you helped design, you automatically earn a kickback cut of the net profits.
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowPitchModal(true)}
            className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-2xl transition-all shadow-md shadow-amber-500/20 cursor-pointer flex items-center gap-2 shrink-0"
          >
            <Sparkles size={16} className="animate-pulse" />
            <span>Pitch a New Design</span>
          </button>
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-500">Lifetime Royalties</span>
            <DollarSign size={16} className="text-emerald-500" />
          </div>
          <p className="font-heading font-black text-2xl text-gray-900">
            ${totalEarned.toFixed(2)}
          </p>
          <p className="text-[10px] text-gray-400 mt-1">
            Across {totalUnitsSold} gear units sold
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-amber-200/80 bg-amber-500/5 shadow-xs">
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider">Pending Payout</span>
            <Clock size={16} />
          </div>
          <p className="font-heading font-black text-2xl text-amber-600">
            ${pendingBalance.toFixed(2)}
          </p>
          <p className="text-[10px] text-amber-700/80 mt-1">
            Ready for next payout cycle
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-500">Disbursed Payouts</span>
            <CheckCircle2 size={16} className="text-teal-500" />
          </div>
          <p className="font-heading font-black text-2xl text-gray-900">
            ${paidBalance.toFixed(2)}
          </p>
          <p className="text-[10px] text-gray-400 mt-1">
            Transferred to your payout handle
          </p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-500">Assigned Designs</span>
            <ShoppingBag size={16} className="text-purple-500" />
          </div>
          <p className="font-heading font-black text-2xl text-gray-900">
            {assignedProducts.length}
          </p>
          <p className="text-[10px] text-gray-400 mt-1">
            Active in catalog store
          </p>
        </div>
      </div>

      {/* Main Layout: Products & Payout Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: My Assigned Designs & Ledger */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Co-Designs Grid */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-heading font-black text-lg text-gray-900 flex items-center gap-2">
                  <Palette size={18} className="text-amber-500" />
                  Your Active Co-Designed Gear
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Products currently assigned to you with profit kickbacks enabled.
                </p>
              </div>
            </div>

            {assignedProducts.length === 0 ? (
              <div className="p-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <Palette size={32} className="text-gray-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-gray-600">No Catalog Gear Assigned Yet</p>
                <p className="text-[11px] text-gray-400 mt-1 max-w-sm mx-auto">
                  Submit a design pitch above or contact the Forge Guild Master to have custom artwork assigned to your account.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {assignedProducts.map(prod => (
                  <div key={prod.id} className="p-4 rounded-2xl border border-gray-100 bg-slate-50/50 flex items-start gap-3">
                    <div className="w-16 h-16 rounded-xl bg-white border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center relative shadow-2xs">
                      {(prod.thumbnail_url || prod.thumbnailUrl || prod.imageUrl) ? (
                        <img 
                          src={prod.thumbnail_url || prod.thumbnailUrl || prod.imageUrl} 
                          alt={prod.customName || prod.productName || 'Product'} 
                          className="w-full h-full object-cover" 
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <ShoppingBag size={24} className="text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-xs text-gray-900 truncate">
                        {prod.customName || prod.productName || `Product #${prod.productId}`}
                      </h4>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-black px-2 py-0.5 rounded-md">
                          {prod.royaltyRate || 15}% {prod.royaltyType === 'flat' ? 'Flat Fee' : 'Profit Split'}
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-500 mt-1.5">
                        Base Cost: ${(prod.baseCost || 12).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sales & Royalties Ledger Table */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="font-heading font-black text-lg text-gray-900 flex items-center gap-2">
                  <TrendingUp size={18} className="text-emerald-500" />
                  Kickback Sales Ledger
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Detailed real-time breakdown of every purchase containing your co-designs.
                </p>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl shrink-0">
                {(['all', 'pending', 'approved', 'paid'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`px-2.5 py-1 text-[10px] font-black rounded-lg uppercase tracking-wider transition-all cursor-pointer ${
                      statusFilter === tab
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-gray-400">
                <Loader2 size={24} className="animate-spin mx-auto mb-2 text-amber-500" />
                <p className="text-xs">Loading sales records...</p>
              </div>
            ) : filteredRoyalties.length === 0 ? (
              <div className="py-10 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <ShoppingBag size={28} className="text-gray-300 mx-auto mb-1.5" />
                <p className="text-xs font-bold text-gray-600">No Sales in Selected Status</p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  When customers purchase your co-designs, transactions appear here automatically.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                      <th className="pb-3">Product / Order</th>
                      <th className="pb-3">Qty</th>
                      <th className="pb-3">Sale Price</th>
                      <th className="pb-3">Your Kickback</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 text-right">Option</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredRoyalties.map((rec, idx) => (
                      <tr key={rec.id || idx} className="hover:bg-gray-50/60 transition-colors">
                        <td className="py-3.5 pr-2">
                          <p className="font-bold text-gray-900 truncate max-w-[180px]">
                            {rec.productName}
                          </p>
                          <span className="text-[10px] text-gray-400 font-mono">
                            Order #{rec.orderId?.slice(0, 8)} • {rec.createdAt ? new Date(rec.createdAt.seconds ? rec.createdAt.seconds * 1000 : rec.createdAt).toLocaleDateString() : 'Recent'}
                          </span>
                        </td>
                        <td className="py-3.5 text-gray-700 font-bold">
                          {rec.quantity}x
                        </td>
                        <td className="py-3.5 text-gray-700">
                          ${(rec.unitPrice * rec.quantity).toFixed(2)}
                        </td>
                        <td className="py-3.5">
                          <span className="font-black text-emerald-600">
                            +${rec.royaltyAmount.toFixed(2)}
                          </span>
                          <span className="block text-[9px] text-gray-400">
                            {rec.royaltyRate}% split
                          </span>
                        </td>
                        <td className="py-3.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            rec.status === 'paid'
                              ? 'bg-teal-100 text-teal-800'
                              : rec.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {rec.status}
                          </span>
                          {rec.payoutMethod && (
                            <span className="block text-[9px] text-gray-400 mt-0.5">
                              via {rec.payoutMethod}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 text-right">
                          {rec.status !== 'paid' && rec.id && (
                            <button
                              type="button"
                              disabled={claimingCreditId === rec.id}
                              onClick={async () => {
                                if (!rec.id) return;
                                setClaimingCreditId(rec.id);
                                const res = await payoutToStoreCredit(rec.id, rec.royaltyAmount);
                                setClaimingCreditId(null);
                                if (res.success) {
                                  setRoyalties(prev => prev.map(r => r.id === rec.id ? { ...r, status: 'paid', payoutMethod: 'Instore Credit' } : r));
                                }
                              }}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/60 text-[10px] font-bold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                              title="Instantly convert this kickback to Store Forge Embers to shop on the store"
                            >
                              {claimingCreditId === rec.id ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <Sparkles size={11} className="text-amber-600" />
                              )}
                              <span>Store Credit (Embers)</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Col: Payout Destination Settings */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-3">
              <CreditCard size={20} />
            </div>
            <h3 className="font-heading font-black text-base text-gray-900">
              Payout Destination
            </h3>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              Configure where you would like your co-designer profit splits transferred when disbursements are approved.
            </p>

            {payoutSavedMsg && (
              <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs flex items-center gap-2">
                <Check size={14} />
                <span>Payout preferences saved successfully!</span>
              </div>
            )}

            <form onSubmit={handleSavePayout} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'paypal', label: 'PayPal' },
                    { id: 'venmo', label: 'Venmo' },
                    { id: 'bank', label: 'Direct ACH' },
                    { id: 'store_credit', label: 'Instore Credit' },
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPayoutMethod(m.id as any);
                        if (m.id === 'store_credit' && !payoutHandle) {
                          setPayoutHandle(user?.email || 'Account Credit');
                        }
                      }}
                      className={`py-2 px-1 text-center text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        payoutMethod === m.id
                          ? 'border-amber-500 bg-amber-500/10 text-amber-900 font-black'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                  {payoutMethod === 'paypal' ? 'PayPal Email Address' :
                   payoutMethod === 'venmo' ? 'Venmo @Username' :
                   payoutMethod === 'store_credit' ? 'Instore Credit Recipient Account' :
                   'Bank Routing & Account'}
                </label>
                <input
                  type="text"
                  placeholder={
                    payoutMethod === 'paypal' ? 'creator@gmail.com' :
                    payoutMethod === 'venmo' ? '@guild-creator' :
                    payoutMethod === 'store_credit' ? (user?.email || 'my-account@gmail.com') :
                    'Routing: 123456789 | Acc: 987654321'
                  }
                  value={payoutHandle}
                  onChange={e => setPayoutHandle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-brand-primary"
                  required
                />
                {payoutMethod === 'store_credit' && (
                  <p className="text-[10px] text-amber-700 mt-1 leading-tight">
                    ✨ Instore Credit is credited directly as <strong>Forge Embers</strong> (100 Embers = $1.00) to spend on any gear across Fantasy Forge Creations.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={savingPayout || !payoutHandle.trim()}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                {savingPayout ? <Loader2 size={14} className="animate-spin" /> : 'Save Payout Info'}
              </button>
            </form>
          </div>

          {/* Guidelines Box */}
          <div className="bg-amber-50/60 rounded-3xl border border-amber-200/60 p-5 text-xs text-amber-950 space-y-2">
            <h4 className="font-heading font-black text-amber-900 flex items-center gap-1.5 text-xs">
              <HelpCircle size={14} className="text-amber-600" />
              Artisan Profit-Sharing Rules
            </h4>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-900/80 leading-relaxed">
              <li>Profit kickback is calculated per item sold: <code>(Price - Base Cost) × Rate</code>.</li>
              <li>Royalties become eligible for disbursement after the standard 14-day customer return window.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Pitch New Idea Modal */}
      <AnimatePresence>
        {showPitchModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100 relative"
            >
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-gray-100">
                <div>
                  <h3 className="font-heading font-black text-xl text-gray-900 flex items-center gap-2">
                    <Sparkles size={20} className="text-amber-500" />
                    Pitch a Co-Design Idea
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Submit artwork concepts or themes to forge into official merchandise.
                  </p>
                </div>
                <button
                  onClick={() => setShowPitchModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {pitchSuccess ? (
                <div className="py-8 text-center space-y-3">
                  <CheckCircle2 size={48} className="text-emerald-500 mx-auto animate-bounce" />
                  <h4 className="font-heading font-black text-lg text-gray-900">Pitch Submitted to the Guild!</h4>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    The Forge Masters will review your design idea. You'll receive a kickback assignment once approved.
                  </p>
                </div>
              ) : (
                <form onSubmit={handlePitchSubmit} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Design Concept Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Arcane Dragon Knight Heavy Hoodie"
                      value={pitchTitle}
                      onChange={e => setPitchTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                        Category
                      </label>
                      <select
                        value={pitchCategory}
                        onChange={e => setPitchCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      >
                        <option value="Hoodie">Heavy Hoodie</option>
                        <option value="Tee">Adventure T-Shirt</option>
                        <option value="Tote">Bag of Holding Tote</option>
                        <option value="Mug">Campfire Mug</option>
                        <option value="Cap">Ranger Cap</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                        Proposed Profit Cut (%)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="50"
                        value={pitchRoyaltyRate}
                        onChange={e => setPitchRoyaltyRate(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Concept Description & Artwork Details
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Describe the typography, character theme, color palettes, or background runes..."
                      value={pitchDescription}
                      onChange={e => setPitchDescription(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Inspiration Image URL (Optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={pitchImageUrl}
                      onChange={e => setPitchImageUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-mono text-[11px]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => setShowPitchModal(false)}
                      className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={pitchSubmitting}
                      className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                    >
                      {pitchSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                      <span>Submit Pitch</span>
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
