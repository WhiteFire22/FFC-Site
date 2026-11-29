import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, where, getDocs, addDoc, updateDoc, doc } from 'firebase/firestore';
import { 
  X, 
  Send, 
  Mail, 
  Copy, 
  Check, 
  Sparkles, 
  Users, 
  Award, 
  Share2, 
  CheckCircle2, 
  Clock, 
  MessageSquare,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
  UserPlus,
  Search,
  Filter,
  CheckSquare,
  Square
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface AffiliateInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  inviterCode?: string;
  inviterName?: string;
  isAdmin?: boolean;
  initialTab?: 'email' | 'customers' | 'link' | 'history';
  preselectedCustomerEmail?: string;
}

interface SentInviteRecord {
  id: string;
  email: string;
  recipientUid?: string;
  recipientName?: string;
  invitedByCode: string;
  invitedByName: string;
  commissionRate: number;
  status: 'sent' | 'joined' | 'pending';
  sentAt: string;
}

interface CustomerUser {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: string;
  role?: string;
  isAffiliate: boolean;
  affiliateCode?: string;
  isInvited: boolean;
  inviteSentAt?: string;
  invitedRate?: number;
}

export default function AffiliateInviteModal({
  isOpen,
  onClose,
  inviterCode = 'ADMIN10',
  inviterName = 'Fantasy Forge Promoter Guild',
  isAdmin = false,
  initialTab,
  preselectedCustomerEmail
}: AffiliateInviteModalProps) {
  const [activeTab, setActiveTab] = useState<'email' | 'customers' | 'link' | 'history'>(
    initialTab || (isAdmin ? 'customers' : 'email')
  );

  // Email form state
  const [emailInput, setEmailInput] = useState(preselectedCustomerEmail || '');
  const [customNote, setCustomNote] = useState(
    `Hey! I'm inviting you to join our Affiliate & Promoter Network for custom family apparel. You'll earn up to 15% commission on every sale you bring in with your own custom discount link!`
  );
  const [offeredRate, setOfferedRate] = useState<number>(isAdmin ? 0.125 : 0.10); // 12.5% for admin invite, 10% standard

  // Loading & feedback states
  const [sending, setSending] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Copy states
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // Invitation history state
  const [sentInvites, setSentInvites] = useState<SentInviteRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Registered customers state (Admin only)
  const [customers, setCustomers] = useState<CustomerUser[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState<'all' | 'eligible' | 'invited' | 'active'>('all');
  const [selectedCustomerUids, setSelectedCustomerUids] = useState<string[]>([]);
  const [enrollingUid, setEnrollingUid] = useState<string | null>(null);

  const domain = window.location.origin;
  const inviteUrl = `${domain}/?view=affiliate&invitedBy=${encodeURIComponent(inviterCode)}&rate=${offeredRate}`;

  // Fetch invitation history from Firestore
  const fetchInviteHistory = async () => {
    setLoadingHistory(true);
    try {
      const q = query(
        collection(db, 'affiliate_invites'),
        where('invitedByCode', '==', inviterCode)
      );
      const snap = await getDocs(q);
      const list: SentInviteRecord[] = snap.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as SentInviteRecord[];

      list.sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
      setSentInvites(list);
    } catch (err) {
      console.warn("Could not fetch invite history:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Fetch registered customers for admin
  const fetchRegisteredCustomers = async () => {
    if (!isAdmin) return;
    setLoadingCustomers(true);
    try {
      // 1. Fetch users
      const usersSnap = await getDocs(collection(db, 'users'));
      // 2. Fetch existing affiliates
      const affSnap = await getDocs(collection(db, 'affiliates'));
      const activeAffs = affSnap.docs.map(d => d.data());
      // 3. Fetch invites
      const invitesSnap = await getDocs(collection(db, 'affiliate_invites'));
      const allInvites = invitesSnap.docs.map(d => d.data());

      const list: CustomerUser[] = [];
      usersSnap.docs.forEach(docSnap => {
        const d = docSnap.data();
        const email = (d.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) return;

        const isAff = activeAffs.find(a => 
          a.userId === docSnap.id || 
          (a.userEmail && a.userEmail.toLowerCase() === email)
        );

        const inviteMatch = allInvites.find(inv => 
          (inv.email && inv.email.toLowerCase() === email) ||
          inv.recipientUid === docSnap.id
        );

        list.push({
          uid: docSnap.id,
          email: d.email,
          displayName: d.displayName || d.name || email.split('@')[0],
          createdAt: d.createdAt,
          role: d.role || (d.isAdmin ? 'admin' : 'customer'),
          isAffiliate: !!isAff,
          affiliateCode: isAff?.code,
          isInvited: !isAff && !!inviteMatch,
          inviteSentAt: inviteMatch?.sentAt,
          invitedRate: inviteMatch?.commissionRate
        });
      });

      // Sort: active/eligible first
      list.sort((a, b) => {
        if (a.isAffiliate !== b.isAffiliate) return a.isAffiliate ? 1 : -1;
        return (a.displayName || '').localeCompare(b.displayName || '');
      });

      setCustomers(list);
    } catch (err) {
      console.error("Failed to load registered customers:", err);
    } finally {
      setLoadingCustomers(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchInviteHistory();
      if (isAdmin) {
        fetchRegisteredCustomers();
      }
      if (preselectedCustomerEmail) {
        setEmailInput(preselectedCustomerEmail);
      }
      if (initialTab) {
        setActiveTab(initialTab);
      }
    }
  }, [isOpen, inviterCode, isAdmin, initialTab, preselectedCustomerEmail]);

  if (!isOpen) return null;

  // Send Direct Email Invites
  const handleSendEmailInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const emails = emailInput
      .split(/[\n,\s]+/)
      .map(e => e.trim().toLowerCase())
      .filter(e => e.length > 3 && e.includes('@'));

    if (emails.length === 0) {
      setErrorMsg("Please enter at least one valid email address.");
      return;
    }

    setSending(true);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/affiliate/invite', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-role': isAdmin ? 'admin' : 'affiliate',
          'x-admin-mode': isAdmin ? 'true' : 'false',
          ...(auth.currentUser?.email ? { 'x-admin-email': auth.currentUser.email } : {}),
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          recipientEmails: emails,
          inviterCode,
          inviterName,
          customMessage: customNote,
          commissionRate: offeredRate
        })
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to issue invitation.");
      }

      const senderUid = auth.currentUser?.uid || null;
      for (const mail of emails) {
        await addDoc(collection(db, 'affiliate_invites'), {
          email: mail,
          invitedByUid: senderUid,
          invitedByCode: inviterCode,
          invitedByName: inviterName,
          commissionRate: offeredRate,
          status: (data.emailsSent && data.emailsSent > 0) ? 'sent' : 'pending',
          emailDelivered: Boolean(data.emailsSent && data.emailsSent > 0),
          sentAt: new Date().toISOString()
        });
      }

      if (data.emailsSent && data.emailsSent > 0) {
        setSuccessMsg(`🎉 Successfully sent ${data.emailsSent} invitation email(s) via Fantasy Forge Mailer! Check recipient inboxes.`);
      } else {
        setSuccessMsg(`📋 Recorded ${emails.length} invitation(s). Note: ${data.message || 'Email dispatch completed.'}`);
      }
      setEmailInput('');
      fetchInviteHistory();
      if (isAdmin) fetchRegisteredCustomers();
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred while sending invites.");
    } finally {
      setSending(false);
    }
  };

  // Invite Single Registered Customer
  const handleInviteSingleCustomer = async (cust: CustomerUser) => {
    setSending(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/affiliate/invite', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-role': isAdmin ? 'admin' : 'affiliate',
          'x-admin-mode': isAdmin ? 'true' : 'false',
          ...(auth.currentUser?.email ? { 'x-admin-email': auth.currentUser.email } : {}),
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          recipientEmails: [cust.email],
          inviterCode,
          inviterName,
          customMessage: customNote,
          commissionRate: offeredRate
        })
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to issue customer invite");

      await addDoc(collection(db, 'affiliate_invites'), {
        email: cust.email,
        recipientUid: cust.uid,
        recipientName: cust.displayName,
        invitedByUid: auth.currentUser?.uid || null,
        invitedByCode: inviterCode,
        invitedByName: inviterName,
        commissionRate: offeredRate,
        status: (data.emailsSent && data.emailsSent > 0) ? 'sent' : 'pending',
        emailDelivered: Boolean(data.emailsSent && data.emailsSent > 0),
        sentAt: new Date().toISOString()
      });

      // Update user doc
      await updateDoc(doc(db, 'users', cust.uid), {
        affiliateInviteStatus: 'invited',
        affiliateInvitedAt: new Date().toISOString(),
        affiliateInvitedRate: offeredRate
      }).catch(e => console.warn(e));

      if (data.emailsSent && data.emailsSent > 0) {
        setSuccessMsg(`🎉 Successfully emailed affiliate invite to registered customer ${cust.displayName} (${cust.email})!`);
      } else {
        setSuccessMsg(`📋 Invitation registered for ${cust.displayName}. Note: ${data.message || 'Email delivery completed.'}`);
      }
      fetchInviteHistory();
      fetchRegisteredCustomers();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to send invite to customer.");
    } finally {
      setSending(false);
    }
  };

  // Batch Invite Selected Registered Customers
  const handleBatchInviteSelectedCustomers = async () => {
    const targets = customers.filter(c => selectedCustomerUids.includes(c.uid) && !c.isAffiliate);
    if (targets.length === 0) return;

    setSending(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const emails = targets.map(c => c.email);
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch('/api/affiliate/invite', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-role': isAdmin ? 'admin' : 'affiliate',
          'x-admin-mode': isAdmin ? 'true' : 'false',
          ...(auth.currentUser?.email ? { 'x-admin-email': auth.currentUser.email } : {}),
          ...(idToken ? { 'Authorization': `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          recipientEmails: emails,
          inviterCode,
          inviterName,
          customMessage: customNote,
          commissionRate: offeredRate
        })
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to send batch invites");

      for (const cust of targets) {
        await addDoc(collection(db, 'affiliate_invites'), {
          email: cust.email,
          recipientUid: cust.uid,
          recipientName: cust.displayName,
          invitedByUid: auth.currentUser?.uid || null,
          invitedByCode: inviterCode,
          invitedByName: inviterName,
          commissionRate: offeredRate,
          status: (data.emailsSent && data.emailsSent > 0) ? 'sent' : 'pending',
          emailDelivered: Boolean(data.emailsSent && data.emailsSent > 0),
          sentAt: new Date().toISOString()
        });
      }

      if (data.emailsSent && data.emailsSent > 0) {
        setSuccessMsg(`🎉 Successfully sent ${data.emailsSent} invitation email(s) to registered customers!`);
      } else {
        setSuccessMsg(`📋 Issued invitations to ${targets.length} customers. Note: ${data.message || 'Email delivery completed.'}`);
      }
      setSelectedCustomerUids([]);
      fetchInviteHistory();
      fetchRegisteredCustomers();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to send batch invites.");
    } finally {
      setSending(false);
    }
  };

  // Fast-Track Enroll Customer (Immediately create affiliate document)
  const handleFastTrackEnrollCustomer = async (cust: CustomerUser) => {
    if (cust.isAffiliate) return;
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
        commissionRate: offeredRate,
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

      setSuccessMsg(`⭐ Enrolled ${cust.displayName} as active promoter with referral code: ${candidateCode}!`);
      fetchRegisteredCustomers();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to enroll customer.");
    } finally {
      setEnrollingUid(null);
    }
  };

  const handleOpenMailClient = () => {
    const emails = emailInput.trim();
    const subject = encodeURIComponent(`Invitation: Join the Fantasy Forge Affiliate Network!`);
    const body = encodeURIComponent(
      `${customNote}\n\n👉 Click here to register your affiliate account & claim your promo code:\n${inviteUrl}\n\nInvited by: ${inviterName} (${inviterCode})`
    );
    window.location.href = `mailto:${emails}?subject=${subject}&body=${body}`;
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyFormattedMessage = () => {
    const fullText = `🌟 You've been invited to become an official Fantasy Forge Brand Affiliate!\n\n${customNote}\n\nSign up in 30 seconds here: ${inviteUrl}`;
    navigator.clipboard.writeText(fullText);
    setCopiedMessage(true);
    setTimeout(() => setCopiedMessage(false), 2000);
  };

  // Filter registered customers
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

  const eligibleCount = customers.filter(c => !c.isAffiliate && !c.isInvited).length;
  const invitedCount = customers.filter(c => c.isInvited && !c.isAffiliate).length;
  const activeCount = customers.filter(c => c.isAffiliate).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white rounded-[36px] border border-gray-100 shadow-2xl w-full max-w-3xl overflow-hidden my-8 text-left"
      >
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-brand-primary via-indigo-600 to-purple-600 p-6 sm:p-8 text-white relative">
          <button 
            onClick={onClose}
            className="absolute top-6 right-6 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
          >
            <X size={20} />
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest text-amber-300 mb-3">
            <Users size={12} />
            Promoter Guild Network
          </span>

          <h3 className="text-2xl sm:text-3xl font-heading font-black tracking-tight">
            Invite Promoters & Affiliates
          </h3>
          <p className="text-xs text-white/80 mt-1 max-w-lg font-medium">
            {isAdmin ? (
              <>Invite registered store customers or external promoters to earn revenue share on referred apparel orders.</>
            ) : (
              <>Invite fellow creators, guild members, or advocates to register their own promoter link.</>
            )}
          </p>

          {/* Navigation Sub-Tabs */}
          <div className="flex flex-wrap gap-2 mt-6 pt-2 border-t border-white/10">
            {isAdmin && (
              <button
                onClick={() => setActiveTab('customers')}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                  activeTab === 'customers' ? "bg-white text-gray-900 shadow-sm" : "bg-white/10 text-white hover:bg-white/20"
                )}
              >
                <UserPlus size={14} />
                <span>Registered Customers ({customers.length})</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('email')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                activeTab === 'email' ? "bg-white text-gray-900 shadow-sm" : "bg-white/10 text-white hover:bg-white/20"
              )}
            >
              <Mail size={14} />
              <span>Direct Email Invite</span>
            </button>
            
            <button
              onClick={() => setActiveTab('link')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                activeTab === 'link' ? "bg-white text-gray-900 shadow-sm" : "bg-white/10 text-white hover:bg-white/20"
              )}
            >
              <Share2 size={14} />
              <span>Shareable Invite Link</span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                activeTab === 'history' ? "bg-white text-gray-900 shadow-sm" : "bg-white/10 text-white hover:bg-white/20"
              )}
            >
              <Clock size={14} />
              <span>History ({sentInvites.length})</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Feedback messages */}
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-bold flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: REGISTERED CUSTOMERS (ADMIN ONLY) */}
          {activeTab === 'customers' && isAdmin && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                    <UserPlus size={16} className="text-brand-primary" />
                    <span>Invite Registered Store Customers</span>
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Select existing registered users to invite into your affiliate network or fast-track enroll them.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchRegisteredCustomers}
                  className="text-xs font-bold text-brand-primary hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer"
                >
                  <RefreshCw size={12} className={cn(loadingCustomers && "animate-spin")} />
                  <span>Refresh Users</span>
                </button>
              </div>

              {/* Commission Tier Selector */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-600 block">
                  Commission Tier for Invited Customer(s)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { rate: 0.10, label: '10% Standard' },
                    { rate: 0.125, label: '12.5% Silver' },
                    { rate: 0.15, label: '15% VIP Admin' },
                  ].map((tier) => (
                    <button
                      key={tier.rate}
                      type="button"
                      onClick={() => setOfferedRate(tier.rate)}
                      className={cn(
                        "py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center",
                        offeredRate === tier.rate 
                          ? "bg-brand-primary text-white border-brand-primary shadow-xs" 
                          : "bg-white border-gray-200 text-gray-700 hover:bg-gray-100"
                      )}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search & Status Filters */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search registered customers by name or email..."
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:outline-none focus:border-brand-primary"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setCustomerFilter('all')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border",
                      customerFilter === 'all' 
                        ? "bg-gray-900 text-white border-gray-900" 
                        : "bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200"
                    )}
                  >
                    All ({customers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerFilter('eligible')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border",
                      customerFilter === 'eligible' 
                        ? "bg-brand-primary text-white border-brand-primary" 
                        : "bg-brand-primary/10 text-brand-primary border-brand-primary/20 hover:bg-brand-primary/20"
                    )}
                  >
                    Ready to Invite ({eligibleCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerFilter('invited')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border",
                      customerFilter === 'invited' 
                        ? "bg-amber-500 text-white border-amber-500" 
                        : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                    )}
                  >
                    Invited ({invitedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerFilter('active')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border",
                      customerFilter === 'active' 
                        ? "bg-emerald-600 text-white border-emerald-600" 
                        : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                    )}
                  >
                    Active Promoters ({activeCount})
                  </button>
                </div>
              </div>

              {/* Batch Actions Bar */}
              {selectedCustomerUids.length > 0 && (
                <div className="p-3 bg-brand-primary/10 border border-brand-primary/20 rounded-2xl flex items-center justify-between gap-3 animate-fadeIn">
                  <span className="text-xs font-bold text-brand-primary">
                    {selectedCustomerUids.length} customer(s) selected
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerUids([])}
                      className="px-2.5 py-1 text-xs text-gray-500 hover:text-gray-800 font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={handleBatchInviteSelectedCustomers}
                      disabled={sending}
                      className="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-sm hover:bg-brand-primary/95 flex items-center gap-1.5"
                    >
                      <Send size={13} />
                      <span>{sending ? 'Sending...' : `Invite Selected (${selectedCustomerUids.length})`}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Customers List Table */}
              <div className="border border-gray-100 rounded-2xl overflow-hidden max-h-[320px] overflow-y-auto divide-y divide-gray-100">
                {loadingCustomers ? (
                  <div className="p-8 text-center text-gray-400 text-xs flex flex-col items-center gap-2">
                    <div className="w-6 h-6 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
                    <span>Loading registered customers...</span>
                  </div>
                ) : filteredCustomers.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 text-xs">
                    No registered customers match current filter.
                  </div>
                ) : (
                  filteredCustomers.map((cust) => {
                    const isSelected = selectedCustomerUids.includes(cust.uid);
                    return (
                      <div 
                        key={cust.uid} 
                        className={cn(
                          "p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors",
                          isSelected ? "bg-brand-primary/5" : "bg-white hover:bg-gray-50/80"
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {!cust.isAffiliate && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedCustomerUids(prev => prev.filter(u => u !== cust.uid));
                                } else {
                                  setSelectedCustomerUids(prev => [...prev, cust.uid]);
                                }
                              }}
                              className="text-gray-400 hover:text-brand-primary cursor-pointer shrink-0"
                            >
                              {isSelected ? <CheckSquare size={17} className="text-brand-primary" /> : <Square size={17} />}
                            </button>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-900 truncate">
                                {cust.displayName}
                              </span>
                              {cust.isAffiliate ? (
                                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[9px] font-black uppercase">
                                  Promoter: {cust.affiliateCode}
                                </span>
                              ) : cust.isInvited ? (
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[9px] font-black uppercase">
                                  Invite Sent
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-[9px] font-bold uppercase">
                                  Customer
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-gray-500 font-mono block truncate">
                              {cust.email}
                            </span>
                          </div>
                        </div>

                        {/* Actions for customer */}
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                          {!cust.isAffiliate && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleInviteSingleCustomer(cust)}
                                disabled={sending}
                                className="px-3 py-1.5 bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                              >
                                <Send size={11} />
                                <span>{cust.isInvited ? "Resend Invite" : "Invite"}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleFastTrackEnrollCustomer(cust)}
                                disabled={enrollingUid === cust.uid}
                                className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1"
                                title="Instantly activate as promoter without form"
                              >
                                <Sparkles size={11} />
                                <span>{enrollingUid === cust.uid ? "Enrolling..." : "Fast-Track Enroll"}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const personalUrl = `${domain}/?view=affiliate&invitedBy=${encodeURIComponent(inviterCode)}&rate=${offeredRate}&customerEmail=${encodeURIComponent(cust.email)}`;
                                  navigator.clipboard.writeText(personalUrl);
                                  setSuccessMsg(`📋 Copied personalized affiliate registration link for ${cust.displayName}!`);
                                }}
                                className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors cursor-pointer"
                                title="Copy Personalized Invite Link"
                              >
                                <Copy size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: DIRECT EMAIL INVITE */}
          {activeTab === 'email' && (
            <form onSubmit={handleSendEmailInvites} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                  Recipient Email Address(es)
                </label>
                <textarea
                  rows={2}
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="e.g. sarah@creator.com, Alex.influencer@gmail.com"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-mono text-gray-800 focus:outline-none focus:border-brand-primary"
                />
                <p className="text-[10px] text-gray-400 mt-1">Separate multiple email addresses with commas or line breaks.</p>
              </div>

              {isAdmin && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                    Starting Commission Tier Offered
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { rate: 0.10, label: 'Standard Tier', desc: '10% Revenue Share' },
                      { rate: 0.125, label: 'Silver Tier', desc: '12.5% Revenue Share' },
                      { rate: 0.15, label: 'VIP Partner', desc: '15.0% Revenue Share' },
                    ].map((tier) => (
                      <button
                        key={tier.rate}
                        type="button"
                        onClick={() => setOfferedRate(tier.rate)}
                        className={cn(
                          "p-3 rounded-2xl border text-left transition-all cursor-pointer",
                          offeredRate === tier.rate 
                            ? "bg-brand-primary/5 border-brand-primary ring-2 ring-brand-primary/20 text-gray-900" 
                            : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                        )}
                      >
                        <p className="text-xs font-black">{tier.label}</p>
                        <p className="text-[10px] text-brand-primary font-bold">{tier.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                  Personal Invitation Message
                </label>
                <textarea
                  rows={3}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs text-gray-800 focus:outline-none focus:border-brand-primary"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleOpenMailClient}
                  className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2"
                >
                  <ExternalLink size={14} />
                  <span>Open Local Mail Client</span>
                </button>

                <button
                  type="submit"
                  disabled={sending}
                  className="px-6 py-3 bg-brand-primary hover:bg-brand-primary/95 text-white font-black text-xs rounded-2xl shadow-lg shadow-brand-primary/20 transition-all cursor-pointer flex items-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  <Send size={14} />
                  <span>{sending ? 'Issuing Invites...' : 'Send Invitation Email'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: SHAREABLE INVITE LINK */}
          {activeTab === 'link' && (
            <div className="space-y-6">
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Direct Registration Invite Link</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-mono text-brand-primary font-bold focus:outline-none"
                  />
                  <button
                    onClick={handleCopyLink}
                    className="px-4 py-2 bg-brand-primary text-white text-xs font-black rounded-xl hover:bg-brand-primary/90 transition-all cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[10px] text-gray-400">
                  Anyone who registers via this link will automatically be marked as invited by <strong>{inviterName} ({inviterCode})</strong>.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Social DM / WhatsApp Pre-Formatted Copy
                </label>
                <div className="p-4 bg-gray-900 text-gray-100 rounded-2xl text-xs font-mono leading-relaxed relative">
                  <p>🌟 You've been invited to become an official Fantasy Forge Brand Affiliate!</p>
                  <p className="text-gray-400 mt-2">{customNote}</p>
                  <p className="text-amber-400 font-bold mt-2">Sign up here: {inviteUrl}</p>

                  <button
                    onClick={handleCopyFormattedMessage}
                    className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2"
                  >
                    {copiedMessage ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                    <span>{copiedMessage ? 'Copied Social Text!' : 'Copy Social Text'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: INVITE HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Previously Issued Invitations ({sentInvites.length})
                </h4>
                <button
                  onClick={fetchInviteHistory}
                  className="text-xs text-brand-primary font-bold hover:underline flex items-center gap-1"
                >
                  <RefreshCw size={12} className={loadingHistory ? "animate-spin" : ""} />
                  Refresh
                </button>
              </div>

              {sentInvites.length === 0 ? (
                <div className="py-12 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-400 text-xs">
                  No direct invitations issued yet.
                </div>
              ) : (
                <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden max-h-[300px] overflow-y-auto">
                  {sentInvites.map((inv) => (
                    <div key={inv.id} className="p-3 bg-white hover:bg-gray-50/80 flex items-center justify-between text-xs transition-colors">
                      <div className="min-w-0 pr-2">
                        <p className="font-bold text-gray-900 truncate">
                          {inv.recipientName ? `${inv.recipientName} (${inv.email})` : inv.email}
                        </p>
                        <p className="text-[10px] text-gray-400">
                          {(inv.commissionRate * 100).toFixed(1)}% Tier • Sent {new Date(inv.sentAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={cn(
                          "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider",
                          inv.status === 'joined' 
                            ? "bg-emerald-100 text-emerald-800" 
                            : "bg-amber-100 text-amber-800"
                        )}>
                          {inv.status === 'joined' ? 'Registered' : 'Invite Sent'}
                        </span>

                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(`${domain}/?view=affiliate&invitedBy=${inviterCode}&rate=${inv.commissionRate || offeredRate}`);
                            alert(`Copied signup link for ${inv.email}`);
                          }}
                          className="p-1.5 text-gray-400 hover:text-brand-primary hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                          title="Copy Direct Link"
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
