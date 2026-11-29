import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, getDocs, updateDoc, doc, where, addDoc } from 'firebase/firestore';
import { 
  Users, 
  DollarSign, 
  TrendingUp, 
  MousePointer, 
  ShoppingBag, 
  Check, 
  X, 
  Edit3, 
  ShieldAlert, 
  Wallet, 
  Search, 
  ExternalLink, 
  Award, 
  RefreshCw, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  Copy, 
  Send, 
  Share2, 
  ShieldCheck,
  UserPlus,
  Sliders,
  Filter,
  CheckSquare,
  Square,
  BarChart3,
  ArrowRight
} from 'lucide-react';
import { cn } from '../lib/utils';
import AffiliateInviteModal from './AffiliateInviteModal';
import CustomizeTrackingUrlModal, { type CustomizeTrackingUrlData } from './CustomizeTrackingUrlModal';
import AffiliateLandingCustomizer, { type AffiliateLandingSettings } from './AffiliateLandingCustomizer';
import { Product, AffiliateLandingTemplate } from '../types';

interface AffiliateRecord {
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
  affiliateUserId: string;
  orderId: string;
  orderTotal: number;
  subtotal: number;
  commissionAmount: number;
  customerEmail: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  createdAt: string;
}

interface RegisteredCustomer {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: string;
  role?: string;
  ordersCount?: number;
  totalSpent?: number;
  isAffiliate: boolean;
  affiliateCode?: string;
  affiliateId?: string;
  commissionRate?: number;
  isInvited: boolean;
  inviteSentAt?: string;
  invitedRate?: number;
}

export default function AdminAffiliateManagement({ 
  onNavigate,
  availableProducts = []
}: { 
  onNavigate?: (view: string) => void;
  availableProducts?: Product[];
}) {
  const [activeAdminTab, setActiveAdminTab] = useState<'promoters' | 'customers' | 'referrals'>('promoters');

  const [affiliates, setAffiliates] = useState<AffiliateRecord[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [activatingAdmin, setActivatingAdmin] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteModalInitialTab, setInviteModalInitialTab] = useState<'email' | 'customers' | 'link' | 'history'>('email');

  // Editing commission rate
  const [editingAffiliateId, setEditingAffiliateId] = useState<string | null>(null);
  const [newRate, setNewRate] = useState<number>(10);
  const [savingRate, setSavingRate] = useState(false);

  // Payout state
  const [payingOutId, setPayingOutId] = useState<string | null>(null);

  // Custom Tracking URL modal state (for editing any promoter)
  const [customizingAffiliate, setCustomizingAffiliate] = useState<AffiliateRecord | null>(null);
  const [copiedPromoterUrlId, setCopiedPromoterUrlId] = useState<string | null>(null);

  // Landing Page Customizer modal state (for admin managing any promoter's page)
  const [selectedAffiliateForLanding, setSelectedAffiliateForLanding] = useState<AffiliateRecord | null>(null);

  // Registered Customers & Invites state
  const [customers, setCustomers] = useState<RegisteredCustomer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState<'all' | 'eligible' | 'invited' | 'active'>('all');
  const [selectedCustomerUids, setSelectedCustomerUids] = useState<string[]>([]);

  // Single Customer Invite Drawer / Modal state
  const [singleInviteCustomer, setSingleInviteCustomer] = useState<RegisteredCustomer | null>(null);
  const [singleInviteRate, setSingleInviteRate] = useState<number>(0.125);
  const [singleInviteNote, setSingleInviteNote] = useState<string>(
    "Hey! You've been invited to join the official Fantasy Forge Affiliate & Promoter Guild. Earn revenue share on every purchase made with your custom promo link!"
  );
  const [sendingCustomerInvite, setSendingCustomerInvite] = useState(false);
  const [enrollingUid, setEnrollingUid] = useState<string | null>(null);

  // Feedback banner
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const adminUser = auth.currentUser;
  const adminAffiliate = affiliates.find(a => 
    (adminUser && a.userId === adminUser.uid) || 
    (adminUser && adminUser.email && a.userEmail && a.userEmail.toLowerCase() === adminUser.email.toLowerCase()) ||
    (a.userEmail && a.userEmail.toLowerCase() === 'sithknight2@gmail.com')
  );

  const domain = window.location.origin;

  // 1. Fetch Registered Customers from Firestore
  const fetchRegisteredCustomers = async (currentAffiliates: AffiliateRecord[]) => {
    setLoadingCustomers(true);
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      const invitesSnap = await getDocs(collection(db, 'affiliate_invites'));
      const allInvites = invitesSnap.docs.map(d => d.data());

      const list: RegisteredCustomer[] = [];
      usersSnap.docs.forEach(docSnap => {
        const d = docSnap.data();
        const email = (d.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) return;

        const affMatch = currentAffiliates.find(a => 
          a.userId === docSnap.id || 
          (a.userEmail && a.userEmail.toLowerCase() === email)
        );

        const invMatch = allInvites.find(inv => 
          (inv.email && inv.email.toLowerCase() === email) ||
          inv.recipientUid === docSnap.id
        );

        list.push({
          uid: docSnap.id,
          email: d.email,
          displayName: d.displayName || d.name || email.split('@')[0],
          createdAt: d.createdAt,
          role: d.role || (d.isAdmin ? 'admin' : 'customer'),
          ordersCount: Number(d.ordersCount || 0),
          totalSpent: Number(d.totalSpent || 0),
          isAffiliate: !!affMatch,
          affiliateCode: affMatch?.code,
          affiliateId: affMatch?.id,
          commissionRate: affMatch?.commissionRate,
          isInvited: !affMatch && !!invMatch,
          inviteSentAt: invMatch?.sentAt,
          invitedRate: invMatch?.commissionRate
        });
      });

      // Sort: active/eligible
      list.sort((a, b) => {
        if (a.isAffiliate !== b.isAffiliate) return a.isAffiliate ? 1 : -1;
        return (a.displayName || '').localeCompare(b.displayName || '');
      });

      setCustomers(list);
    } catch (err) {
      console.error("Failed to load registered customers for affiliate invite:", err);
    } finally {
      setLoadingCustomers(false);
    }
  };

  // 2. Fetch All Affiliates and Referrals
  const fetchAdminAffiliates = async () => {
    setLoading(true);
    setFeedbackMsg(null);
    try {
      const affSnap = await getDocs(collection(db, 'affiliates'));
      const fetchedAffs: AffiliateRecord[] = affSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      } as AffiliateRecord));

      setAffiliates(fetchedAffs);

      const refSnap = await getDocs(collection(db, 'affiliate_referrals'));
      const fetchedRefs: ReferralRecord[] = refSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      } as ReferralRecord));

      fetchedRefs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setReferrals(fetchedRefs);

      // Populate registered customers
      fetchRegisteredCustomers(fetchedAffs);
    } catch (err) {
      console.error("Failed to load admin affiliate data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminAffiliates();
  }, []);

  // Make Admin an Affiliate
  const handleActivateAdminAffiliate = async () => {
    setActivatingAdmin(true);
    try {
      const email = adminUser?.email || 'sithknight2@gmail.com';
      const uid = adminUser?.uid || 'admin_sithknight2';
      const name = adminUser?.displayName || 'Admin Guildmaster';
      const code = 'ADMIN10';

      const checkQ = query(collection(db, 'affiliates'), where('code', '==', code));
      const checkSnap = await getDocs(checkQ);

      let finalCode = code;
      if (!checkSnap.empty && checkSnap.docs[0].data().userId !== uid) {
        finalCode = 'ADMIN' + Math.floor(100 + Math.random() * 900);
      }

      const newAffiliateDoc = {
        userId: uid,
        userName: `${name} (Admin)`,
        userEmail: email,
        code: finalCode,
        commissionRate: 0.15,
        totalClicks: 0,
        totalConversions: 0,
        totalEarnings: 0,
        unpaidBalance: 0,
        paidBalance: 0,
        payoutInfo: email,
        status: 'active',
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'affiliates'), newAffiliateDoc);
      await fetchAdminAffiliates();
      setFeedbackMsg({ type: 'success', text: `Admin promoter account activated with code ${finalCode}!` });
    } catch (err: any) {
      console.error("Failed to activate admin affiliate:", err);
      setFeedbackMsg({ type: 'error', text: err.message || "Failed to activate admin affiliate account." });
    } finally {
      setActivatingAdmin(false);
    }
  };

  // Update Commission Rate
  const handleSaveCommissionRate = async (affiliateId: string) => {
    setSavingRate(true);
    try {
      const rateDecimal = newRate / 100;
      await updateDoc(doc(db, 'affiliates', affiliateId), {
        commissionRate: rateDecimal
      });
      setAffiliates(prev => prev.map(a => a.id === affiliateId ? { ...a, commissionRate: rateDecimal } : a));
      setEditingAffiliateId(null);
      setFeedbackMsg({ type: 'success', text: `Updated commission rate to ${newRate}%.` });
    } catch (err) {
      console.error("Failed to update commission rate:", err);
    } finally {
      setSavingRate(false);
    }
  };

  // Toggle Suspend / Active
  const handleToggleStatus = async (affiliate: AffiliateRecord) => {
    const nextStatus = affiliate.status === 'suspended' ? 'active' : 'suspended';
    try {
      await updateDoc(doc(db, 'affiliates', affiliate.id), {
        status: nextStatus
      });
      setAffiliates(prev => prev.map(a => a.id === affiliate.id ? { ...a, status: nextStatus } : a));
      setFeedbackMsg({ type: 'success', text: `Promoter ${affiliate.userName} is now ${nextStatus}.` });
    } catch (err) {
      console.error("Failed to update affiliate status:", err);
    }
  };

  // Mark Balance Paid Out
  const handlePayoutBalance = async (affiliate: AffiliateRecord) => {
    if (affiliate.unpaidBalance <= 0) return;
    if (!confirm(`Are you sure you want to mark $${affiliate.unpaidBalance.toFixed(2)} as PAID OUT to ${affiliate.userName} (${affiliate.payoutInfo})?`)) return;

    setPayingOutId(affiliate.id);
    try {
      const amountToPay = affiliate.unpaidBalance;
      const newPaidBalance = (affiliate.paidBalance || 0) + amountToPay;

      await updateDoc(doc(db, 'affiliates', affiliate.id), {
        unpaidBalance: 0,
        paidBalance: newPaidBalance
      });

      const qRef = query(collection(db, 'affiliate_referrals'), where('affiliateCode', '==', affiliate.code));
      const refSnap = await getDocs(qRef);

      for (const d of refSnap.docs) {
        if (d.data().status === 'pending' || d.data().status === 'approved') {
          await updateDoc(doc(db, 'affiliate_referrals', d.id), {
            status: 'paid'
          });
        }
      }

      setAffiliates(prev => prev.map(a => a.id === affiliate.id ? {
        ...a,
        unpaidBalance: 0,
        paidBalance: newPaidBalance
      } : a));

      setReferrals(prev => prev.map(r => r.affiliateCode === affiliate.code ? { ...r, status: 'paid' } : r));
      setFeedbackMsg({ type: 'success', text: `Successfully processed payout of $${amountToPay.toFixed(2)} to ${affiliate.userName}!` });
    } catch (err) {
      console.error("Payout processing error:", err);
      alert("Failed to process payout. Check console log.");
    } finally {
      setPayingOutId(null);
    }
  };

  // Save Customized Tracking URL for Any Promoter
  const handleSavePromoterCustomUrl = async (data: CustomizeTrackingUrlData) => {
    if (!customizingAffiliate) return;
    try {
      await updateDoc(doc(db, 'affiliates', customizingAffiliate.id), {
        customTrackingUrl: data.customTrackingUrl,
        targetLandingPath: data.targetLandingPath,
        paramType: data.paramType,
        customUrlParams: data.customUrlParams
      });

      setAffiliates(prev => prev.map(a => a.id === customizingAffiliate.id ? {
        ...a,
        customTrackingUrl: data.customTrackingUrl,
        targetLandingPath: data.targetLandingPath,
        paramType: data.paramType,
        customUrlParams: data.customUrlParams
      } : a));

      setFeedbackMsg({
        type: 'success',
        text: `Full Tracking URL for ${customizingAffiliate.userName} successfully updated!`
      });
      setCustomizingAffiliate(null);
    } catch (err: any) {
      console.error("Failed to update promoter tracking URL:", err);
      throw err;
    }
  };

  // Invite Individual Registered Customer
  const handleSendSingleCustomerInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleInviteCustomer) return;

    setSendingCustomerInvite(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/affiliate/invite', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
          'x-admin-mode': 'true',
          ...(adminUser?.email ? { 'x-admin-email': adminUser.email } : {}),
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          recipientEmails: [singleInviteCustomer.email],
          inviterCode: adminAffiliate?.code || 'ADMIN10',
          inviterName: adminAffiliate?.userName || 'Store Admin',
          customMessage: singleInviteNote,
          commissionRate: singleInviteRate
        })
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to issue invitation.");
      }

      await addDoc(collection(db, 'affiliate_invites'), {
        email: singleInviteCustomer.email,
        recipientUid: singleInviteCustomer.uid,
        recipientName: singleInviteCustomer.displayName,
        invitedByUid: adminUser?.uid || null,
        invitedByCode: adminAffiliate?.code || 'ADMIN10',
        invitedByName: adminAffiliate?.userName || 'Store Admin',
        commissionRate: singleInviteRate,
        status: (data.emailsSent && data.emailsSent > 0) ? 'sent' : 'pending',
        emailDelivered: Boolean(data.emailsSent && data.emailsSent > 0),
        sentAt: new Date().toISOString()
      });

      await updateDoc(doc(db, 'users', singleInviteCustomer.uid), {
        affiliateInviteStatus: 'invited',
        affiliateInvitedAt: new Date().toISOString(),
        affiliateInvitedRate: singleInviteRate
      }).catch(e => console.warn(e));

      setFeedbackMsg({
        type: 'success',
        text: data.emailsSent > 0
          ? `🎉 Successfully sent invitation email to ${singleInviteCustomer.displayName} (${singleInviteCustomer.email}) at ${(singleInviteRate * 100).toFixed(1)}% commission tier!`
          : `📋 Invitation registered for ${singleInviteCustomer.displayName}. (${data.message || 'Email delivery note recorded'})`
      });

      setSingleInviteCustomer(null);
      await fetchRegisteredCustomers(affiliates);
    } catch (err: any) {
      console.error("Invite error:", err);
      setFeedbackMsg({
        type: 'error',
        text: err.message || "Failed to send invitation to customer."
      });
    } finally {
      setSendingCustomerInvite(false);
    }
  };

  // Batch Invite Selected Registered Customers
  const handleBatchInviteSelected = async () => {
    const targets = customers.filter(c => selectedCustomerUids.includes(c.uid) && !c.isAffiliate);
    if (targets.length === 0) return;

    setSendingCustomerInvite(true);
    try {
      const emails = targets.map(c => c.email);
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/affiliate/invite', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
          'x-admin-mode': 'true',
          ...(adminUser?.email ? { 'x-admin-email': adminUser.email } : {}),
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          recipientEmails: emails,
          inviterCode: adminAffiliate?.code || 'ADMIN10',
          inviterName: adminAffiliate?.userName || 'Store Admin',
          customMessage: singleInviteNote,
          commissionRate: singleInviteRate
        })
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to send batch invites.");
      }

      for (const cust of targets) {
        await addDoc(collection(db, 'affiliate_invites'), {
          email: cust.email,
          recipientUid: cust.uid,
          recipientName: cust.displayName,
          invitedByUid: adminUser?.uid || null,
          invitedByCode: adminAffiliate?.code || 'ADMIN10',
          invitedByName: adminAffiliate?.userName || 'Store Admin',
          commissionRate: singleInviteRate,
          status: (data.emailsSent && data.emailsSent > 0) ? 'sent' : 'pending',
          emailDelivered: Boolean(data.emailsSent && data.emailsSent > 0),
          sentAt: new Date().toISOString()
        });
      }

      setFeedbackMsg({
        type: 'success',
        text: data.emailsSent > 0
          ? `🎉 Successfully sent ${data.emailsSent} invitation email(s) to registered customers!`
          : `📋 Issued affiliate invitations to ${targets.length} registered customers. (${data.message || 'Delivery note recorded'})`
      });

      setSelectedCustomerUids([]);
      await fetchRegisteredCustomers(affiliates);
    } catch (err: any) {
      console.error("Batch invite error:", err);
      setFeedbackMsg({
        type: 'error',
        text: err.message || "Failed to batch issue invites."
      });
    } finally {
      setSendingCustomerInvite(false);
    }
  };

  // Fast-Track Enroll Customer Immediately
  const handleFastTrackEnroll = async (cust: RegisteredCustomer) => {
    if (cust.isAffiliate) return;
    if (!confirm(`Are you sure you want to immediately enroll registered customer "${cust.displayName}" as an active promoter?`)) return;

    setEnrollingUid(cust.uid);
    try {
      const codeBase = (cust.displayName || cust.email.split('@')[0])
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 8);
      let candidateCode = `${codeBase}10`;

      const checkSnap = await getDocs(query(collection(db, 'affiliates'), where('code', '==', candidateCode)));
      if (!checkSnap.empty) {
        candidateCode = `${codeBase}${Math.floor(10 + Math.random() * 90)}`;
      }

      const newAffDoc = {
        userId: cust.uid,
        userName: cust.displayName,
        userEmail: cust.email,
        code: candidateCode,
        commissionRate: 0.125, // 12.5% VIP rate for direct fast-track
        totalClicks: 0,
        totalConversions: 0,
        totalEarnings: 0,
        unpaidBalance: 0,
        paidBalance: 0,
        payoutInfo: cust.email,
        status: 'active',
        createdAt: new Date().toISOString(),
        enrolledByAdmin: true
      };

      await addDoc(collection(db, 'affiliates'), newAffDoc);

      await updateDoc(doc(db, 'users', cust.uid), {
        isAffiliate: true,
        affiliateCode: candidateCode
      }).catch(e => console.warn(e));

      setFeedbackMsg({
        type: 'success',
        text: `⭐ Customer ${cust.displayName} is now an active promoter with referral code: ${candidateCode}!`
      });

      await fetchAdminAffiliates();
    } catch (err: any) {
      console.error("Fast track enroll error:", err);
      setFeedbackMsg({
        type: 'error',
        text: "Failed to enroll customer: " + (err.message || 'Unknown error')
      });
    } finally {
      setEnrollingUid(null);
    }
  };

  // Filter Promoters
  const filteredAffiliates = affiliates.filter(a => 
    a.userName?.toLowerCase().includes(search.toLowerCase()) ||
    a.userEmail?.toLowerCase().includes(search.toLowerCase()) ||
    a.code?.toLowerCase().includes(search.toLowerCase())
  );

  // Filter Registered Customers
  const filteredCustomers = customers.filter(c => {
    const matchesSearch = 
      c.displayName.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.email.toLowerCase().includes(customerSearch.toLowerCase());

    if (!matchesSearch) return false;

    if (customerFilter === 'eligible') return !c.isAffiliate && !c.isInvited;
    if (customerFilter === 'invited') return c.isInvited && !c.isAffiliate;
    if (customerFilter === 'active') return c.isAffiliate;
    return true;
  });

  const totalNetworkClicks = affiliates.reduce((sum, a) => sum + (a.totalClicks || 0), 0);
  const totalNetworkSales = affiliates.reduce((sum, a) => sum + (a.totalConversions || 0), 0);
  const totalNetworkUnpaid = affiliates.reduce((sum, a) => sum + (a.unpaidBalance || 0), 0);

  const eligibleCustomerCount = customers.filter(c => !c.isAffiliate && !c.isInvited).length;
  const invitedCustomerCount = customers.filter(c => c.isInvited && !c.isAffiliate).length;
  const activeCustomerCount = customers.filter(c => c.isAffiliate).length;

  return (
    <div className="space-y-8 text-left">
      {/* Top Banner & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-heading font-black text-gray-900 flex items-center gap-2">
            <Award className="text-amber-500" size={24} />
            <span>Affiliate & Promoter Management</span>
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Invite registered customers, customize promoter tracking URLs, adjust commission tiers, and process payouts.
          </p>
        </div>

        <button
          onClick={fetchAdminAffiliates}
          disabled={loading || loadingCustomers}
          className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <RefreshCw size={14} className={cn((loading || loadingCustomers) && "animate-spin")} />
          <span>Refresh All</span>
        </button>
      </div>

      {/* Global Feedback Banner */}
      {feedbackMsg && (
        <div className={cn(
          "p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 animate-fadeIn",
          feedbackMsg.type === 'success' 
            ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
            : "bg-red-50 border-red-200 text-red-800"
        )}>
          <div className="flex items-center gap-2">
            {feedbackMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{feedbackMsg.text}</span>
          </div>
          <button 
            onClick={() => setFeedbackMsg(null)}
            className="text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Admin Quick Action Card */}
      <div className="bg-gradient-to-r from-amber-500/10 via-brand-primary/5 to-purple-500/10 p-6 rounded-3xl border border-amber-500/20 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-amber-600 animate-pulse" size={18} />
            <h3 className="font-heading font-black text-gray-900 text-base">
              Guildmaster Promoter Operations
            </h3>
            {adminAffiliate && (
              <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-full text-[10px] font-black uppercase tracking-widest">
                Active Admin Code: {adminAffiliate.code}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-600 leading-relaxed font-medium">
            Expand your network by inviting registered store customers with custom commission tiers, or customize full tracking URLs for active promoters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => {
              setActiveAdminTab('customers');
            }}
            className="px-5 py-2.5 bg-brand-primary hover:bg-brand-primary/90 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-brand-primary/20 cursor-pointer flex items-center gap-2 active:scale-95"
          >
            <UserPlus size={15} />
            <span>Invite Registered Customers ({eligibleCustomerCount})</span>
          </button>

          <button
            onClick={() => {
              setInviteModalInitialTab('email');
              setShowInviteModal(true);
            }}
            className="px-4 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-2"
          >
            <Send size={14} />
            <span>External Email Invite</span>
          </button>

          {adminAffiliate ? (
            <button
              onClick={() => {
                if (onNavigate) {
                  onNavigate('affiliate');
                } else {
                  window.history.pushState({}, '', '/?view=affiliate');
                  window.dispatchEvent(new Event('popstate'));
                }
              }}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-amber-500/20 cursor-pointer flex items-center gap-2"
            >
              <ExternalLink size={14} />
              <span>My Promoter Portal</span>
            </button>
          ) : (
            <button
              onClick={handleActivateAdminAffiliate}
              disabled={activatingAdmin}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-amber-500/20 cursor-pointer flex items-center gap-2"
            >
              <Sparkles size={14} />
              <span>{activatingAdmin ? 'Activating...' : 'Activate Admin Affiliate'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Admin Navigation Sub-Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 bg-gray-100 rounded-2xl w-fit">
        <button
          onClick={() => setActiveAdminTab('promoters')}
          className={cn(
            "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2",
            activeAdminTab === 'promoters' 
              ? "bg-white text-brand-primary shadow-sm" 
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          <BarChart3 size={15} />
          <span>Promoters Directory ({affiliates.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('customers')}
          className={cn(
            "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 relative",
            activeAdminTab === 'customers' 
              ? "bg-white text-brand-primary shadow-sm" 
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          <UserPlus size={15} />
          <span>Invite Registered Customers ({customers.length})</span>
          {eligibleCustomerCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          )}
        </button>

        <button
          onClick={() => setActiveAdminTab('referrals')}
          className={cn(
            "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2",
            activeAdminTab === 'referrals' 
              ? "bg-white text-brand-primary shadow-sm" 
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          <ShoppingBag size={15} />
          <span>Referral Orders ({referrals.length})</span>
        </button>
      </div>

      {/* TAB 1: PROMOTERS DIRECTORY */}
      {activeAdminTab === 'promoters' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Metrics Overview Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Active Promoters</span>
              <div className="text-2xl font-black text-gray-900">{affiliates.length}</div>
            </div>
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Network Clicks</span>
              <div className="text-2xl font-black text-blue-600">{totalNetworkClicks}</div>
            </div>
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Referred Orders</span>
              <div className="text-2xl font-black text-emerald-600">{totalNetworkSales}</div>
            </div>
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Unpaid Balance</span>
              <div className="text-2xl font-black text-amber-600">${totalNetworkUnpaid.toFixed(2)}</div>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input 
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search promoters by name, email, or referral code..."
              className="w-full p-3.5 pl-11 bg-white border border-gray-200 rounded-2xl text-xs font-bold focus:outline-none focus:border-brand-primary"
            />
          </div>

          {/* Promoters Table with Full Tracking URL Customizer */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-heading font-black text-gray-900 text-base">
                  Registered Promoters ({filteredAffiliates.length})
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Click "Customize URL" to tailor any promoter's destination landing page or tracking parameters.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-gray-400">Loading affiliate promoters...</div>
            ) : filteredAffiliates.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-xs">No promoters found matching search query.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-wider text-gray-400 bg-gray-50/50">
                      <th className="py-3 px-4">Promoter</th>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Full Tracking URL</th>
                      <th className="py-3 px-4">Commission</th>
                      <th className="py-3 px-4">Clicks / Sales</th>
                      <th className="py-3 px-4">Unpaid Balance</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {filteredAffiliates.map((aff) => {
                      const promoterTrackingUrl = aff.customTrackingUrl || `${domain}/?ref=${aff.code}`;
                      const isCopied = copiedPromoterUrlId === aff.id;

                      return (
                        <tr key={aff.id} className="hover:bg-gray-50/60 transition-colors">
                          <td className="py-4 px-4">
                            <div className="font-bold text-gray-900">{aff.userName}</div>
                            <div className="text-[10px] text-gray-400 font-mono truncate max-w-[140px]">{aff.userEmail}</div>
                          </td>

                          <td className="py-4 px-4 font-mono font-black text-brand-primary">
                            {aff.code}
                          </td>

                          {/* Full Tracking URL Column with Customizer */}
                          <td className="py-4 px-4 min-w-[220px]">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11px] text-gray-700 truncate max-w-[170px]" title={promoterTrackingUrl}>
                                  {promoterTrackingUrl}
                                </span>
                                {aff.customTrackingUrl && (
                                  <span className="px-1.5 py-0.5 bg-brand-primary/10 text-brand-primary text-[8px] font-black uppercase rounded-full shrink-0">
                                    Custom
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedAffiliateForLanding(aff)}
                                  className="px-2 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1"
                                  title="Configure Template & Personalized Landing Page"
                                >
                                  <Sparkles size={11} className="text-amber-600" />
                                  <span>Landing Page</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCustomizingAffiliate(aff)}
                                  className="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1"
                                  title="Customize Landing Page & Parameters"
                                >
                                  <Sliders size={11} className="text-brand-primary" />
                                  <span>Customize URL</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(promoterTrackingUrl);
                                    setCopiedPromoterUrlId(aff.id);
                                    setTimeout(() => setCopiedPromoterUrlId(null), 2000);
                                  }}
                                  className="px-2 py-0.5 text-gray-500 hover:text-gray-900 rounded-lg text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                                >
                                  {isCopied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                                  <span>{isCopied ? "Copied" : "Copy"}</span>
                                </button>
                              </div>
                            </div>
                          </td>

                          {/* Commission Rate */}
                          <td className="py-4 px-4 font-bold text-gray-800 font-mono">
                            {editingAffiliateId === aff.id ? (
                              <div className="flex items-center gap-1">
                                <input 
                                  type="number" 
                                  min="1" 
                                  max="50" 
                                  value={newRate}
                                  onChange={(e) => setNewRate(Number(e.target.value))}
                                  className="w-14 p-1 border rounded text-xs font-bold font-mono"
                                />
                                <span className="text-[10px]">%</span>
                                <button
                                  onClick={() => handleSaveCommissionRate(aff.id)}
                                  disabled={savingRate}
                                  className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700 cursor-pointer ml-1"
                                >
                                  <Check size={12} />
                                </button>
                                <button
                                  onClick={() => setEditingAffiliateId(null)}
                                  className="p-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 cursor-pointer"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <span>{(aff.commissionRate * 100).toFixed(0)}%</span>
                                <button
                                  onClick={() => {
                                    setEditingAffiliateId(aff.id);
                                    setNewRate(Math.round(aff.commissionRate * 100));
                                  }}
                                  className="text-gray-400 hover:text-gray-700 cursor-pointer"
                                  title="Change Commission Rate"
                                >
                                  <Edit3 size={12} />
                                </button>
                              </div>
                            )}
                          </td>

                          {/* Clicks & Conversions */}
                          <td className="py-4 px-4 font-mono font-bold text-gray-700">
                            <span>{aff.totalClicks || 0} clicks</span>
                            <span className="text-gray-400 px-1">&bull;</span>
                            <span className="text-emerald-600">{aff.totalConversions || 0} sales</span>
                          </td>

                          {/* Unpaid Balance */}
                          <td className="py-4 px-4 font-mono font-black text-amber-600 text-sm">
                            ${(aff.unpaidBalance || 0).toFixed(2)}
                          </td>

                          {/* Actions */}
                          <td className="py-4 px-4 text-right space-x-2 shrink-0">
                            {(aff.unpaidBalance || 0) > 0 && (
                              <button
                                onClick={() => handlePayoutBalance(aff)}
                                disabled={payingOutId === aff.id}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all cursor-pointer shadow-sm inline-flex items-center gap-1"
                              >
                                <Wallet size={12} />
                                <span>Pay Out</span>
                              </button>
                            )}

                            <button
                              onClick={() => handleToggleStatus(aff)}
                              className={cn(
                                "px-2.5 py-1 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer border",
                                aff.status === 'suspended'
                                  ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                                  : "bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200"
                              )}
                            >
                              {aff.status === 'suspended' ? "Reactivate" : "Suspend"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: INVITE REGISTERED CUSTOMERS */}
      {activeAdminTab === 'customers' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Customers Metrics Banner */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Total Registered Users</span>
              <div className="text-2xl font-black text-gray-900">{customers.length}</div>
            </div>
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Ready to Invite</span>
              <div className="text-2xl font-black text-brand-primary">{eligibleCustomerCount}</div>
            </div>
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Pending Invitations</span>
              <div className="text-2xl font-black text-amber-500">{invitedCustomerCount}</div>
            </div>
            <div className="p-5 bg-white rounded-3xl border border-gray-100 shadow-sm">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">Active Promoters</span>
              <div className="text-2xl font-black text-emerald-600">{activeCustomerCount}</div>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search registered customers by name or email address..."
                className="w-full p-3.5 pl-11 bg-white border border-gray-200 rounded-2xl text-xs font-bold focus:outline-none focus:border-brand-primary shadow-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCustomerFilter('all')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border",
                    customerFilter === 'all' 
                      ? "bg-gray-900 text-white border-gray-900 shadow-xs" 
                      : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                  )}
                >
                  All Registered ({customers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerFilter('eligible')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border",
                    customerFilter === 'eligible' 
                      ? "bg-brand-primary text-white border-brand-primary shadow-xs" 
                      : "bg-brand-primary/10 text-brand-primary border-brand-primary/20 hover:bg-brand-primary/20"
                  )}
                >
                  Ready to Invite ({eligibleCustomerCount})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerFilter('invited')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border",
                    customerFilter === 'invited' 
                      ? "bg-amber-500 text-white border-amber-500 shadow-xs" 
                      : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                  )}
                >
                  Invite Sent ({invitedCustomerCount})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerFilter('active')}
                  className={cn(
                    "px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border",
                    customerFilter === 'active' 
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs" 
                      : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                  )}
                >
                  Active Promoters ({activeCustomerCount})
                </button>
              </div>

              {eligibleCustomerCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const eligibleUids = customers.filter(c => !c.isAffiliate).map(c => c.uid);
                    if (selectedCustomerUids.length === eligibleUids.length) {
                      setSelectedCustomerUids([]);
                    } else {
                      setSelectedCustomerUids(eligibleUids);
                    }
                  }}
                  className="text-xs font-bold text-gray-500 hover:text-brand-primary flex items-center gap-1 cursor-pointer"
                >
                  <CheckSquare size={14} />
                  <span>
                    {selectedCustomerUids.length > 0 ? "Deselect All" : "Select All Eligible"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Batch Action Toolbar */}
          {selectedCustomerUids.length > 0 && (
            <div className="p-4 bg-brand-primary/10 border border-brand-primary/20 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fadeIn">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-brand-primary" />
                <span className="text-xs font-black text-brand-primary">
                  {selectedCustomerUids.length} Registered Customer(s) Selected for Invitation
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={singleInviteRate}
                  onChange={(e) => setSingleInviteRate(parseFloat(e.target.value))}
                  className="px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-bold"
                >
                  <option value={0.10}>10.0% Standard Tier</option>
                  <option value={0.125}>12.5% Silver Tier</option>
                  <option value={0.15}>15.0% VIP Tier</option>
                </select>

                <button
                  type="button"
                  onClick={handleBatchInviteSelected}
                  disabled={sendingCustomerInvite}
                  className="px-5 py-2 bg-brand-primary hover:bg-brand-primary/95 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-brand-primary/20 cursor-pointer flex items-center gap-1.5"
                >
                  <Send size={13} />
                  <span>{sendingCustomerInvite ? 'Sending Invites...' : `Send Invites (${selectedCustomerUids.length})`}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedCustomerUids([])}
                  className="px-3 py-2 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Customers Directory Table */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-heading font-black text-gray-900 text-base">
                  Registered Customers ({filteredCustomers.length})
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Select customer to issue personal invite, copy invite link, or fast-track enroll into the affiliate program.
                </p>
              </div>
            </div>

            {loadingCustomers ? (
              <div className="p-12 text-center text-gray-400 flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-3 border-brand-primary border-t-transparent rounded-full animate-spin" />
                <span className="text-xs">Loading registered customer database...</span>
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-xs">
                No registered customers found matching current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-wider text-gray-400 bg-gray-50/50">
                      <th className="py-3 px-4 w-10">Select</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Role / Joined</th>
                      <th className="py-3 px-4">Affiliate Program Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {filteredCustomers.map((cust) => {
                      const isSelected = selectedCustomerUids.includes(cust.uid);
                      const personalInviteLink = `${domain}/?view=affiliate&invitedBy=${encodeURIComponent(adminAffiliate?.code || 'ADMIN10')}&rate=0.125&customerEmail=${encodeURIComponent(cust.email)}`;

                      return (
                        <tr 
                          key={cust.uid} 
                          className={cn(
                            "hover:bg-gray-50/70 transition-colors",
                            isSelected && "bg-brand-primary/5"
                          )}
                        >
                          <td className="py-4 px-4">
                            {!cust.isAffiliate ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedCustomerUids(prev => prev.filter(u => u !== cust.uid));
                                  } else {
                                    setSelectedCustomerUids(prev => [...prev, cust.uid]);
                                  }
                                }}
                                className="text-gray-400 hover:text-brand-primary cursor-pointer"
                              >
                                {isSelected ? <CheckSquare size={17} className="text-brand-primary" /> : <Square size={17} />}
                              </button>
                            ) : (
                              <span className="text-gray-300">&bull;</span>
                            )}
                          </td>

                          <td className="py-4 px-4">
                            <div className="font-bold text-gray-900">{cust.displayName}</div>
                            <div className="text-[10px] text-gray-400 font-mono">{cust.email}</div>
                          </td>

                          <td className="py-4 px-4 text-gray-500">
                            <div className="font-medium capitalize">{cust.role || 'Customer'}</div>
                            <div className="text-[10px] text-gray-400">
                              {cust.createdAt ? new Date(cust.createdAt).toLocaleDateString() : 'Active Member'}
                            </div>
                          </td>

                          <td className="py-4 px-4">
                            {cust.isAffiliate ? (
                              <div className="flex items-center gap-1.5">
                                <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-black uppercase tracking-wider">
                                  Promoter: {cust.affiliateCode}
                                </span>
                                <span className="text-[10px] text-gray-400 font-mono">
                                  {cust.commissionRate ? `${(cust.commissionRate * 100).toFixed(0)}% Tier` : ''}
                                </span>
                              </div>
                            ) : cust.isInvited ? (
                              <div className="space-y-0.5">
                                <span className="px-2.5 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[10px] font-black uppercase tracking-wider">
                                  Invite Sent
                                </span>
                                {cust.inviteSentAt && (
                                  <div className="text-[9px] text-gray-400">
                                    {new Date(cust.inviteSentAt).toLocaleDateString()}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="px-2.5 py-0.5 bg-gray-100 text-gray-600 rounded-full text-[10px] font-bold uppercase tracking-wider">
                                Ready to Invite
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-4 text-right space-x-2 shrink-0">
                            {!cust.isAffiliate ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSingleInviteCustomer(cust);
                                  }}
                                  className="px-3 py-1.5 bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer shadow-xs inline-flex items-center gap-1"
                                >
                                  <Send size={11} />
                                  <span>{cust.isInvited ? "Resend Invite" : "Invite"}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleFastTrackEnroll(cust)}
                                  disabled={enrollingUid === cust.uid}
                                  className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1"
                                  title="Fast-Track Enroll (No signup form required)"
                                >
                                  <Sparkles size={11} />
                                  <span>{enrollingUid === cust.uid ? "..." : "Enroll"}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(personalInviteLink);
                                    alert(`Copied personalized affiliate registration link for ${cust.displayName} (${cust.email})!`);
                                  }}
                                  className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors cursor-pointer inline-flex"
                                  title="Copy Direct Personal Invite Link"
                                >
                                  <Copy size={13} />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveAdminTab('promoters');
                                  setSearch(cust.affiliateCode || cust.email);
                                }}
                                className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-[10px] font-bold cursor-pointer"
                              >
                                View Promoter
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: REFERRAL ORDERS HISTORY */}
      {activeAdminTab === 'referrals' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h3 className="font-heading font-black text-gray-900 text-base">
              Referral Orders History ({referrals.length})
            </h3>
            <span className="text-xs text-gray-400">Total commissions: ${referrals.reduce((s, r) => s + (r.commissionAmount || 0), 0).toFixed(2)}</span>
          </div>

          {referrals.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">No referral orders logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] font-black uppercase tracking-wider text-gray-400">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Promoter Code</th>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Order Subtotal</th>
                    <th className="py-2.5 px-3">Commission</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {referrals.map((ref) => (
                    <tr key={ref.id} className="hover:bg-gray-50/60">
                      <td className="py-3 px-3 text-gray-500 font-medium">
                        {new Date(ref.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-brand-primary">
                        {ref.affiliateCode}
                      </td>
                      <td className="py-3 px-3 font-mono text-gray-900">
                        #{ref.orderId.slice(-8).toUpperCase()}
                      </td>
                      <td className="py-3 px-3 font-bold text-gray-800 font-mono">
                        ${(ref.subtotal || ref.orderTotal || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-3 font-black text-emerald-600 font-mono text-sm">
                        +${(ref.commissionAmount || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-3">
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider",
                          ref.status === 'paid' || ref.status === 'approved'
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

      {/* SINGLE CUSTOMER INVITE MODAL / DRAWER */}
      {singleInviteCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-[32px] border border-gray-100 shadow-2xl w-full max-w-lg p-6 sm:p-8 space-y-6 text-left relative animate-fadeIn">
            <button
              onClick={() => setSingleInviteCustomer(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 transition-all cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-brand-primary/10 rounded-full text-[10px] font-black uppercase tracking-widest text-brand-primary mb-2">
                <UserPlus size={12} />
                <span>Invite Registered Customer</span>
              </span>
              <h3 className="text-xl font-heading font-black text-gray-900">
                Invite {singleInviteCustomer.displayName}
              </h3>
              <p className="text-xs text-gray-500 font-mono mt-0.5">
                {singleInviteCustomer.email}
              </p>
            </div>

            <form onSubmit={handleSendSingleCustomerInvite} className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
                  Commission Tier Offered
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { rate: 0.10, label: '10.0% Standard' },
                    { rate: 0.125, label: '12.5% Silver' },
                    { rate: 0.15, label: '15.0% VIP Admin' },
                  ].map((tier) => (
                    <button
                      key={tier.rate}
                      type="button"
                      onClick={() => setSingleInviteRate(tier.rate)}
                      className={cn(
                        "py-2.5 px-2 rounded-xl border text-xs font-bold text-center cursor-pointer transition-all",
                        singleInviteRate === tier.rate 
                          ? "bg-brand-primary text-white border-brand-primary shadow-xs" 
                          : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                      )}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-700 mb-1.5">
                  Personal Invitation Message
                </label>
                <textarea
                  rows={3}
                  value={singleInviteNote}
                  onChange={(e) => setSingleInviteNote(e.target.value)}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs text-gray-800 focus:outline-none focus:border-brand-primary"
                />
              </div>

              <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 block">
                  Generated Registration Link Preview
                </span>
                <span className="text-xs font-mono text-brand-primary block truncate font-bold">
                  {domain}/?view=affiliate&invitedBy={adminAffiliate?.code || 'ADMIN10'}&rate={singleInviteRate}&customerEmail={singleInviteCustomer.email}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setSingleInviteCustomer(null)}
                  className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={sendingCustomerInvite}
                  className="px-6 py-2.5 bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-md flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send size={13} />
                  <span>{sendingCustomerInvite ? 'Sending Invitation...' : 'Send Official Invitation'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOMIZE FULL TRACKING URL MODAL (FOR ANY PROMOTER) */}
      {customizingAffiliate && (
        <CustomizeTrackingUrlModal
          isOpen={!!customizingAffiliate}
          onClose={() => setCustomizingAffiliate(null)}
          affiliateCode={customizingAffiliate.code}
          currentCustomUrl={customizingAffiliate.customTrackingUrl}
          currentTargetPath={customizingAffiliate.targetLandingPath}
          currentParamType={customizingAffiliate.paramType}
          currentUrlParams={customizingAffiliate.customUrlParams}
          onSave={handleSavePromoterCustomUrl}
          promoterName={customizingAffiliate.userName}
          isAdminEditing={true}
        />
      )}

      {/* EXTERNAL / GENERAL INVITE MODAL */}
      <AffiliateInviteModal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        inviterCode={adminAffiliate?.code || 'ADMIN10'}
        inviterName={adminAffiliate?.userName || 'Fantasy Forge Admin'}
        isAdmin={true}
        initialTab={inviteModalInitialTab}
      />

      {/* ADMIN LANDING PAGE CUSTOMIZER MODAL */}
      {selectedAffiliateForLanding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-stone-900 border border-amber-900/40 rounded-3xl p-6 sm:p-8 shadow-2xl my-8 text-stone-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-base font-heading font-black text-amber-100">
                    Admin Landing Page Editor &bull; {selectedAffiliateForLanding.userName}
                  </h3>
                  <span className="text-[10px] font-mono font-bold text-amber-400">
                    Code: {selectedAffiliateForLanding.code}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAffiliateForLanding(null)}
                className="p-2 text-stone-400 hover:text-white rounded-xl hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <AffiliateLandingCustomizer
              affiliateId={selectedAffiliateForLanding.id}
              affiliateCode={selectedAffiliateForLanding.code}
              affiliateUserId={selectedAffiliateForLanding.userId}
              affiliateUserName={selectedAffiliateForLanding.userName}
              initialSettings={{
                landingPageTemplate: selectedAffiliateForLanding.landingPageTemplate,
                landingHeadline: selectedAffiliateForLanding.landingHeadline,
                landingBio: selectedAffiliateForLanding.landingBio,
                landingMotto: selectedAffiliateForLanding.landingMotto,
                featuredProductIds: selectedAffiliateForLanding.featuredProductIds
              }}
              availableProducts={availableProducts}
              isAdminEditing={true}
              onSaved={(updated) => {
                setAffiliates(prev => prev.map(a => a.id === selectedAffiliateForLanding.id ? { ...a, ...updated } : a));
                setFeedbackMsg({
                  type: 'success',
                  text: `Landing page settings for ${selectedAffiliateForLanding.userName} successfully published!`
                });
                setSelectedAffiliateForLanding(null);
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
        </div>
      )}
    </div>
  );
}
