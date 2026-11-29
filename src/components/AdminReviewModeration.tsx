import React, { useState, useEffect } from 'react';
import { 
  collection, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  Star, 
  Check, 
  X, 
  ShieldCheck, 
  AlertTriangle, 
  Search, 
  Filter, 
  Trash2, 
  RefreshCw, 
  MessageSquare, 
  CheckCircle2, 
  XCircle, 
  ShieldAlert,
  Sparkles,
  ExternalLink,
  SlidersHorizontal,
  ThumbsUp,
  ThumbsDown,
  Info,
  User
} from 'lucide-react';
import { cn } from '../lib/utils';
import { scanReviewContent, SafetyScanResult } from '../utils/reviewSafetyScanner';
import AdminGoogleReviewsManager from './AdminGoogleReviewsManager';
import { GoogleGIcon } from './GoogleReviewsModal';

interface ReviewItem {
  id: string;
  productId: string;
  rating: number;
  title: string;
  comment: string;
  authorName: string;
  authorEmail?: string;
  authorUid?: string;
  createdAt: string;
  status?: 'pending' | 'approved' | 'rejected';
  safetyFlags?: string[];
  safetyScore?: 'clean' | 'flagged' | 'rejected';
  moderationNotes?: string;
  rejectReason?: string;
  productName?: string;
}

interface AdminReviewModerationProps {
  onNavigateToProduct?: (productId: string | number) => void;
}

export default function AdminReviewModeration({ onNavigateToProduct }: AdminReviewModerationProps) {
  const [reviewSource, setReviewSource] = useState<'store' | 'google'>('store');
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRating, setFilterRating] = useState<string>('all');
  const [userTypeFilter, setUserTypeFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rejectModalItem, setRejectModalItem] = useState<ReviewItem | null>(null);
  const [rejectReason, setRejectReason] = useState('Violates community guidelines / inappropriate language');
  const [customRejectReason, setCustomRejectReason] = useState('');

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const qSnap = await getDocs(collection(db, 'reviews'));
      const list: ReviewItem[] = qSnap.docs.map(d => {
        const data = d.data() as any;
        // If review lacks safety assessment, run scanner on the fly
        let score = data.safetyScore;
        let flags = data.safetyFlags;
        if (!score || !flags) {
          const scan = scanReviewContent(data.comment || '', data.title || '', data.authorName || '');
          score = scan.safetyScore;
          flags = scan.safetyFlags;
        }

        return {
          id: d.id,
          productId: data.productId || '1',
          rating: Number(data.rating || 5),
          title: data.title || '',
          comment: data.comment || '',
          authorName: data.authorName || 'Adventurer',
          authorEmail: data.authorEmail || '',
          authorUid: data.authorUid || '',
          createdAt: data.createdAt || new Date().toISOString(),
          status: data.status || 'pending', // Default to pending for verification
          safetyFlags: flags,
          safetyScore: score,
          moderationNotes: data.moderationNotes || '',
          rejectReason: data.rejectReason || '',
          productName: data.productName || `Product #${data.productId}`
        };
      });

      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setReviews(list);
    } catch (err) {
      console.error("Error fetching reviews for moderation:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleApprove = async (id: string) => {
    setActioningId(id);
    try {
      const docRef = doc(db, 'reviews', id);
      await updateDoc(docRef, {
        status: 'approved',
        moderationNotes: 'Approved by guild curator',
        reviewedAt: new Date().toISOString()
      });
      setReviews(prev => prev.map(r => r.id === id ? { ...r, status: 'approved' } : r));
    } catch (err) {
      console.error("Error approving review:", err);
    } finally {
      setActioningId(null);
    }
  };

  const handleExecuteReject = async () => {
    if (!rejectModalItem) return;
    const id = rejectModalItem.id;
    setActioningId(id);
    try {
      const finalReason = rejectReason === 'Other' && customRejectReason.trim()
        ? customRejectReason.trim()
        : rejectReason;

      const docRef = doc(db, 'reviews', id);
      await updateDoc(docRef, {
        status: 'rejected',
        rejectReason: finalReason,
        reviewedAt: new Date().toISOString()
      });

      setReviews(prev => prev.map(r => r.id === id ? { ...r, status: 'rejected', rejectReason: finalReason } : r));
      setRejectModalItem(null);
      setCustomRejectReason('');
    } catch (err) {
      console.error("Error rejecting review:", err);
    } finally {
      setActioningId(null);
    }
  };

  const isRegisteredReview = (r: ReviewItem) => {
    return Boolean(r.authorUid && r.authorUid.trim() !== '' && r.authorUid !== 'guest' && r.authorUid !== 'anonymous');
  };

  const handleDelete = async (id: string) => {
    setActioningId(id);
    try {
      const docRef = doc(db, 'reviews', id);
      await deleteDoc(docRef);
      setReviews(prev => prev.filter(r => r.id !== id));
      setSelectedIds(prev => prev.filter(sId => sId !== id));
    } catch (err) {
      console.error("Error deleting review:", err);
    } finally {
      setActioningId(null);
    }
  };

  const handlePurgeGuestReviews = async () => {
    const guestReviews = reviews.filter(r => !isRegisteredReview(r));
    if (guestReviews.length === 0) return;
    setLoading(true);
    try {
      for (const r of guestReviews) {
        await deleteDoc(doc(db, 'reviews', r.id));
      }
      setReviews(prev => prev.filter(r => isRegisteredReview(r)));
      setSelectedIds(prev => prev.filter(id => !guestReviews.some(g => g.id === id)));
    } catch (err) {
      console.error("Error purging non-registered reviews:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleBulkApprove = async () => {
    const toApprove = selectedIds.length > 0
      ? selectedIds
      : reviews.filter(r => r.status === 'pending').map(r => r.id);

    if (toApprove.length === 0) return;

    setLoading(true);
    try {
      for (const id of toApprove) {
        await updateDoc(doc(db, 'reviews', id), {
          status: 'approved',
          moderationNotes: 'Bulk approved by guild curator',
          reviewedAt: new Date().toISOString()
        });
      }
      setReviews(prev => prev.map(r => toApprove.includes(r.id) ? { ...r, status: 'approved' } : r));
      setSelectedIds([]);
    } catch (err) {
      console.error("Error bulk approving reviews:", err);
    } finally {
      setLoading(false);
    }
  };

  // Metrics
  const pendingCount = reviews.filter(r => r.status === 'pending').length;
  const approvedCount = reviews.filter(r => r.status === 'approved').length;
  const rejectedCount = reviews.filter(r => r.status === 'rejected').length;
  const flaggedCount = reviews.filter(r => r.safetyScore === 'flagged' || (r.safetyFlags && r.safetyFlags.length > 0 && !r.safetyFlags.includes('clean'))).length;
  const guestCount = reviews.filter(r => !isRegisteredReview(r)).length;
  const registeredCount = reviews.filter(r => isRegisteredReview(r)).length;
  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '5.0';

  // Filtered reviews
  const filteredReviews = reviews.filter(r => {
    if (activeTab === 'pending' && r.status !== 'pending') return false;
    if (activeTab === 'approved' && r.status !== 'approved') return false;
    if (activeTab === 'rejected' && r.status !== 'rejected') return false;

    if (filterRating !== 'all' && r.rating !== Number(filterRating)) return false;

    if (userTypeFilter === 'registered' && !isRegisteredReview(r)) return false;
    if (userTypeFilter === 'guest' && isRegisteredReview(r)) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchComment = r.comment.toLowerCase().includes(q);
      const matchTitle = r.title.toLowerCase().includes(q);
      const matchAuthor = r.authorName.toLowerCase().includes(q);
      const matchProduct = (r.productName || '').toLowerCase().includes(q);
      if (!matchComment && !matchTitle && !matchAuthor && !matchProduct) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Review Source Switcher */}
      <div className="flex items-center gap-2 p-1.5 bg-stone-900 border border-stone-800 rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setReviewSource('store')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer",
            reviewSource === 'store'
              ? "bg-amber-500 text-stone-950 font-black shadow-md"
              : "text-stone-400 hover:text-stone-200 hover:bg-stone-800"
          )}
        >
          <MessageSquare size={14} />
          <span>Product Reviews Moderation</span>
        </button>

        <button
          type="button"
          onClick={() => setReviewSource('google')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer",
            reviewSource === 'google'
              ? "bg-amber-500 text-stone-950 font-black shadow-md"
              : "text-stone-400 hover:text-stone-200 hover:bg-stone-800"
          )}
        >
          <GoogleGIcon className="w-4 h-4" />
          <span>Google Reviews & Business Profile</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-stone-800 text-amber-300 border border-amber-500/30">
            Live
          </span>
        </button>
      </div>

      {reviewSource === 'google' ? (
        <AdminGoogleReviewsManager />
      ) : (
        <>
          {/* Top Banner / Explanation */}
          <div className="bg-stone-900/80 border border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-black uppercase tracking-wider font-mono mb-2">
              <ShieldCheck size={14} />
              <span>Review Verification & Safety Guard</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-stone-100 font-heading">
              Customer Reviews Moderation Hub
            </h2>
            <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-2xl">
              All submitted reviews undergo automated community safety filtering before appearing on product pages. 
              Curators can examine comments, inspect automated safety assessments, approve genuine feedback, or reject inappropriate posts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchReviews}
              className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh Queue</span>
            </button>
            {guestCount > 0 && (
              <button
                onClick={handlePurgeGuestReviews}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all shadow-lg hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer"
                title="Delete all reviews not submitted by registered accounts"
              >
                <Trash2 size={14} />
                <span>Purge Non-Registered Reviews ({guestCount})</span>
              </button>
            )}
            {pendingCount > 0 && (
              <button
                onClick={handleBulkApprove}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-black transition-all shadow-lg hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 size={14} />
                <span>Approve All Pending ({pendingCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 pt-6 border-t border-stone-800/80">
          <div className="bg-stone-950/60 p-3.5 rounded-2xl border border-stone-800">
            <div className="text-[10px] font-bold text-stone-400 uppercase font-mono">Total Reviews</div>
            <div className="text-xl font-black text-stone-100 mt-0.5">{reviews.length}</div>
          </div>
          <div className="bg-amber-950/20 p-3.5 rounded-2xl border border-amber-500/30">
            <div className="text-[10px] font-bold text-amber-300 uppercase font-mono flex items-center gap-1">
              <MessageSquare size={11} />
              <span>Pending Review</span>
            </div>
            <div className="text-xl font-black text-amber-400 mt-0.5">{pendingCount}</div>
          </div>
          <div className="bg-emerald-950/20 p-3.5 rounded-2xl border border-emerald-500/30">
            <div className="text-[10px] font-bold text-emerald-300 uppercase font-mono flex items-center gap-1">
              <Check size={11} />
              <span>Approved (Live)</span>
            </div>
            <div className="text-xl font-black text-emerald-400 mt-0.5">{approvedCount}</div>
          </div>
          <div className="bg-rose-950/20 p-3.5 rounded-2xl border border-rose-500/30">
            <div className="text-[10px] font-bold text-rose-300 uppercase font-mono flex items-center gap-1">
              <X size={11} />
              <span>Rejected / Hidden</span>
            </div>
            <div className="text-xl font-black text-rose-400 mt-0.5">{rejectedCount}</div>
          </div>
          <div className="bg-purple-950/20 p-3.5 rounded-2xl border border-purple-500/30 col-span-2 sm:col-span-1">
            <div className="text-[10px] font-bold text-purple-300 uppercase font-mono flex items-center gap-1">
              <Star size={11} className="text-amber-400 fill-amber-400" />
              <span>Average Rating</span>
            </div>
            <div className="text-xl font-black text-purple-300 mt-0.5">{avgRating} / 5.0</div>
          </div>
        </div>
      </div>

      {/* Tabs & Search Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-stone-900/60 p-3 rounded-2xl border border-stone-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveTab('pending')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'pending'
                ? "bg-amber-500 text-stone-950 shadow-md font-black"
                : "text-stone-400 hover:text-stone-200 hover:bg-stone-800"
            )}
          >
            <span>Pending Moderation</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px]",
              activeTab === 'pending' ? "bg-stone-950 text-amber-400" : "bg-stone-800 text-stone-300"
            )}>
              {pendingCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('approved')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'approved'
                ? "bg-emerald-500 text-stone-950 shadow-md font-black"
                : "text-stone-400 hover:text-stone-200 hover:bg-stone-800"
            )}
          >
            <span>Approved</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px]",
              activeTab === 'approved' ? "bg-stone-950 text-emerald-400" : "bg-stone-800 text-stone-300"
            )}>
              {approvedCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('rejected')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'rejected'
                ? "bg-rose-500 text-stone-950 shadow-md font-black"
                : "text-stone-400 hover:text-stone-200 hover:bg-stone-800"
            )}
          >
            <span>Rejected / Blocked</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px]",
              activeTab === 'rejected' ? "bg-stone-950 text-rose-400" : "bg-stone-800 text-stone-300"
            )}>
              {rejectedCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('all')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'all'
                ? "bg-stone-100 text-stone-950 shadow-md font-black"
                : "text-stone-400 hover:text-stone-200 hover:bg-stone-800"
            )}
          >
            <span>All ({reviews.length})</span>
          </button>
        </div>

        {/* Search & Rating Filter */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-56">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search comments, reviewers..."
              className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
            />
          </div>

          <select
            value={filterRating}
            onChange={(e) => setFilterRating(e.target.value)}
            className="bg-stone-950 border border-stone-800 rounded-xl px-2.5 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="all">All Stars</option>
            <option value="5">⭐⭐⭐⭐⭐ (5 Stars)</option>
            <option value="4">⭐⭐⭐⭐ (4 Stars)</option>
            <option value="3">⭐⭐⭐ (3 Stars)</option>
            <option value="2">⭐⭐ (2 Stars)</option>
            <option value="1">⭐ (1 Star)</option>
          </select>

          <select
            value={userTypeFilter}
            onChange={(e) => setUserTypeFilter(e.target.value as any)}
            className="bg-stone-950 border border-stone-800 rounded-xl px-2.5 py-1.5 text-xs text-stone-200 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="all">All Authors</option>
            <option value="registered">🛡️ Registered ({registeredCount})</option>
            <option value="guest">👤 Guest / Non-Registered ({guestCount})</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="p-12 text-center text-stone-500 text-xs">
          <RefreshCw size={24} className="animate-spin mx-auto text-amber-500 mb-2" />
          <span>Loading customer reviews queue...</span>
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="p-12 bg-stone-900/40 border border-stone-800/80 rounded-3xl text-center">
          <MessageSquare size={32} className="mx-auto text-stone-600 mb-2" />
          <h4 className="text-sm font-bold text-stone-300">No customer reviews in this view</h4>
          <p className="text-xs text-stone-500 mt-1">
            {searchQuery ? "Try clearing your search filters." : "All submitted reviews have been addressed."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReviews.map((r) => {
            const isActioning = actioningId === r.id;
            const isClean = r.safetyScore === 'clean';
            const isFlagged = r.safetyScore === 'flagged';
            const isRejectedAuto = r.safetyScore === 'rejected';

            return (
              <div
                key={r.id}
                className={cn(
                  "p-5 rounded-3xl border transition-all bg-stone-900/80 hover:border-stone-700 space-y-3",
                  r.status === 'pending' ? "border-amber-500/30" : "border-stone-800",
                  r.status === 'rejected' && "opacity-75 bg-rose-950/10 border-rose-900/30"
                )}
              >
                {/* Review Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3">
                    {/* Star Rating Display */}
                    <div className="flex items-center gap-0.5 bg-stone-950 px-2.5 py-1 rounded-xl border border-stone-800">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={12}
                          className={cn(
                            s <= r.rating ? "text-amber-400 fill-amber-400" : "text-stone-700"
                          )}
                        />
                      ))}
                      <span className="text-[11px] font-black text-amber-300 ml-1 font-mono">{r.rating}.0</span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-stone-200">{r.authorName}</span>
                        {r.authorEmail && (
                          <span className="text-[11px] text-stone-500 font-mono">({r.authorEmail})</span>
                        )}
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {new Date(r.createdAt).toLocaleDateString(undefined, { 
                          month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' 
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Badges: Status & Automated Safety Scanner Result */}
                  <div className="flex items-center gap-2">
                    {/* Automated scanner assessment */}
                    {isClean && (
                      <span className="bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 font-mono">
                        <Check size={11} className="text-emerald-400" />
                        <span>Auto-Scan: Clean</span>
                      </span>
                    )}
                    {isFlagged && (
                      <span className="bg-amber-950/80 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 font-mono">
                        <AlertTriangle size={11} className="text-amber-400" />
                        <span>Curator Flagged</span>
                      </span>
                    )}
                    {isRejectedAuto && (
                      <span className="bg-rose-950/80 text-rose-300 border border-rose-500/40 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 font-mono">
                        <ShieldAlert size={11} className="text-rose-400" />
                        <span>Blocked Terms</span>
                      </span>
                    )}

                    {/* Author registration badge */}
                    {isRegisteredReview(r) ? (
                      <span className="bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 font-mono">
                        <ShieldCheck size={11} className="text-emerald-400" />
                        <span>Registered Member</span>
                      </span>
                    ) : (
                      <span className="bg-stone-800 text-stone-300 border border-stone-700 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 font-mono">
                        <User size={11} className="text-amber-400" />
                        <span>Guest / Non-Registered</span>
                      </span>
                    )}

                    {/* Status Pill */}
                    <span className={cn(
                      "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider font-mono",
                      r.status === 'approved' && "bg-emerald-900/60 text-emerald-300 border border-emerald-500/40",
                      r.status === 'pending' && "bg-amber-900/60 text-amber-300 border border-amber-500/40 animate-pulse",
                      r.status === 'rejected' && "bg-rose-900/60 text-rose-300 border border-rose-500/40"
                    )}>
                      {r.status === 'approved' ? '✓ Live on Store' : r.status === 'pending' ? '⏳ Pending Approval' : '✕ Rejected'}
                    </span>
                  </div>
                </div>

                {/* Content body */}
                <div className="bg-stone-950/70 p-3.5 rounded-2xl border border-stone-800/80">
                  {r.title && (
                    <h4 className="text-xs font-black text-amber-400 font-heading mb-1">
                      "{r.title}"
                    </h4>
                  )}
                  <p className="text-xs text-stone-200 leading-relaxed">
                    {r.comment}
                  </p>

                  {/* Safety scanner flags if any */}
                  {r.safetyFlags && r.safetyFlags.length > 0 && !r.safetyFlags.includes('clean') && (
                    <div className="mt-2 pt-2 border-t border-stone-800/80 flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] text-stone-400 font-mono font-bold">Flags:</span>
                      {r.safetyFlags.map((flag, fIdx) => (
                        <span key={fIdx} className="bg-stone-900 text-amber-300 text-[9px] px-2 py-0.5 rounded-md border border-amber-500/20 font-mono">
                          {flag}
                        </span>
                      ))}
                    </div>
                  )}

                  {r.rejectReason && (
                    <div className="mt-2 pt-2 border-t border-rose-900/30 text-[11px] text-rose-300 flex items-center gap-1.5">
                      <XCircle size={12} className="text-rose-400 shrink-0" />
                      <span><strong>Rejection Note:</strong> {r.rejectReason}</span>
                    </div>
                  )}
                </div>

                {/* Action Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] text-stone-400 flex items-center gap-1">
                    <span className="font-bold text-stone-300">Target Product:</span>
                    <span className="text-amber-400 font-mono">ID #{r.productId}</span>
                    {onNavigateToProduct && (
                      <button
                        onClick={() => onNavigateToProduct(r.productId)}
                        className="text-[10px] text-brand-primary hover:underline flex items-center gap-0.5 ml-1"
                      >
                        <span>View Product</span>
                        <ExternalLink size={9} />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {r.status !== 'approved' && (
                      <button
                        onClick={() => handleApprove(r.id)}
                        disabled={isActioning}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-black transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Approve and publish to public product page"
                      >
                        <Check size={13} />
                        <span>Approve</span>
                      </button>
                    )}

                    {r.status !== 'rejected' && (
                      <button
                        onClick={() => setRejectModalItem(r)}
                        disabled={isActioning}
                        className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-rose-950/50 hover:text-rose-300 text-stone-300 text-xs font-bold transition-all flex items-center gap-1 border border-stone-700 cursor-pointer disabled:opacity-50"
                        title="Reject review with explanation"
                      >
                        <X size={13} />
                        <span>Reject</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleDelete(r.id)}
                      disabled={isActioning}
                      className="p-1.5 rounded-xl text-stone-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
                      title="Delete review permanently"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/80 backdrop-blur-md">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-stone-100 font-heading flex items-center gap-2">
                <ShieldAlert size={16} className="text-rose-400" />
                <span>Reject Customer Review</span>
              </h3>
              <button
                onClick={() => setRejectModalItem(null)}
                className="text-stone-500 hover:text-stone-300 p-1"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-stone-400">
              Select the primary reason for rejecting this review. It will be hidden from public product walls.
            </p>

            <div className="space-y-2">
              {[
                "Violates community guidelines / inappropriate language",
                "Contains external web links or promotional spam",
                "Irrelevant or off-topic content",
                "Suspected fake / malicious review",
                "Other"
              ].map((reason) => (
                <label
                  key={reason}
                  onClick={() => setRejectReason(reason)}
                  className={cn(
                    "flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors",
                    rejectReason === reason 
                      ? "bg-rose-950/40 border-rose-500/50 text-rose-200" 
                      : "bg-stone-950 border-stone-800 text-stone-300 hover:bg-stone-800"
                  )}
                >
                  <input
                    type="radio"
                    name="rejectReason"
                    checked={rejectReason === reason}
                    onChange={() => setRejectReason(reason)}
                    className="accent-rose-500"
                  />
                  <span>{reason}</span>
                </label>
              ))}

              {rejectReason === 'Other' && (
                <textarea
                  value={customRejectReason}
                  onChange={(e) => setCustomRejectReason(e.target.value)}
                  placeholder="Specify custom reason..."
                  rows={2}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl p-2.5 text-xs text-stone-200 focus:outline-none focus:border-rose-500"
                />
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setRejectModalItem(null)}
                className="px-4 py-2 rounded-xl text-stone-400 hover:text-stone-200 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteReject}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all shadow-lg"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
      </>
    )}
  </div>
);
}
