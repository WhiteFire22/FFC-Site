import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  collectionGroup, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  MessageSquare, 
  Check, 
  X, 
  ShieldAlert, 
  ShieldCheck, 
  AlertTriangle, 
  Search, 
  Filter, 
  Trash2, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  ExternalLink, 
  Sparkles, 
  Clock, 
  User, 
  Mail, 
  BookOpen,
  Eye,
  EyeOff,
  Flag,
  CheckSquare,
  Square
} from 'lucide-react';
import { cn } from '../lib/utils';
import { scanReviewContent, SafetyScanResult } from '../utils/reviewSafetyScanner';

export interface BlogCommentItem {
  id: string;
  postId: string;
  postTitle?: string;
  content: string;
  authorName: string;
  authorEmail?: string | null;
  authorUid?: string | null;
  authorPhotoURL?: string;
  isFlagged: boolean;
  flaggedAt?: string;
  flaggedBy?: string;
  unflaggedAt?: string;
  unflaggedBy?: string;
  safetyScore?: 'clean' | 'flagged' | 'rejected';
  safetyFlags?: string[];
  safetyDetails?: string;
  autoModerated?: boolean;
  moderationReason?: string;
  createdAt: string;
}

interface AdminBlogCommentsProps {
  onNavigateToPost?: (postId: string) => void;
}

export default function AdminBlogComments({ onNavigateToPost }: AdminBlogCommentsProps) {
  const [comments, setComments] = useState<BlogCommentItem[]>([]);
  const [postMap, setPostMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'automoderated' | 'all'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPostId, setSelectedPostId] = useState<string>('all');
  const [authorTypeFilter, setAuthorTypeFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMessage({ text, type });
    setTimeout(() => {
      setFeedbackMessage(null);
    }, 3500);
  };

  // Fetch posts to populate title mapping and fallback comments
  const fetchAllComments = async () => {
    setLoading(true);
    try {
      // 1. Fetch posts map
      const postsMap: Record<string, string> = {};
      const postsList: { id: string; title: string }[] = [];
      try {
        const postsSnap = await getDocs(collection(db, 'posts'));
        postsSnap.docs.forEach(d => {
          const data = d.data();
          const title = data.title || `Post #${d.id}`;
          postsMap[d.id] = title;
          postsList.push({ id: d.id, title });
        });
      } catch (err) {
        console.warn("Could not fetch posts list for titles:", err);
      }
      setPostMap(postsMap);

      // 2. Fetch comments across posts
      let loadedComments: BlogCommentItem[] = [];

      // Try collectionGroup first
      try {
        const groupSnap = await getDocs(collectionGroup(db, 'comments'));
        if (!groupSnap.empty) {
          loadedComments = groupSnap.docs.map(docSnap => {
            const data = docSnap.data();
            const parentPostId = data.postId || docSnap.ref.parent.parent?.id || 'unknown';
            
            // Run safety check if missing
            let score = data.safetyScore;
            let flags = data.safetyFlags;
            let details = data.safetyDetails;
            if (!score) {
              const scan = scanReviewContent(data.content || '', postsMap[parentPostId] || '', data.authorName || '');
              score = scan.safetyScore;
              flags = scan.safetyFlags;
              details = scan.details;
            }

            return {
              id: docSnap.id,
              postId: parentPostId,
              postTitle: postsMap[parentPostId] || `Post #${parentPostId}`,
              content: data.content || '',
              authorName: data.authorName || 'Anonymous Explorer',
              authorEmail: data.authorEmail || null,
              authorUid: data.authorUid || null,
              authorPhotoURL: data.authorPhotoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(data.authorName || 'user')}`,
              isFlagged: Boolean(data.isFlagged || data.flagged),
              flaggedAt: data.flaggedAt,
              flaggedBy: data.flaggedBy,
              unflaggedAt: data.unflaggedAt,
              unflaggedBy: data.unflaggedBy,
              safetyScore: score || 'clean',
              safetyFlags: flags || [],
              safetyDetails: details || '',
              autoModerated: Boolean(data.autoModerated || (score && score !== 'clean')),
              moderationReason: data.moderationReason || details || '',
              createdAt: data.createdAt || new Date().toISOString()
            };
          });
        }
      } catch (groupErr) {
        console.warn("collectionGroup query error, falling back to per-post comments scan:", groupErr);
      }

      // Fallback: If collectionGroup was empty or failed, iterate through discovered posts
      if (loadedComments.length === 0 && postsList.length > 0) {
        for (const post of postsList) {
          try {
            const subCommentsSnap = await getDocs(collection(db, 'posts', post.id, 'comments'));
            subCommentsSnap.docs.forEach(docSnap => {
              const data = docSnap.data();
              let score = data.safetyScore;
              let flags = data.safetyFlags;
              let details = data.safetyDetails;
              if (!score) {
                const scan = scanReviewContent(data.content || '', post.title, data.authorName || '');
                score = scan.safetyScore;
                flags = scan.safetyFlags;
                details = scan.details;
              }

              loadedComments.push({
                id: docSnap.id,
                postId: post.id,
                postTitle: post.title,
                content: data.content || '',
                authorName: data.authorName || 'Anonymous Explorer',
                authorEmail: data.authorEmail || null,
                authorUid: data.authorUid || null,
                authorPhotoURL: data.authorPhotoURL || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(data.authorName || 'user')}`,
                isFlagged: Boolean(data.isFlagged || data.flagged),
                flaggedAt: data.flaggedAt,
                flaggedBy: data.flaggedBy,
                unflaggedAt: data.unflaggedAt,
                unflaggedBy: data.unflaggedBy,
                safetyScore: score || 'clean',
                safetyFlags: flags || [],
                safetyDetails: details || '',
                autoModerated: Boolean(data.autoModerated || (score && score !== 'clean')),
                moderationReason: data.moderationReason || details || '',
                createdAt: data.createdAt || new Date().toISOString()
              });
            });
          } catch (postCommentsErr) {
            console.warn(`Could not read comments for post ${post.id}:`, postCommentsErr);
          }
        }
      }

      // Sort newest first
      loadedComments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setComments(loadedComments);
      setSelectedIds([]);
    } catch (err) {
      console.error("Failed to load blog comments:", err);
      showToast("Could not load comments queue.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllComments();
  }, []);

  // Helper for registration
  const isRegisteredComment = (c: BlogCommentItem) => {
    return Boolean(c.authorUid && c.authorUid.trim() !== '' && c.authorUid !== 'guest' && c.authorUid !== 'anonymous');
  };

  // Stats calculation
  const totalComments = comments.length;
  const pendingCount = comments.filter(c => c.isFlagged).length;
  const approvedCount = comments.filter(c => !c.isFlagged).length;
  const autoModeratedCount = comments.filter(c => c.autoModerated || c.safetyScore === 'flagged' || c.safetyScore === 'rejected').length;
  const registeredCount = comments.filter(c => isRegisteredComment(c)).length;
  const guestCount = comments.filter(c => !isRegisteredComment(c)).length;

  // Filtered comments
  const filteredComments = useMemo(() => {
    return comments.filter(c => {
      // Tab filter
      if (activeTab === 'pending' && !c.isFlagged) return false;
      if (activeTab === 'approved' && c.isFlagged) return false;
      if (activeTab === 'automoderated' && !(c.autoModerated || c.safetyScore === 'flagged' || c.safetyScore === 'rejected')) return false;

      // Author registration filter
      if (authorTypeFilter === 'registered' && !isRegisteredComment(c)) return false;
      if (authorTypeFilter === 'guest' && isRegisteredComment(c)) return false;

      // Post dropdown filter
      if (selectedPostId !== 'all' && c.postId !== selectedPostId) return false;

      // Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesContent = c.content.toLowerCase().includes(query);
        const matchesAuthor = c.authorName.toLowerCase().includes(query);
        const matchesEmail = (c.authorEmail || '').toLowerCase().includes(query);
        const matchesPost = (c.postTitle || '').toLowerCase().includes(query);
        if (!matchesContent && !matchesAuthor && !matchesEmail && !matchesPost) {
          return false;
        }
      }

      return true;
    });
  }, [comments, activeTab, selectedPostId, searchQuery, authorTypeFilter]);

  // Selection handlers
  const toggleSelectComment = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredComments.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredComments.map(c => c.id));
    }
  };

  // Single Actions
  const handleToggleFlag = async (comment: BlogCommentItem) => {
    setActioningId(comment.id);
    const newFlagState = !comment.isFlagged;
    try {
      const docRef = doc(db, 'posts', comment.postId, 'comments', comment.id);
      await updateDoc(docRef, {
        isFlagged: newFlagState,
        ...(newFlagState 
          ? { flaggedAt: new Date().toISOString(), flaggedBy: 'Admin Console' }
          : { unflaggedAt: new Date().toISOString(), unflaggedBy: 'Admin Console' }
        )
      });

      setComments(prev => prev.map(item => {
        if (item.id === comment.id) {
          return {
            ...item,
            isFlagged: newFlagState,
            ...(newFlagState 
              ? { flaggedAt: new Date().toISOString(), flaggedBy: 'Admin Console' }
              : { unflaggedAt: new Date().toISOString(), unflaggedBy: 'Admin Console' }
            )
          };
        }
        return item;
      }));

      showToast(newFlagState ? "Comment flagged and hidden from public view." : "Comment approved and live on blog post.");
    } catch (err) {
      console.error("Error updating comment flag state:", err);
      showToast("Failed to update comment status.", "error");
    } finally {
      setActioningId(null);
    }
  };

  const handleDeleteComment = async (comment: BlogCommentItem) => {
    setActioningId(comment.id);
    try {
      const docRef = doc(db, 'posts', comment.postId, 'comments', comment.id);
      await deleteDoc(docRef);
      setComments(prev => prev.filter(item => item.id !== comment.id));
      setSelectedIds(prev => prev.filter(id => id !== comment.id));
      showToast("Comment permanently deleted.");
    } catch (err) {
      console.error("Error deleting comment:", err);
      showToast("Failed to delete comment.", "error");
    } finally {
      setActioningId(null);
    }
  };

  const handlePurgeGuestComments = async () => {
    const guestComments = comments.filter(c => !isRegisteredComment(c));
    if (guestComments.length === 0) return;
    setIsBulkProcessing(true);
    try {
      for (const comment of guestComments) {
        const docRef = doc(db, 'posts', comment.postId, 'comments', comment.id);
        await deleteDoc(docRef);
      }
      setComments(prev => prev.filter(c => isRegisteredComment(c)));
      setSelectedIds(prev => prev.filter(id => !guestComments.some(g => g.id === id)));
      showToast(`Permanently deleted ${guestComments.length} non-registered comments.`);
    } catch (err) {
      console.error("Error purging non-registered comments:", err);
      showToast("Failed to delete some comments.", "error");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Bulk Actions
  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    setIsBulkProcessing(true);
    try {
      const selectedComments = comments.filter(c => selectedIds.includes(c.id));
      for (const comment of selectedComments) {
        const docRef = doc(db, 'posts', comment.postId, 'comments', comment.id);
        await updateDoc(docRef, {
          isFlagged: false,
          unflaggedAt: new Date().toISOString(),
          unflaggedBy: 'Admin Console (Bulk)'
        });
      }

      setComments(prev => prev.map(item => {
        if (selectedIds.includes(item.id)) {
          return {
            ...item,
            isFlagged: false,
            unflaggedAt: new Date().toISOString(),
            unflaggedBy: 'Admin Console (Bulk)'
          };
        }
        return item;
      }));

      showToast(`Successfully approved ${selectedIds.length} comments!`);
      setSelectedIds([]);
    } catch (err) {
      console.error("Error in bulk approve:", err);
      showToast("Failed to approve some comments.", "error");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkFlag = async () => {
    if (selectedIds.length === 0) return;
    setIsBulkProcessing(true);
    try {
      const selectedComments = comments.filter(c => selectedIds.includes(c.id));
      for (const comment of selectedComments) {
        const docRef = doc(db, 'posts', comment.postId, 'comments', comment.id);
        await updateDoc(docRef, {
          isFlagged: true,
          flaggedAt: new Date().toISOString(),
          flaggedBy: 'Admin Console (Bulk)'
        });
      }

      setComments(prev => prev.map(item => {
        if (selectedIds.includes(item.id)) {
          return {
            ...item,
            isFlagged: true,
            flaggedAt: new Date().toISOString(),
            flaggedBy: 'Admin Console (Bulk)'
          };
        }
        return item;
      }));

      showToast(`Flagged ${selectedIds.length} comments for moderation.`);
      setSelectedIds([]);
    } catch (err) {
      console.error("Error in bulk flag:", err);
      showToast("Failed to flag comments.", "error");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setIsBulkProcessing(true);
    try {
      const selectedComments = comments.filter(c => selectedIds.includes(c.id));
      for (const comment of selectedComments) {
        const docRef = doc(db, 'posts', comment.postId, 'comments', comment.id);
        await deleteDoc(docRef);
      }

      setComments(prev => prev.filter(item => !selectedIds.includes(item.id)));
      showToast(`Permanently deleted ${selectedIds.length} comments.`);
      setSelectedIds([]);
    } catch (err) {
      console.error("Error in bulk delete:", err);
      showToast("Failed to delete selected comments.", "error");
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Distinct posts list for filter dropdown
  const uniquePosts = useMemo(() => {
    const map = new Map<string, string>();
    comments.forEach(c => {
      if (c.postId && !map.has(c.postId)) {
        map.set(c.postId, c.postTitle || `Post #${c.postId}`);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [comments]);

  return (
    <div className="space-y-6">
      {/* Toast Feedback Notification */}
      {feedbackMessage && (
        <div className={cn(
          "fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2 animate-bounce",
          feedbackMessage.type === 'success' 
            ? "bg-emerald-950 text-emerald-200 border-emerald-500/40"
            : "bg-rose-950 text-rose-200 border-rose-500/40"
        )}>
          {feedbackMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* Header Hub Card */}
      <div className="bg-white dark:bg-stone-900 rounded-[32px] p-6 sm:p-8 border border-gray-100 dark:border-stone-800 shadow-sm relative overflow-hidden transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 font-mono">
              <MessageSquare size={14} />
              <span>Community Chronicle Moderation</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black text-gray-900 dark:text-stone-100 mt-1">
              Blog Comments & Inscriptions
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-stone-400 mt-1 max-w-2xl leading-relaxed">
              Moderation desk for reader comments and discussions left on the Guild Chronicles. 
              The automated text moderation engine scans every submission for prohibited words, spam links, and phone numbers.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={fetchAllComments}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-stone-800 hover:bg-gray-200 dark:hover:bg-stone-700 text-gray-700 dark:text-stone-200 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh Comments</span>
            </button>
            {guestCount > 0 && (
              <button
                onClick={handlePurgeGuestComments}
                disabled={isBulkProcessing}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all shadow-md hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Delete all comments not written by registered members"
              >
                <Trash2 size={14} />
                <span>Purge Non-Registered Comments ({guestCount})</span>
              </button>
            )}
            {pendingCount > 0 && (
              <button
                onClick={handleBulkApprove}
                disabled={isBulkProcessing}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all shadow-md hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 size={14} />
                <span>Approve All Flagged ({pendingCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-gray-100 dark:border-stone-800">
          <div className="bg-gray-50 dark:bg-stone-950/60 p-3.5 rounded-2xl border border-gray-200/60 dark:border-stone-800">
            <div className="text-[10px] font-bold text-gray-500 dark:text-stone-400 uppercase font-mono">Total Inscriptions</div>
            <div className="text-xl font-black text-gray-900 dark:text-stone-100 mt-0.5">{totalComments}</div>
          </div>
          <div className="bg-amber-500/10 p-3.5 rounded-2xl border border-amber-500/30">
            <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase font-mono flex items-center gap-1">
              <Flag size={11} />
              <span>Pending Review</span>
            </div>
            <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-0.5">{pendingCount}</div>
          </div>
          <div className="bg-emerald-500/10 p-3.5 rounded-2xl border border-emerald-500/30">
            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase font-mono flex items-center gap-1">
              <Check size={11} />
              <span>Approved (Live)</span>
            </div>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{approvedCount}</div>
          </div>
          <div className="bg-purple-500/10 p-3.5 rounded-2xl border border-purple-500/30">
            <div className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase font-mono flex items-center gap-1">
              <Sparkles size={11} />
              <span>Auto-Moderated</span>
            </div>
            <div className="text-xl font-black text-purple-600 dark:text-purple-400 mt-0.5">{autoModeratedCount}</div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3 rounded-2xl border border-gray-100 dark:border-stone-800 shadow-sm">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveTab('pending')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'pending'
                ? "bg-amber-500 text-stone-950 font-black shadow-sm"
                : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-800"
            )}
          >
            <span>Flagged for Review</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px]",
              activeTab === 'pending' ? "bg-stone-950 text-amber-400" : "bg-gray-200 dark:bg-stone-800 text-gray-700 dark:text-stone-300"
            )}>
              {pendingCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('approved')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'approved'
                ? "bg-emerald-600 text-white font-black shadow-sm"
                : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-800"
            )}
          >
            <span>Approved & Live</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px]",
              activeTab === 'approved' ? "bg-emerald-950 text-emerald-200" : "bg-gray-200 dark:bg-stone-800 text-gray-700 dark:text-stone-300"
            )}>
              {approvedCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('automoderated')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'automoderated'
                ? "bg-purple-600 text-white font-black shadow-sm"
                : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-800"
            )}
          >
            <span>Auto-Tagged</span>
            <span className={cn(
              "px-1.5 py-0.2 rounded-full text-[10px]",
              activeTab === 'automoderated' ? "bg-purple-950 text-purple-200" : "bg-gray-200 dark:bg-stone-800 text-gray-700 dark:text-stone-300"
            )}>
              {autoModeratedCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('all')}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              activeTab === 'all'
                ? "bg-gray-900 text-white dark:bg-stone-100 dark:text-stone-950 font-black shadow-sm"
                : "text-gray-600 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-800"
            )}
          >
            <span>All ({totalComments})</span>
          </button>
        </div>

        {/* Search & Post Dropdown */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Author Type Filter */}
          <select
            value={authorTypeFilter}
            onChange={(e) => setAuthorTypeFilter(e.target.value as any)}
            className="bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs text-gray-800 dark:text-stone-200 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="all">All Commenters</option>
            <option value="registered">🛡️ Registered Members ({registeredCount})</option>
            <option value="guest">👤 Guests ({guestCount})</option>
          </select>

          {/* Post Filter */}
          <select
            value={selectedPostId}
            onChange={(e) => setSelectedPostId(e.target.value)}
            className="bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl px-2.5 py-1.5 text-xs text-gray-800 dark:text-stone-200 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="all">All Blog Articles</option>
            {uniquePosts.map(p => (
              <option key={p.id} value={p.id}>
                {p.title.length > 28 ? p.title.slice(0, 28) + '...' : p.title}
              </option>
            ))}
          </select>

          {/* Search Box */}
          <div className="relative w-full sm:w-56">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search content, author, post..."
              className="w-full bg-gray-50 dark:bg-stone-950 border border-gray-200 dark:border-stone-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-gray-900 dark:text-stone-200 placeholder-gray-400 dark:placeholder-stone-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </div>

      {/* Bulk Action Controls Bar */}
      <div className="bg-white dark:bg-stone-900/90 p-3 rounded-2xl border border-gray-200/80 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-stone-300 hover:text-gray-900 dark:hover:text-stone-100 cursor-pointer"
          >
            {selectedIds.length > 0 && selectedIds.length === filteredComments.length ? (
              <CheckSquare size={16} className="text-amber-600 dark:text-amber-400" />
            ) : (
              <Square size={16} className="text-gray-400 dark:text-stone-500" />
            )}
            <span>
              {selectedIds.length > 0 
                ? `Selected ${selectedIds.length} of ${filteredComments.length}` 
                : "Select All Visible"}
            </span>
          </button>

          {selectedIds.length > 0 && (
            <button
              onClick={() => setSelectedIds([])}
              className="text-[11px] font-semibold text-gray-400 hover:text-gray-600 dark:text-stone-500 dark:hover:text-stone-300 underline cursor-pointer"
            >
              Clear Selection
            </button>
          )}
        </div>

        {/* Bulk Action Buttons */}
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-gray-400 dark:text-stone-500 mr-1">
              Bulk Actions ({selectedIds.length}):
            </span>
            <button
              onClick={handleBulkApprove}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50 shadow-xs"
            >
              <Check size={13} />
              <span>Approve Selected</span>
            </button>

            <button
              onClick={handleBulkFlag}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50 shadow-xs"
            >
              <Flag size={13} />
              <span>Flag Selected</span>
            </button>

            <button
              onClick={handleBulkDelete}
              disabled={isBulkProcessing}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50 shadow-xs"
            >
              <Trash2 size={13} />
              <span>Delete Selected</span>
            </button>
          </div>
        )}
      </div>

      {/* Comments List */}
      {loading ? (
        <div className="p-16 text-center text-gray-400 dark:text-stone-500 text-xs bg-white dark:bg-stone-900 rounded-3xl border border-gray-100 dark:border-stone-800">
          <RefreshCw size={24} className="animate-spin mx-auto text-amber-500 mb-2" />
          <span>Scanning blog comment archives...</span>
        </div>
      ) : filteredComments.length === 0 ? (
        <div className="p-16 bg-white dark:bg-stone-900/60 border border-gray-100 dark:border-stone-800 rounded-3xl text-center">
          <MessageSquare size={36} className="mx-auto text-gray-300 dark:text-stone-600 mb-3" />
          <h4 className="text-base font-bold text-gray-800 dark:text-stone-300 font-heading">No comments match this filter</h4>
          <p className="text-xs text-gray-500 dark:text-stone-400 mt-1 max-w-sm mx-auto">
            {searchQuery ? "Try refining your search terms or clearing your search filter." : "The moderation queue is currently clear of pending comments."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredComments.map((comment) => {
            const isSelected = selectedIds.includes(comment.id);
            const isActioning = actioningId === comment.id;
            const isFlagged = comment.isFlagged;
            const isAutoFlagged = comment.autoModerated || comment.safetyScore === 'flagged' || comment.safetyScore === 'rejected';

            return (
              <div
                key={`${comment.postId}_${comment.id}`}
                className={cn(
                  "p-5 rounded-3xl border transition-all space-y-3",
                  isSelected
                    ? "bg-amber-50/70 dark:bg-amber-950/20 border-amber-500/50 shadow-sm"
                    : isFlagged
                      ? "bg-white dark:bg-stone-900/90 border-amber-500/40 hover:border-amber-500/70"
                      : "bg-white dark:bg-stone-900/90 border-gray-100 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700"
                )}
              >
                {/* Comment Top Meta Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {/* Selection Checkbox */}
                    <button
                      onClick={() => toggleSelectComment(comment.id)}
                      className="text-gray-400 hover:text-amber-500 dark:text-stone-500 dark:hover:text-amber-400 cursor-pointer p-0.5"
                    >
                      {isSelected ? (
                        <CheckSquare size={18} className="text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Square size={18} />
                      )}
                    </button>

                    {/* Author Avatar & Info */}
                    <img 
                      src={comment.authorPhotoURL} 
                      alt={comment.authorName} 
                      className="w-9 h-9 rounded-xl border border-gray-200 dark:border-stone-700 bg-gray-100 dark:bg-stone-800 object-cover" 
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-gray-900 dark:text-stone-100">
                          {comment.authorName}
                        </span>
                        {comment.authorUid ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Adventurer
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-gray-100 dark:bg-stone-800 text-gray-600 dark:text-stone-400">
                            Guest
                          </span>
                        )}
                      </div>
                      {comment.authorEmail && (
                        <div className="text-[11px] text-gray-500 dark:text-stone-400 flex items-center gap-1">
                          <Mail size={10} />
                          <span>{comment.authorEmail}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Status & Safety Badges */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Status Badge */}
                    {isFlagged ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                        <Flag size={10} />
                        <span>Flagged / Hidden</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        <Check size={10} />
                        <span>Approved (Public)</span>
                      </span>
                    )}

                    {/* Auto-moderation Safety Score Badge */}
                    {isAutoFlagged && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                        <AlertTriangle size={10} />
                        <span>Auto-Tagged: {comment.safetyScore?.toUpperCase()}</span>
                      </span>
                    )}

                    {/* Associated Blog Post Link */}
                    <button
                      type="button"
                      onClick={() => onNavigateToPost && onNavigateToPost(comment.postId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-100 dark:bg-stone-800 text-gray-700 dark:text-stone-300 hover:bg-gray-200 dark:hover:bg-stone-700 transition-colors cursor-pointer border border-gray-200/60 dark:border-stone-700"
                    >
                      <BookOpen size={10} />
                      <span className="max-w-[150px] truncate">{comment.postTitle || `Post #${comment.postId}`}</span>
                      <ExternalLink size={9} />
                    </button>
                  </div>
                </div>

                {/* Safety Flags Warning Box if flagged */}
                {comment.safetyFlags && comment.safetyFlags.length > 0 && (
                  <div className="p-3 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-500/30 rounded-2xl flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-0.5">
                      <span className="font-bold">Text Moderation Filter Detection: </span>
                      <span className="font-mono text-[11px] bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                        {comment.safetyFlags.join(', ')}
                      </span>
                      {comment.moderationReason && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-400/90 mt-0.5">
                          {comment.moderationReason}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Comment Body */}
                <div className="p-4 bg-gray-50/70 dark:bg-stone-950/60 rounded-2xl border border-gray-150 dark:border-stone-800">
                  <p className="text-xs sm:text-sm text-gray-800 dark:text-stone-200 leading-relaxed whitespace-pre-wrap">
                    {comment.content}
                  </p>
                </div>

                {/* Comment Footer & Individual Action Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-[11px] text-gray-400 dark:text-stone-500">
                  <div className="flex items-center gap-2">
                    <Clock size={11} />
                    <span>Inscribed {new Date(comment.createdAt).toLocaleString()}</span>
                    {comment.flaggedAt && (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        • Flagged at {new Date(comment.flaggedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5">
                    {/* Toggle Flag / Approve */}
                    <button
                      onClick={() => handleToggleFlag(comment)}
                      disabled={isActioning}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50",
                        isFlagged
                          ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs"
                          : "bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                      )}
                    >
                      {isFlagged ? (
                        <>
                          <Check size={12} />
                          <span>Approve & Publish</span>
                        </>
                      ) : (
                        <>
                          <Flag size={12} />
                          <span>Flag & Hide</span>
                        </>
                      )}
                    </button>

                    {/* Delete Comment */}
                    <button
                      onClick={() => handleDeleteComment(comment)}
                      disabled={isActioning}
                      className="p-1.5 rounded-xl text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
                      title="Permanently Delete Comment"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
