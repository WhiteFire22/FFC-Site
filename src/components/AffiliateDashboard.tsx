import React, { useState, useEffect } from 'react';
import { useFirebase } from './FirebaseProvider';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, setDoc, orderBy } from 'firebase/firestore';
import { 
  Share2, 
  Copy, 
  Check, 
  DollarSign, 
  TrendingUp, 
  MousePointer, 
  ShoppingBag, 
  Wallet, 
  ArrowRight, 
  Sparkles, 
  ShieldCheck, 
  Clock, 
  ChevronRight, 
  ExternalLink,
  Facebook,
  Twitter,
  Mail,
  Send,
  Award,
  Users,
  Edit2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  BarChart3,
  Sliders,
  Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import AffiliateInviteModal from './AffiliateInviteModal';
import CustomizeTrackingUrlModal, { type CustomizeTrackingUrlData } from './CustomizeTrackingUrlModal';
import AffiliateLandingCustomizer from './AffiliateLandingCustomizer';
import { Product, AffiliateLandingTemplate } from '../types';

interface AffiliateData {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  code: string;
  commissionRate: number;
  totalClicks: number;
  totalConversions: number;
  totalEarnings: number;
  unpaidBalance: number;
  paidBalance: number;
  payoutInfo: string;
  status: 'active' | 'pending' | 'suspended';
  createdAt: string;
  customTrackingUrl?: string;
  targetLandingPath?: string;
  paramType?: 'ref' | 'aff';
  customUrlParams?: string;
  landingPageTemplate?: AffiliateLandingTemplate;
  landingHeadline?: string;
  landingBio?: string;
  landingMotto?: string;
  featuredProductIds?: (string | number)[];
}

interface ReferralRecord {
  id: string;
  affiliateCode: string;
  orderId: string;
  orderTotal: number;
  subtotal: number;
  commissionAmount: number;
  customerEmail: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  createdAt: string;
}

export default function AffiliateDashboard({ 
  onNavigate,
  liveProducts = []
}: { 
  onNavigate?: (view: string) => void;
  liveProducts?: Product[];
}) {
  const { user, profile, signIn } = useFirebase();

  const [affiliate, setAffiliate] = useState<AffiliateData | null>(null);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Registration Form States
  const [desiredCode, setDesiredCode] = useState('');
  const [payoutInfo, setPayoutInfo] = useState('');
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Copy State
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Edit Payout Modal
  const [editingPayout, setEditingPayout] = useState(false);
  const [newPayoutInfo, setNewPayoutInfo] = useState('');
  const [savingPayout, setSavingPayout] = useState(false);

  // Promo Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'referrals' | 'marketing' | 'landing'>('overview');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCustomizeUrlModal, setShowCustomizeUrlModal] = useState(false);

  const domain = window.location.origin;
  const defaultAffiliateLink = affiliate ? `${domain}/?ref=${affiliate.code}` : '';
  const affiliateLink = (affiliate?.customTrackingUrl && affiliate.customTrackingUrl.trim()) 
    ? affiliate.customTrackingUrl.trim() 
    : defaultAffiliateLink;

  // Save Customized Tracking URL
  const handleSaveCustomTrackingUrl = async (data: CustomizeTrackingUrlData) => {
    if (!affiliate) return;
    try {
      await updateDoc(doc(db, 'affiliates', affiliate.id), {
        customTrackingUrl: data.customTrackingUrl,
        targetLandingPath: data.targetLandingPath,
        paramType: data.paramType,
        customUrlParams: data.customUrlParams
      });

      setAffiliate(prev => prev ? {
        ...prev,
        customTrackingUrl: data.customTrackingUrl,
        targetLandingPath: data.targetLandingPath,
        paramType: data.paramType,
        customUrlParams: data.customUrlParams
      } : null);
    } catch (err) {
      console.error("Failed to update custom tracking URL:", err);
      throw err;
    }
  };

  // Fetch Affiliate Data for Logged in user
  const fetchAffiliateData = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Find affiliate doc by userId
      const q = query(collection(db, 'affiliates'), where('userId', '==', user.uid));
      const snap = await getDocs(q);

      if (!snap.empty) {
        const affDoc = snap.docs[0];
        const data = { id: affDoc.id, ...affDoc.data() } as AffiliateData;
        setAffiliate(data);
        setNewPayoutInfo(data.payoutInfo || '');

        // Fetch referrals for this affiliate code
        try {
          const qRef = query(collection(db, 'affiliate_referrals'), where('affiliateCode', '==', data.code));
          const refSnap = await getDocs(qRef);
          const fetchedReferrals: ReferralRecord[] = refSnap.docs.map(d => ({
            id: d.id,
            ...d.data()
          } as ReferralRecord));

          // Sort by date descending
          fetchedReferrals.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setReferrals(fetchedReferrals);
        } catch (err) {
          console.warn("Could not fetch referrals list:", err);
        }
      } else {
        setAffiliate(null);
        // Pre-fill default desired code from name/email
        const baseName = (user.displayName || user.email?.split('@')[0] || 'PROMO')
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 10);
        setDesiredCode(baseName + '10');
      }
    } catch (err) {
      console.error("Error loading affiliate dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAffiliateData();
  }, [user]);

  // Register New Affiliate
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setRegisterError(null);
    const cleanCode = desiredCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');

    if (cleanCode.length < 3) {
      setRegisterError("Referral code must be at least 3 alphanumeric characters.");
      return;
    }

    setRegistering(true);
    try {
      // Check if code is taken
      const checkQ = query(collection(db, 'affiliates'), where('code', '==', cleanCode));
      const checkSnap = await getDocs(checkQ);

      if (!checkSnap.empty) {
        setRegisterError(`The referral code "${cleanCode}" is already taken by another promoter. Please choose a different code.`);
        setRegistering(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const urlRate = parseFloat(params.get('rate') || '0.10');
      const commissionRate = (!isNaN(urlRate) && urlRate > 0 && urlRate <= 0.5) ? urlRate : 0.10;

      const newAffiliateDoc = {
        userId: user.uid,
        userName: user.displayName || user.email?.split('@')[0] || 'Promoter',
        userEmail: user.email || '',
        code: cleanCode,
        commissionRate,
        totalClicks: 0,
        totalConversions: 0,
        totalEarnings: 0,
        unpaidBalance: 0,
        paidBalance: 0,
        payoutInfo: payoutInfo.trim() || user.email || '',
        status: 'active',
        createdAt: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, 'affiliates'), newAffiliateDoc);
      setAffiliate({ id: docRef.id, ...newAffiliateDoc } as AffiliateData);
    } catch (err: any) {
      console.error("Failed to register affiliate:", err);
      setRegisterError(err.message || "An error occurred during registration. Please try again.");
    } finally {
      setRegistering(false);
    }
  };

  // Update Payout Method
  const handleSavePayoutInfo = async () => {
    if (!affiliate) return;
    setSavingPayout(true);
    try {
      await updateDoc(doc(db, 'affiliates', affiliate.id), {
        payoutInfo: newPayoutInfo.trim()
      });
      setAffiliate(prev => prev ? { ...prev, payoutInfo: newPayoutInfo.trim() } : null);
      setEditingPayout(false);
    } catch (err) {
      console.error("Failed to update payout info:", err);
    } finally {
      setSavingPayout(false);
    }
  };

  const handleCopyLink = () => {
    if (!affiliateLink) return;
    navigator.clipboard.writeText(affiliateLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyCode = () => {
    if (!affiliate) return;
    navigator.clipboard.writeText(affiliate.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  if (!user) {
    return (
      <div className="pt-32 pb-20 px-4 max-w-2xl mx-auto text-center">
        <div className="bg-white p-10 md:p-14 rounded-[40px] border border-gray-100 shadow-sm">
          <div className="w-20 h-20 bg-brand-primary/10 text-brand-primary rounded-3xl flex items-center justify-center mx-auto mb-6">
            <Share2 size={40} />
          </div>
          <h2 className="text-3xl font-heading font-black mb-3">Affiliate & Promoter Portal</h2>
          <p className="text-gray-500 mb-8 max-w-md mx-auto text-sm leading-relaxed">
            Promote custom apparel and gear to your community! Earn <strong>10%+ commission</strong> on every sale generated through your unique tracking link.
          </p>
          <button
            onClick={signIn}
            className="w-full sm:w-auto px-8 py-4 bg-brand-primary hover:bg-brand-primary/95 text-white font-bold rounded-2xl text-base shadow-lg shadow-brand-primary/20 cursor-pointer transition-all hover:scale-[1.02]"
          >
            Sign In to Join Affiliate Program
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="pt-32 pb-20 px-4 max-w-4xl mx-auto text-center">
        <div className="bg-white p-16 rounded-[40px] border border-gray-100 shadow-sm flex flex-col items-center justify-center gap-4">
          <div className="w-10 h-10 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-400 font-medium text-sm">Loading affiliate dashboard...</p>
        </div>
      </div>
    );
  }

  // If user is not yet an affiliate, show registration card
  if (!affiliate) {
    return (
      <div className="pt-32 pb-20 px-4 max-w-3xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 md:p-12 rounded-[40px] border border-gray-100 shadow-sm text-left"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0">
              <Award size={28} />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 font-mono">OFFICIAL PROMOTER NETWORK</span>
              <h1 className="text-3xl font-heading font-black text-gray-900">Become an Affiliate Partner</h1>
            </div>
          </div>

          <p className="text-gray-600 text-sm leading-relaxed mb-8">
            Turn your recommendation into recurring commissions! Share custom gear links with your audience, friends, or guild members and earn <strong>10% commission</strong> on every valid order.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-center">
              <div className="text-2xl font-black text-brand-primary mb-1">10%</div>
              <div className="text-xs font-bold text-gray-700">Standard Commission</div>
              <div className="text-[10px] text-gray-400 mt-0.5">Paid on order subtotals</div>
            </div>
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-center">
              <div className="text-2xl font-black text-emerald-600 mb-1">30 Days</div>
              <div className="text-xs font-bold text-gray-700">Tracking Duration</div>
              <div className="text-[10px] text-gray-400 mt-0.5">Cookies persist for 30 days</div>
            </div>
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-center">
              <div className="text-2xl font-black text-amber-600 mb-1">Real-Time</div>
              <div className="text-xs font-bold text-gray-700">Live Dashboard</div>
              <div className="text-[10px] text-gray-400 mt-0.5">Instant click & sale stats</div>
            </div>
          </div>

          <form onSubmit={handleRegister} className="space-y-6 pt-4 border-t border-gray-100">
            {registerError && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-bold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{registerError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-gray-500 mb-2">
                Choose Your Unique Referral Code
              </label>
              <div className="relative">
                <input 
                  type="text" 
                  required
                  value={desiredCode}
                  onChange={(e) => setDesiredCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="e.g. SARAH10 or CREW2026"
                  className="w-full p-4 pl-4 pr-32 bg-gray-50 border border-gray-200 rounded-2xl text-base font-black font-mono uppercase focus:outline-none focus:border-brand-primary focus:bg-white transition-all"
                  maxLength={16}
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400 font-mono">
                  ?ref={desiredCode || 'CODE'}
                </div>
              </div>
              <p className="text-[11px] text-gray-400 mt-1.5">
                This code will form your shareable URL: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">{domain}/?ref={desiredCode || 'YOUR_CODE'}</code>
              </p>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-gray-500 mb-2">
                Payout Contact / Paypal Email
              </label>
              <input 
                type="text" 
                required
                value={payoutInfo}
                onChange={(e) => setPayoutInfo(e.target.value)}
                placeholder="e.g. paypal@example.com or Venmo @handle"
                className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:outline-none focus:border-brand-primary focus:bg-white transition-all"
              />
              <p className="text-[11px] text-gray-400 mt-1.5">
                Where we should send your earned commissions when paid out.
              </p>
            </div>

            <button
              type="submit"
              disabled={registering}
              className="w-full py-4 bg-brand-primary hover:bg-brand-primary/95 text-white font-black text-base rounded-2xl shadow-lg shadow-brand-primary/20 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {registering ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Creating Promoter Account...</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Activate Affiliate Link & Dashboard</span>
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const conversionRate = affiliate.totalClicks > 0 
    ? ((affiliate.totalConversions / affiliate.totalClicks) * 100).toFixed(1) 
    : '0.0';

  return (
    <div className="pt-28 pb-20 px-4 max-w-6xl mx-auto text-left">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-gray-900 via-gray-850 to-brand-primary/80 text-white p-8 md:p-10 rounded-[36px] shadow-lg mb-8 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest text-brand-primary mb-3">
              <Award size={12} />
              <span>Official Promoter Network</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-heading font-black tracking-tight mb-2">
              Welcome, {affiliate.userName}
            </h1>
            <p className="text-gray-300 text-sm max-w-md">
              Track your referral link clicks, conversion history, and earned commissions in real time.
            </p>
          </div>

          {/* Quick Copy Link Box & Invite Button */}
          <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <a
              href={`/join/${affiliate.code}`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-3 bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/30 rounded-2xl text-xs font-black transition-all flex items-center justify-center gap-1.5 shadow-sm"
              title="Open your public personalized landing page in new tab"
            >
              <Eye size={15} />
              <span>View Landing Page</span>
            </a>

            <button
              onClick={() => setShowInviteModal(true)}
              className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-2xl transition-all shadow-lg shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-2 shrink-0 active:scale-95"
            >
              <Send size={15} />
              <span>Invite Promoters / Friends</span>
            </button>

            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/15 w-full md:w-auto shrink-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-300 block">Your Shareable Link</span>
                {affiliate.customTrackingUrl && (
                  <span className="px-2 py-0.5 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-[9px] font-black uppercase">
                    Custom URL
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 bg-black/40 p-2 rounded-xl border border-white/10">
                <span className="text-xs font-mono font-bold text-brand-primary px-2 truncate max-w-[200px]" title={affiliateLink}>
                  {affiliateLink}
                </span>
                <button
                  onClick={() => setShowCustomizeUrlModal(true)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1 bg-white/15 hover:bg-white/25 text-white"
                  title="Customize Full Tracking URL"
                >
                  <Sliders size={13} />
                  <span className="hidden sm:inline">Customize</span>
                </button>
                <button
                  onClick={handleCopyLink}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer shrink-0 flex items-center gap-1",
                    copiedLink 
                      ? "bg-emerald-500 text-white" 
                      : "bg-white text-gray-900 hover:bg-gray-100"
                  )}
                >
                  {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedLink ? "Copied!" : "Copy"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 p-1 bg-gray-100 rounded-2xl w-fit">
        <button
          onClick={() => setActiveTab('overview')}
          className={cn(
            "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2",
            activeTab === 'overview' 
              ? "bg-white text-brand-primary shadow-sm" 
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          <BarChart3 size={15} />
          <span>Overview</span>
        </button>
        <button
          onClick={() => setActiveTab('landing')}
          className={cn(
            "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2",
            activeTab === 'landing' 
              ? "bg-white text-brand-primary shadow-sm" 
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          <Sparkles size={15} />
          <span>My Landing Page</span>
        </button>
        <button
          onClick={() => setActiveTab('referrals')}
          className={cn(
            "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2",
            activeTab === 'referrals' 
              ? "bg-white text-brand-primary shadow-sm" 
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          <ShoppingBag size={15} />
          <span>Conversions ({referrals.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('marketing')}
          className={cn(
            "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2",
            activeTab === 'marketing' 
              ? "bg-white text-brand-primary shadow-sm" 
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          <Share2 size={15} />
          <span>Promoter Tools</span>
        </button>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Key Metrics Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-black uppercase tracking-wider text-gray-400">Total Clicks</span>
                <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                  <MousePointer size={16} />
                </div>
              </div>
              <div className="text-3xl font-heading font-black text-gray-900">{affiliate.totalClicks}</div>
              <span className="text-[10px] text-gray-400 mt-1 block">Unique link visits</span>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-black uppercase tracking-wider text-gray-400">Conversions</span>
                <div className="w-8 h-8 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                  <ShoppingBag size={16} />
                </div>
              </div>
              <div className="text-3xl font-heading font-black text-gray-900">{affiliate.totalConversions}</div>
              <span className="text-[10px] text-emerald-600 font-bold mt-1 block">{conversionRate}% conv. rate</span>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-black uppercase tracking-wider text-gray-400">Unpaid Balance</span>
                <div className="w-8 h-8 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
                  <Wallet size={16} />
                </div>
              </div>
              <div className="text-3xl font-heading font-black text-amber-600">${(affiliate.unpaidBalance || 0).toFixed(2)}</div>
              <span className="text-[10px] text-gray-400 mt-1 block">Pending next payout</span>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-black uppercase tracking-wider text-gray-400">Total Earnings</span>
                <div className="w-8 h-8 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center">
                  <DollarSign size={16} />
                </div>
              </div>
              <div className="text-3xl font-heading font-black text-purple-600">${(affiliate.totalEarnings || 0).toFixed(2)}</div>
              <span className="text-[10px] text-gray-400 mt-1 block">Lifetime commission</span>
            </div>
          </div>

          {/* Share Tools & Payout Method Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Share link block */}
            <div className="bg-white p-6 md:p-8 rounded-[32px] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-heading font-black text-gray-900 mb-2 flex items-center gap-2">
                  <Share2 className="text-brand-primary" size={20} />
                  <span>Share Your Promo Link</span>
                </h3>
                <p className="text-xs text-gray-500 mb-6 leading-relaxed">
                  Anyone who clicks your link gets tracked automatically. When they purchase, you receive <strong>{(affiliate.commissionRate * 100).toFixed(0)}% commission</strong> on their subtotal!
                </p>

                <div className="space-y-3">
                  <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[9px] font-black uppercase text-gray-400 tracking-wider block">Your Referral Code</span>
                      <span className="text-sm font-black font-mono text-gray-800">{affiliate.code}</span>
                    </div>
                    <button
                      onClick={handleCopyCode}
                      className="px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-800 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                    >
                      {copiedCode ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      <span>{copiedCode ? "Copied" : "Copy Code"}</span>
                    </button>
                  </div>

                  <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[9px] font-black uppercase text-gray-400 tracking-wider block">Full Tracking URL</span>
                        {affiliate.customTrackingUrl && (
                          <span className="px-2 py-0.5 bg-brand-primary/10 text-brand-primary text-[9px] font-black uppercase rounded-full">
                            Custom Destination
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono font-bold text-brand-primary truncate block" title={affiliateLink}>
                        {affiliateLink}
                      </span>
                      {affiliate.targetLandingPath && affiliate.targetLandingPath !== '/' && (
                        <span className="text-[10px] text-gray-400 block mt-0.5 truncate">
                          Target: <strong className="text-gray-600">{affiliate.targetLandingPath}</strong> {affiliate.customUrlParams ? `• ${affiliate.customUrlParams}` : ''}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setShowCustomizeUrlModal(true)}
                        className="px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-800 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                        title="Customize Full Tracking URL"
                      >
                        <Sliders size={13} className="text-brand-primary" />
                        <span>Customize</span>
                      </button>
                      <button
                        onClick={handleCopyLink}
                        className="px-3 py-1.5 bg-brand-primary text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedLink ? "Copied" : "Copy Link"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Social Quick Buttons */}
              <div className="pt-6 mt-6 border-t border-gray-100 flex items-center gap-2">
                <span className="text-[10px] font-black uppercase text-gray-400 tracking-wider mr-2">Quick Share:</span>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out this custom apparel store! Use code ${affiliate.code} or click here:`)}&url=${encodeURIComponent(affiliateLink)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 bg-gray-100 hover:bg-gray-900 hover:text-white rounded-xl text-gray-700 transition-all cursor-pointer"
                  title="Share on X (Twitter)"
                >
                  <Twitter size={16} />
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(affiliateLink)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 bg-gray-100 hover:bg-blue-600 hover:text-white rounded-xl text-gray-700 transition-all cursor-pointer"
                  title="Share on Facebook"
                >
                  <Facebook size={16} />
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(`Custom Apparel Referral Code: ${affiliate.code}`)}&body=${encodeURIComponent(`Hey! Check out this custom gear shop using my link: ${affiliateLink}`)}`}
                  className="p-2.5 bg-gray-100 hover:bg-brand-primary hover:text-white rounded-xl text-gray-700 transition-all cursor-pointer"
                  title="Share via Email"
                >
                  <Mail size={16} />
                </a>
              </div>
            </div>

            {/* Payout Information Block */}
            <div className="bg-white p-6 md:p-8 rounded-[32px] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-heading font-black text-gray-900 flex items-center gap-2">
                    <Wallet className="text-emerald-600" size={20} />
                    <span>Payout Details</span>
                  </h3>
                  <button
                    onClick={() => setEditingPayout(!editingPayout)}
                    className="text-xs font-bold text-brand-primary hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 size={13} />
                    <span>{editingPayout ? "Cancel" : "Edit"}</span>
                  </button>
                </div>

                {editingPayout ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">
                        PayPal / Venmo / Bank Payout Info
                      </label>
                      <input 
                        type="text" 
                        value={newPayoutInfo}
                        onChange={(e) => setNewPayoutInfo(e.target.value)}
                        className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:outline-none focus:border-brand-primary"
                        placeholder="e.g. paypal@email.com"
                      />
                    </div>
                    <button
                      onClick={handleSavePayoutInfo}
                      disabled={savingPayout}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center gap-2"
                    >
                      {savingPayout ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check size={14} />}
                      <span>Save Payout Method</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-50/60 border border-emerald-100 rounded-2xl space-y-2">
                    <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
                      Destination Account
                    </div>
                    <div className="text-sm font-bold text-gray-800 font-mono">
                      {affiliate.payoutInfo || "Not specified yet"}
                    </div>
                  </div>
                )}

                <div className="mt-6 space-y-3">
                  <div className="flex items-center justify-between text-xs py-2 border-b border-gray-100">
                    <span className="text-gray-500 font-medium">Commission Tier</span>
                    <span className="font-bold text-gray-900 font-mono">{(affiliate.commissionRate * 100).toFixed(0)}% per order</span>
                  </div>
                  <div className="flex items-center justify-between text-xs py-2 border-b border-gray-100">
                    <span className="text-gray-500 font-medium">Payout Threshold</span>
                    <span className="font-bold text-gray-900 font-mono">$10.00 min balance</span>
                  </div>
                  <div className="flex items-center justify-between text-xs py-2 border-b border-gray-100">
                    <span className="text-gray-500 font-medium">Account Status</span>
                    <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase rounded-full">
                      {affiliate.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 text-[11px] text-gray-400 leading-snug">
                🔒 Commissions are calculated on order subtotals (excluding taxes and shipping). Payouts are processed monthly by store admin.
              </div>
            </div>
          </div>

          {/* Invitation & Portal Access Guide Card */}
          <div className="mt-8 bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-purple-50/80 p-6 sm:p-8 rounded-[32px] border border-blue-100 shadow-xs">
            <h4 className="text-base font-heading font-black text-gray-900 mb-3 flex items-center gap-2">
              <Sparkles className="text-brand-primary" size={20} />
              <span>How To Invite Friends & How They Reach Their Portal</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-gray-600">
              <div className="bg-white/80 p-4 rounded-2xl border border-blue-100 space-y-1">
                <div className="font-black text-gray-900 text-sm flex items-center gap-1.5">
                  <span className="w-5 h-5 bg-brand-primary text-white rounded-full text-[10px] flex items-center justify-center font-mono">1</span>
                  <span>Share Your Tracking Link</span>
                </div>
                <p className="leading-relaxed">
                  Send your unique URL <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-brand-primary font-bold">{affiliateLink}</code> to friends, customers, or followers.
                </p>
              </div>

              <div className="bg-white/80 p-4 rounded-2xl border border-blue-100 space-y-1">
                <div className="font-black text-gray-900 text-sm flex items-center gap-1.5">
                  <span className="w-5 h-5 bg-brand-primary text-white rounded-full text-[10px] flex items-center justify-center font-mono">2</span>
                  <span>Automatic Cookie Tracking</span>
                </div>
                <p className="leading-relaxed">
                  When visitors click your link, our system attaches referral code <strong className="font-mono text-gray-800">{affiliate.code}</strong> for 30 days. All their purchases attribute commissions to your balance!
                </p>
              </div>

              <div className="bg-white/80 p-4 rounded-2xl border border-blue-100 space-y-1">
                <div className="font-black text-gray-900 text-sm flex items-center gap-1.5">
                  <span className="w-5 h-5 bg-brand-primary text-white rounded-full text-[10px] flex items-center justify-center font-mono">3</span>
                  <span>Direct Portal Access</span>
                </div>
                <p className="leading-relaxed">
                  Invited partners or affiliates can open their dashboard at any time by visiting <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-gray-800 font-bold">/account?tab=affiliate</code> or clicking <strong className="text-gray-900">Affiliate Portal</strong> in the user menu.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'referrals' && (
        <div className="bg-white p-6 md:p-8 rounded-[36px] border border-gray-100 shadow-sm animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-xl font-heading font-black text-gray-900">Referred Conversions</h3>
              <p className="text-xs text-gray-500">Orders completed by customers using your referral link</p>
            </div>
            <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-800 text-xs font-bold font-mono">
              Total Commission: ${(affiliate.totalEarnings || 0).toFixed(2)}
            </div>
          </div>

          {referrals.length === 0 ? (
            <div className="py-16 text-center text-gray-400 bg-gray-50/50 rounded-3xl border border-dashed border-gray-200 space-y-2">
              <ShoppingBag className="mx-auto text-gray-300" size={32} />
              <h4 className="text-sm font-bold text-gray-700">No conversions recorded yet</h4>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                Share your referral link <code className="bg-gray-100 px-1 py-0.5 rounded text-gray-600 font-mono">{affiliateLink}</code> on social media or with friends to record your first sale!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-wider text-gray-400">
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Sale Subtotal</th>
                    <th className="py-3 px-4">Commission</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {referrals.map((ref) => (
                    <tr key={ref.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-gray-900">
                        #{ref.orderId.slice(-8).toUpperCase()}
                      </td>
                      <td className="py-3.5 px-4 text-gray-500 font-medium">
                        {new Date(ref.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-gray-800 font-mono">
                        ${(ref.subtotal || ref.orderTotal || 0).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 font-black text-emerald-600 font-mono text-sm">
                        +${(ref.commissionAmount || 0).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={cn(
                          "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                          ref.status === 'approved' || ref.status === 'paid'
                            ? "bg-emerald-100 text-emerald-800"
                            : ref.status === 'pending'
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        )}>
                          {ref.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'marketing' && (
        <div className="bg-white p-6 md:p-8 rounded-[36px] border border-gray-100 shadow-sm animate-fadeIn space-y-8">
          <div>
            <h3 className="text-xl font-heading font-black text-gray-900 mb-1">Promoter Marketing Kit</h3>
            <p className="text-xs text-gray-500">Copy-paste pre-written templates to share on your channels</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 bg-gray-50 rounded-3xl border border-gray-200/80 space-y-3">
              <span className="text-[10px] font-black uppercase text-brand-primary tracking-wider font-mono">Social Media Post</span>
              <p className="text-xs text-gray-700 leading-relaxed font-sans bg-white p-4 rounded-2xl border border-gray-100">
                "Checking out custom apparel & gear! Use my referral link or promo code <strong className="font-mono">{affiliate.code}</strong> to support my channel when ordering: {affiliateLink} 🎨👕"
              </p>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`Checking out custom apparel & gear! Use my referral link or promo code ${affiliate.code} or click here: ${affiliateLink}`);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Copy size={13} />
                <span>{copiedLink ? "Copied Post Snippet!" : "Copy Social Post"}</span>
              </button>
            </div>

            <div className="p-6 bg-gray-50 rounded-3xl border border-gray-200/80 space-y-3">
              <span className="text-[10px] font-black uppercase text-emerald-600 tracking-wider font-mono">Email / Newsletter Snippet</span>
              <p className="text-xs text-gray-700 leading-relaxed font-sans bg-white p-4 rounded-2xl border border-gray-100">
                "Hey everyone! I've partnered up for custom apparel. If you're looking for high-quality custom shirts or gear, click here to order with my code: {affiliateLink}"
              </p>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`Hey everyone! I've partnered up for custom apparel. If you're looking for high-quality custom shirts or gear, click here to order with my code: ${affiliateLink}`);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 2000);
                }}
                className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Copy size={13} />
                <span>{copiedCode ? "Copied Email Snippet!" : "Copy Email Template"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MY LANDING PAGE TAB */}
      {activeTab === 'landing' && (
        <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-[36px] border border-gray-100 dark:border-stone-800 shadow-sm animate-fadeIn">
          <AffiliateLandingCustomizer
            affiliateId={affiliate.id}
            affiliateCode={affiliate.code}
            affiliateUserId={affiliate.userId}
            affiliateUserName={affiliate.userName}
            initialSettings={{
              landingPageTemplate: affiliate.landingPageTemplate,
              landingHeadline: affiliate.landingHeadline,
              landingBio: affiliate.landingBio,
              landingMotto: affiliate.landingMotto,
              featuredProductIds: affiliate.featuredProductIds
            }}
            availableProducts={liveProducts}
            isAdminEditing={false}
            onSaved={(updated) => {
              setAffiliate(prev => prev ? { ...prev, ...updated } : null);
            }}
            onPreview={(code) => {
              if (onNavigate) {
                onNavigate(`join/${code}`);
              } else {
                window.location.href = `/join/${code}`;
              }
            }}
          />
        </div>
      )}

      {/* Invite Modal */}
      <AffiliateInviteModal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        inviterCode={affiliate.code}
        inviterName={affiliate.userName}
        isAdmin={false}
      />

      {/* Customize Full Tracking URL Modal */}
      <CustomizeTrackingUrlModal
        isOpen={showCustomizeUrlModal}
        onClose={() => setShowCustomizeUrlModal(false)}
        affiliateCode={affiliate.code}
        currentCustomUrl={affiliate.customTrackingUrl}
        currentTargetPath={affiliate.targetLandingPath}
        currentParamType={affiliate.paramType}
        currentUrlParams={affiliate.customUrlParams}
        onSave={handleSaveCustomTrackingUrl}
        promoterName={affiliate.userName}
        isAdminEditing={false}
      />
    </div>
  );
}
