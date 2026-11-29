import React, { useState, useEffect, useRef, useMemo } from 'react';
import { BookOpen, Search, Clock, ChevronRight, ChevronLeft, Sparkles, AlertCircle, RefreshCw, X, Zap, Loader2, CheckCircle2, Calendar, History, Shuffle, ArrowUpDown, Filter, Tag, Folder, Layers, RotateCcw, SlidersHorizontal, Heart, Bookmark, Upload, ClipboardPaste, Trash2, Camera } from 'lucide-react';
import { collection, getDocs, setDoc, doc, updateDoc, increment } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { useFirebase } from './FirebaseProvider';
import HighlightText from './HighlightText';
import Breadcrumb from './Breadcrumb';
import { Home } from 'lucide-react';
import { formatScheduledDate, formatScheduledDateTime, getArticleTimingStatus, isArticlePublishedAndLive, syncDueScheduledPosts, getCategoryCoverFallback } from '../lib/articleUtils';
import { sanitizePostForFirestore } from '../utils/postSanitizer';
import { sanitizeHtml } from '../lib/sanitize';
import { cn } from '../lib/utils';
import { SEED_POSTS } from '../data/seedPosts';
import { buildBlogCollectionJsonLd } from '../utils/seoUtils';
import UploadArticleModal from './UploadArticleModal';
import ChangeCoverImageModal from './ChangeCoverImageModal';
import { parseAnyArticleInput } from '../utils/jsonArticleParser';
import { sanitizeBlogTags } from '../utils/blogTagSanitizer';
import {
  loadAllUnifiedPosts,
  savePostPermanently,
  savePostsPermanently,
  deletePostPermanently,
  deleteAllDraftsPermanently,
  scanAndRecoverLocalPosts,
  PERMANENT_VAULT_KEY,
  isFamilyMemberItem,
  isWebsitePageItem
} from '../utils/blogStorage';

interface BlogPost {
  id: string;
  slug?: string;
  legacySlugs?: string[];
  title: string;
  excerpt: string;
  coverImage: string;
  author: string;
  category: string;
  date: string;
  readTime: string;
  status: 'draft' | 'published' | 'scheduled';
  scheduledAt?: string;
  sections: any[];
  tags?: string[];
  likes?: number;
  likesCount?: number;
  createdAt?: string;
  updatedAt?: string;
  downloadAsset?: any;
  downloadAssets?: any[];
}

function getRelevantExcerpt(post: BlogPost, searchTerm: string) {
  if (!post) {
    return { text: '', isSectionMatch: false, sectionTitle: null };
  }
  const term = searchTerm ? searchTerm.trim().toLowerCase() : '';
  const rawExcerpt = typeof post.excerpt === 'string' ? post.excerpt : (post.excerpt ? String(post.excerpt) : '');
  if (!term) {
    return { text: rawExcerpt, isSectionMatch: false, sectionTitle: null };
  }

  const excerptLower = rawExcerpt.toLowerCase();
  if (excerptLower.includes(term)) {
    return { text: rawExcerpt, isSectionMatch: false, sectionTitle: null };
  }

  // Check inside post sections for deep keyword match
  if (Array.isArray(post.sections)) {
    for (const sec of post.sections) {
      if (!sec || typeof sec !== 'object') continue;
      const secTitle = typeof sec.title === 'string' ? sec.title : (sec.title ? String(sec.title) : '');
      const secSub = typeof sec.subtitle === 'string' ? sec.subtitle : (sec.subtitle ? String(sec.subtitle) : '');
      const secContent = typeof sec.content === 'string' ? sec.content : (sec.content ? String(sec.content) : '');

      const secTitleLower = secTitle.toLowerCase();
      const secSubLower = secSub.toLowerCase();
      const secContentLower = secContent.toLowerCase();

      let matchText = '';
      if (secContentLower.includes(term)) {
        matchText = secContent;
      } else if (secSubLower.includes(term)) {
        matchText = secSub;
      } else if (secTitleLower.includes(term)) {
        matchText = secTitle;
      }

      if (matchText) {
        const idx = matchText.toLowerCase().indexOf(term);
        const start = Math.max(0, idx - 45);
        const end = Math.min(matchText.length, idx + term.length + 95);
        let snippet = matchText.slice(start, end);
        if (start > 0) snippet = '...' + snippet;
        if (end < matchText.length) snippet = snippet + '...';

        return {
          text: snippet,
          isSectionMatch: true,
          sectionTitle: secTitle || secSub || 'Article Body'
        };
      }
    }
  }

  return { text: rawExcerpt, isSectionMatch: false, sectionTitle: null };
}

interface BlogPageProps {
  onSelectPost: (id: string) => void;
  initialCategory?: string;
  initialTag?: string | null;
  initialSearch?: string;
  onCategoryChange?: (category: string) => void;
  onTagChange?: (tag: string | null) => void;
  onNavigateHome?: () => void;
  onEditPost?: (id: string) => void;
  isAdmin?: boolean;
}

export default function BlogPage({ 
  onSelectPost,
  initialCategory = 'All',
  initialTag = null,
  initialSearch = '',
  onCategoryChange,
  onTagChange,
  onNavigateHome,
  onEditPost,
  isAdmin: propIsAdmin
}: BlogPageProps) {
  const { user, profile, brandSettings, toggleReadingList, isBookmarked } = useFirebase();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedTag, setSelectedTag] = useState<string | null>(initialTag);
  const [seeding, setSeeding] = useState(false);
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [postForCoverChange, setPostForCoverChange] = useState<BlogPost | null>(null);

  // Real-time synchronization for cover image and post updates
  useEffect(() => {
    const handlePostUpdated = (e: any) => {
      const updated = e.detail;
      if (updated && updated.id) {
        setPosts(prev => prev.map(p => p.id === updated.id ? { ...p, ...updated } : p));
      }
    };
    window.addEventListener('fantasy-forge-post-updated', handlePostUpdated);
    return () => window.removeEventListener('fantasy-forge-post-updated', handlePostUpdated);
  }, []);

  // Sync external filter changes into local state
  useEffect(() => {
    if (initialCategory !== undefined) setSelectedCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (initialTag !== undefined) setSelectedTag(initialTag);
  }, [initialTag]);

  useEffect(() => {
    if (initialSearch !== undefined) setSearchTerm(initialSearch);
  }, [initialSearch]);

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    if (onCategoryChange) onCategoryChange(cat);
  };

  const handleSelectTag = (tag: string | null) => {
    setSelectedTag(tag);
    if (onTagChange) onTagChange(tag);
  };

  // Gemini Spark AI Generator states
  const [sparkTopic, setSparkTopic] = useState('');
  const [sparkCategory, setSparkCategory] = useState('Guild Guides');
  const [sparkGenerating, setSparkGenerating] = useState(false);
  const [sparkSuccessMsg, setSparkSuccessMsg] = useState<string | null>(null);
  const [showPasteJsonModal, setShowPasteJsonModal] = useState(false);
  const [pastedJsonText, setPastedJsonText] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadModalInitialTab, setUploadModalInitialTab] = useState<'file' | 'gdoc' | 'paste'>('file');

  const [statusFilter, setStatusFilter] = useState<'live' | 'scheduled' | 'drafts' | 'all'>('all');
  const [sortMode, setSortMode] = useState<'newest' | 'oldest' | 'alpha' | 'shuffled' | 'likes'>('newest');
  const [shuffleSeed, setShuffleSeed] = useState<string>('initial');

  // Archive & Created Post Recovery States
  const [recoveredCount, setRecoveredCount] = useState<number>(0);
  const [showRecoverModal, setShowRecoverModal] = useState<boolean>(false);
  const [recoveredBannerDismissed, setRecoveredBannerDismissed] = useState<boolean>(false);
  const [manualScanning, setManualScanning] = useState<boolean>(false);
  const [recoverySuccessMessage, setRecoverySuccessMessage] = useState<string | null>(null);

  // Liked posts tracking for guest/adventurer sessions
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const likedKeys = Object.keys(localStorage).filter(k => k.startsWith('forge_liked_post_') && localStorage.getItem(k) === 'true');
      const ids = likedKeys.map(k => k.replace('forge_liked_post_', ''));
      setLikedPostIds(new Set(ids));
    } catch {
      // Ignore
    }
  }, []);

  const handleLikePost = async (postId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (likedPostIds.has(postId)) return;

    // Optimistically update
    setLikedPostIds(prev => new Set(prev).add(postId));
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, likes: (p.likes || 0) + 1 } : p));
    try {
      localStorage.setItem(`forge_liked_post_${postId}`, 'true');
    } catch {}

    try {
      const docRef = doc(db, 'posts', postId);
      await updateDoc(docRef, { likes: increment(1) });
    } catch (err: any) {
      console.warn("Notice updating likes in Firestore (seed or local chronicle):", err?.message || err);
      // Keep optimistic update in state and localStorage so user experience remains flawless
    }
  };

  // Pagination states (9 posts per page)
  const PAGE_SIZE = 9;
  const [currentPage, setCurrentPage] = useState(1);
  const gridTopRef = useRef<HTMLDivElement>(null);

  const isAdmin = typeof propIsAdmin === 'boolean' ? propIsAdmin : Boolean(
    user && (
      user.email?.toLowerCase() === 'sithknight2@gmail.com' ||
      profile?.role === 'admin' ||
      profile?.role === 'superadmin' ||
      profile?.role === 'owner' ||
      profile?.role === 'blogger' ||
      profile?.role === 'scribe' ||
      profile?.role === 'author' ||
      profile?.isBlogger === true ||
      profile?.isAdmin === true ||
      profile?.isSuperAdmin === true
    )
  );

  // Post Deletion states
  const [postToDelete, setPostToDelete] = useState<BlogPost | null>(null);
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [deleteSuccessMsg, setDeleteSuccessMsg] = useState<string | null>(null);
  const [showDeleteAllDraftsModal, setShowDeleteAllDraftsModal] = useState(false);
  const [isDeletingAllDrafts, setIsDeletingAllDrafts] = useState(false);

  const confirmDeletePost = async () => {
    if (!postToDelete) return;
    setIsDeletingPost(true);
    try {
      const targetId = postToDelete.id;
      const targetTitle = postToDelete.title;
      await deletePostPermanently(targetId);
      setPosts(prev => prev.filter(p => p.id !== targetId));
      setDeleteSuccessMsg(`Chronicle "${targetTitle}" was permanently deleted.`);
      setPostToDelete(null);
      setTimeout(() => setDeleteSuccessMsg(null), 4500);
    } catch (err: any) {
      setDeleteSuccessMsg("Notice: " + (err.message || String(err)));
      setPostToDelete(null);
      setTimeout(() => setDeleteSuccessMsg(null), 4500);
    } finally {
      setIsDeletingPost(false);
    }
  };

  const confirmDeleteAllDrafts = async () => {
    setIsDeletingAllDrafts(true);
    try {
      const count = await deleteAllDraftsPermanently();
      setPosts(prev => prev.filter(p => (p.status || '').toLowerCase() !== 'draft'));
      setShowDeleteAllDraftsModal(false);
      setDeleteSuccessMsg(`Purged all ${count} draft chronicles permanently.`);
      setTimeout(() => setDeleteSuccessMsg(null), 4500);
    } catch (err: any) {
      setDeleteSuccessMsg("Notice deleting drafts: " + (err.message || String(err)));
      setShowDeleteAllDraftsModal(false);
    } finally {
      setIsDeletingAllDrafts(false);
    }
  };

  const handleGenerateSparkDraft = async (customTopic?: string) => {
    setSparkGenerating(true);
    setSparkSuccessMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/gemini/generate-blog-draft", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(idToken ? { "Authorization": `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          topic: customTopic !== undefined ? customTopic : sparkTopic,
          category: sparkCategory,
          tone: "Atmospheric, captivating, informative, and epic"
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.details || "Failed to generate draft with Gemini Spark");
      }

      const newDraft = data.draft;
      await savePostPermanently(newDraft);
      setPosts(prev => [newDraft, ...prev.filter(p => p.id !== newDraft.id)]);
      setSparkSuccessMsg(`⚡ Gemini Spark draft "${newDraft.title}" generated & saved as Draft!`);
      setSparkTopic('');
      setTimeout(() => setSparkSuccessMsg(null), 6000);
    } catch (err: any) {
      alert("Gemini Spark Error: " + (err.message || String(err)));
    } finally {
      setSparkGenerating(false);
    }
  };

  const resolveThematicImageUrl = (url?: string, contextText?: string): string => {
    if (url && typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/') || url.startsWith('data:image/')) && !url.includes('YOUR_') && !url.includes('_HERE') && !url.includes('PLACEHOLDER') && url !== '#') {
      return url.trim();
    }
    const lower = ((contextText || '') + ' ' + (url || '')).toLowerCase();
    if (lower.includes('dune') || lower.includes('desert') || lower.includes('sand') || lower.includes('wastes') || lower.includes('scene1')) {
      return 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('font') || lower.includes('water') || lower.includes('pool') || lower.includes('oasis') || lower.includes('colonnade') || lower.includes('aquifer')) {
      return 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('prism') || lower.includes('sun') || lower.includes('solar') || lower.includes('horizon') || lower.includes('light')) {
      return 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=80';
    }
    if (lower.includes('battlemap') || lower.includes('sphinx') || lower.includes('sanctum') || lower.includes('throne') || lower.includes('gilded') || lower.includes('ttrpg')) {
      return 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1200&auto=format&fit=crop&q=80';
    }
    return 'https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&auto=format&fit=crop&q=80';
  };

  const formatMarkdownToHtml = (text: string): string => {
    if (!text) return '';

    let html = text;

    // 1. Fenced Code Blocks (Preserve monospace ASCII battle maps and stat blocks)
    html = html.replace(/```([a-z0-9_-]*)\r?\n([\s\S]*?)```/gim, (_match, _lang, code) => {
      const cleanCode = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<pre class="my-6 p-4 bg-stone-950 text-amber-300 font-mono text-xs rounded-2xl border border-stone-800 overflow-x-auto leading-relaxed shadow-inner"><code>${cleanCode}</code></pre>`;
    });

    // 2. Markdown Tables
    const tableRegex = /((?:^[ \t]*\|[^\n]+\|[ \t]*\r?\n)(?:^[ \t]*\|[-: |]+[ \t]*\r?\n)(?:^[ \t]*\|[^\n]+\|[ \t]*\r?\n?)+)/gm;
    html = html.replace(tableRegex, (tableMatch) => {
      const lines = tableMatch.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length < 3) return tableMatch;
      
      const parseRow = (line: string) => line.split('|').map(c => c.trim()).filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
      const headers = parseRow(lines[0]);
      const dataRows = lines.slice(2).map(parseRow);

      const thead = `<thead class="bg-amber-100/90 text-stone-900 font-bold border-b border-amber-300"><tr>${headers.map(h => `<th class="px-4 py-2.5 text-left text-xs uppercase tracking-wider font-mono">${h}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody class="divide-y divide-stone-200 text-xs">${dataRows.map(row => `<tr class="hover:bg-amber-50/50 transition-colors">${row.map(cell => `<td class="px-4 py-2.5 text-stone-800">${cell}</td>`).join('')}</tr>`).join('')}</tbody>`;

      return `<div class="overflow-x-auto my-6 rounded-2xl border border-amber-200 shadow-sm bg-white"><table class="w-full border-collapse">${thead}${tbody}</table></div>`;
    });

    // 3. Headings
    html = html.replace(/^### (.*$)/gim, '<h3 class="text-xl font-black text-stone-900 mt-6 mb-2">$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2 class="text-2xl font-black text-stone-900 mt-8 mb-3">$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1 class="text-3xl font-black text-stone-900 mt-10 mb-4">$1</h1>');

    // 4. Blockquotes
    html = html.replace(/^> (.*$)/gim, '<blockquote class="border-l-4 border-amber-500 pl-4 py-2 my-4 italic text-stone-700 bg-amber-50/60 rounded-r-xl font-serif">$1</blockquote>');

    // 5. Images with smart thematic placeholder resolution
    html = html.replace(/!\[(.*?)\]\((.*?)\)/g, (_match, alt, url) => {
      const resolvedUrl = resolveThematicImageUrl(url.trim(), alt);
      return `<div class="my-6"><img src="${resolvedUrl}" alt="${alt}" class="w-full max-h-[500px] object-cover rounded-2xl border border-stone-200 shadow-md"/><p class="text-center text-xs text-stone-400 mt-1.5 italic font-mono">${alt}</p></div>`;
    });

    // 6. Bold & Italics
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-stone-900">$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em class="italic">$1</em>');

    // 7. Bullet Lists
    html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="ml-4 list-disc text-stone-700 my-1">$1</li>');

    // 8. Paragraphs
    const parts = html.split(/\n\s*\n/);
    const formatted = parts.map(p => {
      const trimmed = p.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('<h') || trimmed.startsWith('<blockquote') || trimmed.startsWith('<div') || trimmed.startsWith('<li') || trimmed.startsWith('<pre') || trimmed.startsWith('<table')) {
        return trimmed;
      }
      return `<p class="my-3 text-stone-700 leading-relaxed">${trimmed.replace(/\n/g, '<br/>')}</p>`;
    }).join('');

    return sanitizeHtml(formatted);
  };

  const handleArticleUploaded = async (importedArticle: any) => {
    try {
      const sanitizedDraft = await sanitizePostForFirestore(importedArticle);
      await savePostPermanently(sanitizedDraft);
      if (isAdmin) {
        await setDoc(doc(db, 'posts', sanitizedDraft.id), sanitizedDraft, { merge: true }).catch(() => {});
      }
      setPosts(prev => [sanitizedDraft, ...prev.filter(p => p.id !== sanitizedDraft.id)]);
      setShowUploadModal(false);
      if (isArticlePublishedAndLive(sanitizedDraft)) {
        setSparkSuccessMsg(`⚡ Article "${sanitizedDraft.title}" published & live on Anvil & Scroll!`);
        setTimeout(() => setSparkSuccessMsg(null), 6000);
        if (onSelectPost) {
          onSelectPost(sanitizedDraft.slug || sanitizedDraft.id);
        }
      } else {
        setSparkSuccessMsg(`⚡ Draft "${sanitizedDraft.title}" saved to your vault! Publish it in Page Studio when ready.`);
        setTimeout(() => setSparkSuccessMsg(null), 6000);
      }
    } catch (err: any) {
      console.error("Error saving uploaded article:", err);
      setSparkSuccessMsg("Notice: " + (err.message || String(err)));
      setTimeout(() => setSparkSuccessMsg(null), 5000);
    }
  };

  const handleImportSparkJson = async () => {
    if (!pastedJsonText.trim()) return;
    try {
      const parsedDraft = parseAnyArticleInput(pastedJsonText, sparkCategory || 'Guild Guides');
      const sanitizedDraft = await sanitizePostForFirestore(parsedDraft);
      await savePostPermanently(sanitizedDraft);
      if (isAdmin) {
        await setDoc(doc(db, 'posts', sanitizedDraft.id), sanitizedDraft, { merge: true }).catch(() => {});
      }

      setPosts(prev => [sanitizedDraft, ...prev.filter(p => p.id !== sanitizedDraft.id)]);
      setShowPasteJsonModal(false);
      setPastedJsonText('');
      if (isArticlePublishedAndLive(sanitizedDraft)) {
        setSparkSuccessMsg(`⚡ Article "${sanitizedDraft.title}" imported & published live!`);
        setTimeout(() => setSparkSuccessMsg(null), 6000);
        if (onSelectPost) {
          onSelectPost(sanitizedDraft.slug || sanitizedDraft.id);
        }
      } else {
        setSparkSuccessMsg(`⚡ Draft "${sanitizedDraft.title}" imported to your vault! Publish it in Page Studio when ready.`);
        setTimeout(() => setSparkSuccessMsg(null), 6000);
      }
    } catch (err: any) {
      console.error("Import error:", err);
      setSparkSuccessMsg("Notice: Could not import article - " + (err.message || String(err)));
      setTimeout(() => setSparkSuccessMsg(null), 5000);
    }
  };

  const handlePublishDraft = async (post: BlogPost, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const sanitized = await sanitizePostForFirestore({
        ...post,
        status: 'published',
        updatedAt: new Date().toISOString()
      });
      await savePostPermanently(sanitized);
      if (isAdmin) {
        await setDoc(doc(db, 'posts', post.id), sanitized, { merge: true }).catch(() => {});
      }

      setPosts(prev => prev.map(p => p.id === post.id ? { ...p, status: 'published' } : p));
      setRecoverySuccessMessage(`🎉 Article "${post.title}" is now LIVE!`);
      setTimeout(() => setRecoverySuccessMessage(null), 5000);
    } catch (err: any) {
      setRecoverySuccessMessage("Failed to publish: " + err.message);
      setTimeout(() => setRecoverySuccessMessage(null), 5000);
    }
  };

  const handlePublishAllDrafts = async () => {
    const drafts = posts.filter(p => isPostDraft(p));
    if (drafts.length === 0) return;
    for (const d of drafts) {
      const updated: BlogPost = {
        ...d,
        status: 'published',
        updatedAt: new Date().toISOString()
      };
      await savePostPermanently(updated);
      if (isAdmin) {
        setDoc(doc(db, 'posts', d.id), updated, { merge: true }).catch(() => {});
      }
    }
    setPosts(prev => prev.map(p => isPostDraft(p) ? { ...p, status: 'published' } : p));
    setRecoverySuccessMessage(`🚀 Successfully published all ${drafts.length} drafts to LIVE status!`);
    setTimeout(() => setRecoverySuccessMessage(null), 6000);
  };

  const handleManualScanAndRecover = async () => {
    setManualScanning(true);
    setRecoverySuccessMessage(null);
    try {
      const recovered = scanAndRecoverLocalPosts();
      await fetchPosts();
      setRecoverySuccessMessage(`⚡ Archive recovery sweep complete! Identified and verified ${recovered.length} articles and drafts across storage.`);
      setShowRecoverModal(true);
      setTimeout(() => setRecoverySuccessMessage(null), 6000);
    } catch (e: any) {
      setRecoverySuccessMessage("Notice during recovery scan: " + e.message);
      setTimeout(() => setRecoverySuccessMessage(null), 5000);
    } finally {
      setManualScanning(false);
    }
  };

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const postsSnap = await getDocs(collection(db, 'posts')).catch(() => null);
      const blogPostsSnap = await getDocs(collection(db, 'blog_posts')).catch(() => null);

      const map = new Map<string, BlogPost>();
      if (postsSnap) {
        postsSnap.forEach(d => {
          const data = d.data();
          map.set(d.id, { 
            id: d.id, 
            ...data,
            likes: typeof data.likes === 'number' ? data.likes : 0
          } as BlogPost);
        });
      }
      if (blogPostsSnap) {
        blogPostsSnap.forEach(d => {
          if (!map.has(d.id)) {
            const data = d.data();
            map.set(d.id, { 
              id: d.id, 
              ...data,
              likes: typeof data.likes === 'number' ? data.likes : 0
            } as BlogPost);
          }
        });
      }

      // Unify with permanent vault, local storage scanner, server storage, and seeds
      const firestoreList = Array.from(map.values());
      const { allPosts, customPostsCount, recoveredCount: recCount } = await loadAllUnifiedPosts(firestoreList);
      if (recCount > 0 || customPostsCount > 0) {
        setRecoveredCount(recCount > 0 ? recCount : customPostsCount);
      }

      const synced = await syncDueScheduledPosts(allPosts, true);
      setPosts(synced);
      setIsUsingFallback(false);
    } catch (e: any) {
      console.warn("Notice loading posts, falling back to unified permanent vault:", e);
      if (e?.code === 'permission-denied') {
        try {
          handleFirestoreError(e, OperationType.LIST, 'posts');
        } catch {}
      }
      try {
        const { allPosts, customPostsCount } = await loadAllUnifiedPosts([]);
        setPosts(allPosts);
        if (customPostsCount > 0) {
          setRecoveredCount(customPostsCount);
        }
      } catch (vaultErr) {
        console.warn("Error loading fallback vault:", vaultErr);
      }
      setIsUsingFallback(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  // Periodic and on-mount sync for scheduled posts that have reached their scheduled time
  const postsRef = useRef(posts);
  postsRef.current = posts;

  useEffect(() => {
    const interval = setInterval(async () => {
      const current = postsRef.current;
      if (!current || current.length === 0) return;
      const now = Date.now();
      const hasDueScheduled = current.some(p => {
        if (p.status === 'scheduled') {
          const scheduledTime = p.scheduledAt ? new Date(p.scheduledAt).getTime() : (p.date ? new Date(p.date).getTime() : null);
          return scheduledTime !== null && !isNaN(scheduledTime) && scheduledTime <= now;
        }
        return false;
      });

      if (hasDueScheduled) {
        const updated = await syncDueScheduledPosts(current, true);
        if (updated !== current) {
          setPosts(updated);
        }
      }
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  const handleSeedDocs = async () => {
    setSeeding(true);
    try {
      if (isAdmin) {
        for (const p of SEED_POSTS) {
          await setDoc(doc(db, 'posts', p.id), {
            ...p,
            createdAt: new Date().toISOString()
          }, { merge: true }).catch(() => {});
        }
      }
      // Never delete user's created custom posts! Merge seed posts with existing custom posts
      const currentCustom = posts.filter(p => !SEED_POSTS.some(sp => sp.id === p.id));
      const mergedWithSeeds = [...SEED_POSTS, ...currentCustom];
      await savePostsPermanently(mergedWithSeeds);
      setIsUsingFallback(false);
      await fetchPosts();
    } catch (err) {
      console.error("Failed to seed default posts:", err);
      await fetchPosts();
    } finally {
      setSeeding(false);
    }
  };

  // Helper to reliably check if a post is a draft across all data schemas
  const isPostDraft = (p?: BlogPost | null) => {
    if (!p) return false;
    return !isArticlePublishedAndLive(p);
  };

  // Base pool of posts: Only published & live posts are shown under the Anvil & Scroll page
  const visiblePosts = useMemo(() => {
    return posts.filter(p => p && !isFamilyMemberItem(p) && !isWebsitePageItem(p) && isArticlePublishedAndLive(p));
  }, [posts]);

  // Dynamic categories lists extracted from published posts + base defaults
  const baseCategories: string[] = ['All', 'Blacksmithing', 'Guild Guides', 'Tavern Life', 'Enchantments'];
  const dynamicPostCategories: string[] = Array.from(
    new Set<string>(
      visiblePosts
        .map(p => p?.category)
        .filter((c): c is string => typeof c === 'string' && Boolean(c.trim()))
    )
  );
  const categories: string[] = Array.from(new Set<string>([...baseCategories, ...dynamicPostCategories]));

  // All unique clean topic tags extracted dynamically from published post metadata
  const allTags: string[] = Array.from(
    new Set<string>(
      visiblePosts.flatMap(p => sanitizeBlogTags(p?.tags))
    )
  ).filter(Boolean);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Status counts for vault modal reference
  const liveCount = visiblePosts.length;
  const scheduledCount = posts.filter(p => p && !isFamilyMemberItem(p) && !isWebsitePageItem(p) && getArticleTimingStatus(p).type === 'scheduled').length;
  const draftCount = posts.filter(p => p && !isFamilyMemberItem(p) && !isWebsitePageItem(p) && getArticleTimingStatus(p).type === 'draft').length;

  // Exact counts per category and tag (published posts only)
  const categoryCounts = categories.reduce((acc, cat) => {
    if (cat === 'All') {
      acc[cat] = visiblePosts.length;
    } else {
      acc[cat] = visiblePosts.filter(p => p && p.category === cat).length;
    }
    return acc;
  }, {} as Record<string, number>);

  const tagCounts = allTags.reduce((acc, tag) => {
    acc[tag] = visiblePosts.filter(p => p && sanitizeBlogTags(p.tags).includes(tag)).length;
    return acc;
  }, {} as Record<string, number>);

  const hasActiveFilters = selectedCategory !== 'All' || selectedTag !== null || searchTerm.trim() !== '';

  const handleResetAllFilters = () => {
    setSelectedCategory('All');
    setSelectedTag(null);
    setSearchTerm('');
    setStatusFilter('live');
  };

  // Filtered posts: strictly only published and live posts appear under Anvil & Scroll
  const filteredPosts = visiblePosts.filter(post => {
    if (!post || isFamilyMemberItem(post) || isWebsitePageItem(post) || !isArticlePublishedAndLive(post)) return false;
    const termLower = searchTerm.trim().toLowerCase();
    const postTags = sanitizeBlogTags(post.tags);
    
    // Check inside post sections as well for deep keyword matching
    const sectionMatches = Boolean(termLower) && Array.isArray(post.sections) && post.sections.some(s => {
      if (!s || typeof s !== 'object') return false;
      const title = typeof s.title === 'string' ? s.title.toLowerCase() : '';
      const subtitle = typeof s.subtitle === 'string' ? s.subtitle.toLowerCase() : '';
      const content = typeof s.content === 'string' ? s.content.toLowerCase() : '';
      return title.includes(termLower) || subtitle.includes(termLower) || content.includes(termLower);
    });

    const postTitle = typeof post.title === 'string' ? post.title.toLowerCase() : '';
    const postExcerpt = typeof post.excerpt === 'string' ? post.excerpt.toLowerCase() : '';
    const postAuthor = typeof post.author === 'string' ? post.author.toLowerCase() : '';
    const postCategory = typeof post.category === 'string' ? post.category.toLowerCase() : '';

    const matchesSearch = !termLower ||
                          postTitle.includes(termLower) || 
                          postExcerpt.includes(termLower) ||
                          postAuthor.includes(termLower) ||
                          postCategory.includes(termLower) ||
                          postTags.some(t => String(t || '').toLowerCase().includes(termLower)) ||
                          sectionMatches;

    const matchesCategory = selectedCategory === 'All' || post.category === selectedCategory;
    const matchesTag = !selectedTag || postTags.includes(selectedTag);

    return matchesSearch && matchesCategory && matchesTag;
  });

  // Sorting & Shuffling
  const sortedFilteredPosts = [...filteredPosts].sort((a, b) => {
    if (sortMode === 'shuffled') {
      const hashA = (a.id + shuffleSeed).split('').reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) % 1000003, 7);
      const hashB = (b.id + shuffleSeed).split('').reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) % 1000003, 7);
      return hashA - hashB;
    }
    if (sortMode === 'oldest') {
      const dateA = new Date(a.date || a.createdAt || 0).getTime();
      const dateB = new Date(b.date || b.createdAt || 0).getTime();
      const validA = isNaN(dateA) ? 0 : dateA;
      const validB = isNaN(dateB) ? 0 : dateB;
      return validA - validB;
    }
    if (sortMode === 'alpha') {
      return (a.title || '').localeCompare(b.title || '');
    }
    if (sortMode === 'likes') {
      return (b.likes || 0) - (a.likes || 0);
    }
    // Default 'newest'
    const dateA = new Date(a.date || a.createdAt || 0).getTime();
    const dateB = new Date(b.date || b.createdAt || 0).getTime();
    const validA = isNaN(dateA) ? 0 : dateA;
    const validB = isNaN(dateB) ? 0 : dateB;
    return validB - validA;
  });

  // 9 posts per page calculation
  const totalPages = Math.max(1, Math.ceil(sortedFilteredPosts.length / PAGE_SIZE));
  const currentPageClamped = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (currentPageClamped - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, sortedFilteredPosts.length);
  const displayedPosts = sortedFilteredPosts.slice(startIndex, endIndex);

  const handleShuffle = () => {
    setSortMode('shuffled');
    setShuffleSeed(Date.now().toString(36) + Math.random().toString(36).substring(2, 6));
    setCurrentPage(1);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Reset to page 1 on filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, selectedTag, statusFilter, sortMode]);

  const primaryColor = brandSettings?.primaryColor || '#75BDD0';
  const collectionSchema = useMemo(() => {
    const activePath = typeof window !== 'undefined' && window.location.pathname === '/blogs'
      ? '/blogs'
      : '/blogs/anvil-and-scroll';
    return buildBlogCollectionJsonLd(sortedFilteredPosts.length > 0 ? sortedFilteredPosts : SEED_POSTS, 'https://fantasyforge.pro', activePath);
  }, [sortedFilteredPosts]);

  return (
    <div
      className="min-h-screen bg-stone-50/50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 pb-24 animate-fadeIn transition-colors"
      itemScope
      itemType="https://schema.org/CollectionPage"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      {/* Blog Hero Section */}
      <div className="relative overflow-hidden bg-stone-900 text-stone-100 pt-28 sm:pt-32 pb-16 px-6 md:px-12 text-center border-b border-amber-900/20 shadow-inner">
        <div className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
        
        <div className="max-w-4xl mx-auto space-y-4 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold uppercase tracking-wider">
            <BookOpen size={12} />
            <span>Anvil &amp; Scroll — The Forge Chronicles</span>
          </div>
          <h1 itemProp="name" className="text-4xl md:text-5xl font-heading font-black tracking-tight text-white mb-2">
            Anvil &amp; Scroll: Tabletop RPG Chronicles &amp; Artisan Lore
          </h1>
          <h2 className="text-sm sm:text-base font-bold uppercase tracking-widest text-amber-400/90">
            Dungeon Master Campaign Guides, Historical Metallurgy &amp; Fantasy Apparel Craftsmanship
          </h2>
          <p itemProp="description" className="text-stone-300 text-sm md:text-base max-w-3xl mx-auto leading-relaxed">
            Welcome to Anvil &amp; Scroll, the official tabletop roleplaying archive of Fantasy Forge Creations. Written by active Dungeon Masters, campaign veterans, and textile artisans, our chronicles explore underrated fantasy weapons, high-carbon steel tempering lore, worldbuilding strategies, Direct-to-Garment (DTG) print preservation, and sizing guides for outfitting your entire adventuring party.
          </p>
        </div>
      </div>

      {/* Main layout container */}
      <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 2xl:px-10 mt-12">
        {/* Breadcrumb Navigation */}
        <div className="mb-6">
          <Breadcrumb
            items={[
              { 
                label: 'Home', 
                icon: <Home size={12} />, 
                onClick: () => {
                  if (onNavigateHome) onNavigateHome();
                  else {
                    handleSelectCategory('All');
                    handleSelectTag(null);
                    setSearchTerm('');
                  }
                } 
              },
              { 
                label: 'Anvil & Scroll', 
                onClick: () => { 
                  handleSelectCategory('All'); 
                  handleSelectTag(null); 
                  setSearchTerm(''); 
                } 
              },
              ...(selectedCategory !== 'All' ? [{ 
                label: selectedCategory, 
                onClick: () => handleSelectTag(null),
                active: !selectedTag
              }] : []),
              ...(selectedTag ? [{ 
                label: `#${selectedTag}`, 
                active: true 
              }] : [])
            ]}
          />
        </div>

        {/* Admin Gemini Spark AI Draft Generator Banner */}
        {isAdmin && (
          <div className="bg-gradient-to-r from-stone-900 via-amber-950 to-stone-950 text-stone-100 p-5 rounded-2xl border border-amber-600/30 shadow-md mb-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Sparkles size={18} className="animate-spin" style={{ animationDuration: '6s' }} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-amber-200 tracking-wide flex items-center gap-2">
                    <span>⚡ Gemini Spark AI Blog Auto-Generator</span>
                    <span className="text-[9px] font-mono bg-amber-500 text-stone-950 px-2 py-0.5 rounded-full font-black uppercase">
                      Admin
                    </span>
                  </h3>
                  <p className="text-xs text-stone-400">
                    Generate structured blog drafts in 1 click using Gemini 3.6 Flash. Drafts stay hidden from public readers until you publish!
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setUploadModalInitialTab('file');
                    setShowUploadModal(true);
                  }}
                  className="min-h-[44px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                  title="Upload article from .json, .pdf, Google Docs, or Word file"
                >
                  <Upload size={14} />
                  <span>Upload Article</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUploadModalInitialTab('paste');
                    setShowUploadModal(true);
                  }}
                  className="min-h-[44px] bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all cursor-pointer border border-amber-500/30 flex items-center justify-center gap-1.5"
                  title="Copy and paste JSON code"
                >
                  <ClipboardPaste size={14} className="text-amber-400" />
                  <span>📋 Paste JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGenerateSparkDraft("")}
                  disabled={sparkGenerating}
                  className="min-h-[44px] bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all cursor-pointer border border-amber-500/30 flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {sparkGenerating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Writing Draft...</span>
                    </>
                  ) : (
                    <>
                      <Zap size={14} />
                      <span>1-Click Auto-Draft</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {sparkSuccessMsg && (
              <div className="bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 p-2.5 rounded-xl text-xs font-bold flex items-center gap-2 mb-3 animate-fadeIn">
                <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
                <span>{sparkSuccessMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-stone-800 flex-wrap">
              <input
                type="text"
                placeholder="Topic / Prompt (e.g. 5 Maintenance Tips for Heavy Weight Guild Hoodies)..."
                value={sparkTopic}
                onChange={(e) => setSparkTopic(e.target.value)}
                disabled={sparkGenerating}
                className="flex-1 min-h-[44px] bg-stone-950 border border-amber-900/40 rounded-xl px-3.5 py-2.5 text-xs text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-500"
              />
              <select
                value={sparkCategory}
                onChange={(e) => setSparkCategory(e.target.value)}
                disabled={sparkGenerating}
                className="min-h-[44px] bg-stone-950 border border-amber-900/40 text-amber-200 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-amber-500"
              >
                {categories.filter(c => c !== 'All').map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleGenerateSparkDraft()}
                disabled={sparkGenerating}
                className="min-h-[44px] bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer border border-amber-500/20 disabled:opacity-50 inline-flex items-center justify-center"
              >
                Generate Prompt Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadModalInitialTab('file');
                  setShowUploadModal(true);
                }}
                className="min-h-[44px] bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all cursor-pointer border border-amber-500/30 inline-flex items-center justify-center gap-1.5"
              >
                <Upload size={13} />
                <span>Upload File</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadModalInitialTab('paste');
                  setShowUploadModal(true);
                }}
                className="min-h-[44px] bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all cursor-pointer border border-amber-500/30 inline-flex items-center justify-center gap-1.5"
              >
                <ClipboardPaste size={13} />
                <span>Paste Code</span>
              </button>
            </div>
          </div>
        )}
        {/* Mobile Filter Expander Button (Visible on mobile/tablet only) */}
        <div className="lg:hidden mb-4">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            className="w-full min-h-[44px] flex items-center justify-between p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs font-bold text-xs text-stone-850 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800/80 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={15} className="text-amber-700 dark:text-amber-400" />
              <span>Filter by Category & Tags</span>
              {hasActiveFilters && (
                <span className="bg-amber-600 text-white text-[10px] px-2 py-0.5 rounded-full font-mono font-black">
                  Active
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-stone-500 dark:text-stone-400 text-[11px]">
              <span>{selectedCategory}</span>
              {selectedTag && <span>• #{selectedTag}</span>}
              <ChevronRight size={14} className={`transform transition-transform duration-200 ${mobileFiltersOpen ? 'rotate-90' : ''}`} />
            </div>
          </button>
        </div>

        {/* Main 2-Column Responsive Layout with Persistent Sidebar */}
        <div className="flex flex-col lg:flex-row items-start gap-8">
          {/* Persistent Sidebar */}
          <aside className={`w-full lg:w-72 shrink-0 lg:sticky lg:top-24 space-y-5 ${mobileFiltersOpen ? 'block' : 'hidden lg:block'}`}>
            <div className="bg-white dark:bg-stone-900 rounded-3xl border border-stone-200/80 dark:border-stone-800 p-5 shadow-xs space-y-6 transition-colors">
              {/* Sidebar Title */}
              <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-transparent dark:border-amber-700/40 flex items-center justify-center font-black">
                    <Filter size={15} />
                  </div>
                  <div>
                    <h3 className="font-heading font-black text-stone-900 dark:text-stone-100 text-sm">Chronicles Codex</h3>
                    <p className="text-[10px] font-mono text-stone-400 dark:text-stone-500">Library Index & Filters</p>
                  </div>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:text-amber-950 dark:hover:text-amber-100 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-transparent dark:border-amber-800/50 px-3 py-2 rounded-xl transition-colors cursor-pointer"
                    title="Reset all active filters"
                  >
                    <RotateCcw size={13} />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Sidebar Upload & Paste Quick Action (Admin Only) */}
              {isAdmin && (
                <div className="bg-amber-50/60 dark:bg-stone-950/40 p-2.5 rounded-2xl border border-amber-200/60 dark:border-stone-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                      Article Creator
                    </span>
                    <span className="text-[9px] font-mono bg-amber-500/20 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded font-bold">
                      Admin
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setUploadModalInitialTab('file');
                        setShowUploadModal(true);
                      }}
                      className="min-h-[44px] text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 py-2.5 px-3 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      title="Upload article file (.json, .pdf, .docx, .doc, .txt)"
                    >
                      <Upload size={13} />
                      <span>Upload File</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadModalInitialTab('paste');
                        setShowUploadModal(true);
                      }}
                      className="min-h-[44px] text-xs font-bold bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 py-2.5 px-3 rounded-xl transition-all border border-stone-200 dark:border-stone-700 flex items-center justify-center gap-1.5 cursor-pointer"
                      title="Paste JSON code or article text"
                    >
                      <ClipboardPaste size={13} className="text-amber-600 dark:text-amber-400" />
                      <span>Paste JSON</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Sidebar Search Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="sidebar-blog-search" className="text-xs font-black text-stone-900 dark:text-stone-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Search size={13} className="text-amber-700 dark:text-amber-400" />
                    <span>Search Chronicles</span>
                  </label>
                  {searchTerm && (
                    <span className="text-[10px] font-mono text-amber-800 dark:text-amber-400 font-bold">
                      {filteredPosts.length} found
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500 pointer-events-none" size={16} />
                  <input
                    id="sidebar-blog-search"
                    type="text"
                    placeholder="Title, keyword, author..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-xs rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:bg-white dark:focus:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 transition-all font-sans"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-full cursor-pointer"
                      title="Clear search term"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>

              {/* Active Filter Chips Summary (if any) */}
              {hasActiveFilters && (
                <div className="bg-stone-50 dark:bg-stone-950/60 p-3 rounded-2xl border border-stone-200/80 dark:border-stone-800 space-y-2">
                  <div className="text-[10px] font-mono font-black uppercase text-stone-400 dark:text-stone-500">Active Filters</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCategory !== 'All' && (
                      <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-transparent dark:border-amber-800/40 text-[10px] font-bold px-2 py-1 rounded-lg">
                        <span>{selectedCategory}</span>
                        <button type="button" onClick={() => handleSelectCategory('All')} className="hover:text-amber-950 dark:hover:text-white cursor-pointer">
                          <X size={10} />
                        </button>
                      </span>
                    )}
                    {selectedTag && (
                      <span className="inline-flex items-center gap-1 bg-stone-900 dark:bg-stone-800 text-amber-200 text-[10px] font-bold px-2 py-1 rounded-lg border border-transparent dark:border-stone-700">
                        <span>#{selectedTag}</span>
                        <button type="button" onClick={() => handleSelectTag(null)} className="hover:text-white cursor-pointer">
                          <X size={10} />
                        </button>
                      </span>
                    )}
                    {searchTerm && (
                      <span className="inline-flex items-center gap-1 bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-[10px] font-bold px-2 py-1 rounded-lg border border-transparent dark:border-stone-700">
                        <span>"{searchTerm}"</span>
                        <button type="button" onClick={() => setSearchTerm('')} className="hover:text-stone-950 dark:hover:text-white cursor-pointer">
                          <X size={10} />
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Categories Navigation */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-xs font-black text-stone-900 dark:text-stone-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Folder size={13} className="text-amber-700 dark:text-amber-400" />
                    <span>Categories</span>
                  </h4>
                  <span className="text-[10px] font-mono text-stone-400 dark:text-stone-500 font-bold">{categories.length}</span>
                </div>

                <div className="space-y-1">
                  {categories.map(cat => {
                    const isSelected = selectedCategory === cat;
                    const count = categoryCounts[cat] ?? 0;

                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          handleSelectCategory(cat);
                          if (window.innerWidth < 1024) setMobileFiltersOpen(false);
                        }}
                        className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer text-left ${
                          isSelected
                            ? 'bg-amber-500/15 dark:bg-amber-500/25 text-amber-950 dark:text-amber-300 border-l-4 border-amber-600 dark:border-amber-500 shadow-2xs font-black'
                            : 'text-stone-650 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800/70 hover:text-stone-900 dark:hover:text-stone-100'
                        }`}
                      >
                        <span className="truncate pr-2">{cat === 'All' ? 'All Chronicles' : cat}</span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold shrink-0 ${
                            isSelected
                              ? 'bg-amber-600 text-white'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tag Cloud */}
              {allTags.length > 0 && (
                <div className="pt-4 border-t border-stone-100 dark:border-stone-800">
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-black text-stone-900 dark:text-stone-200 uppercase tracking-wider flex items-center gap-1.5">
                      <Tag size={13} className="text-amber-700 dark:text-amber-400" />
                      <span>Tag Cloud</span>
                    </h4>
                    <span className="text-[10px] font-mono text-stone-400 dark:text-stone-500 font-bold">{allTags.length} tags</span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => handleSelectTag(null)}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer inline-flex items-center justify-center ${
                        selectedTag === null
                          ? 'bg-stone-900 dark:bg-amber-500 text-white dark:text-stone-950 shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                      }`}
                    >
                      All Tags
                    </button>
                    {allTags.map(tag => {
                      const isSelected = selectedTag === tag;
                      const count = tagCounts[tag] ?? 0;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            handleSelectTag(isSelected ? null : tag);
                            if (window.innerWidth < 1024) setMobileFiltersOpen(false);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-650 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700 hover:text-stone-900 dark:hover:text-stone-100'
                          }`}
                        >
                          <span>#{tag}</span>
                          <span className={`text-[10px] font-mono opacity-80 ${isSelected ? 'text-amber-100' : 'text-stone-400 dark:text-stone-500'}`}>
                            ({count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Chronicle Status Info - Admin Only */}
              {isAdmin && (
                <div className="pt-4 border-t border-stone-100 dark:border-stone-800">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-black text-amber-900 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles size={13} className="text-amber-600 dark:text-amber-400" />
                      <span>Published Status</span>
                    </h4>
                    <span className="text-[9px] font-mono bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 rounded-full font-bold">
                      {liveCount} Live
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed mb-2">
                    Only published chronicles appear on Anvil &amp; Scroll. Unpublished drafts ({draftCount}) and scheduled posts ({scheduledCount}) remain hidden until published.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowRecoverModal(true)}
                    className="w-full min-h-[40px] flex items-center justify-center gap-2 px-3 py-2 bg-stone-900 dark:bg-stone-800 hover:bg-stone-800 dark:hover:bg-stone-700 text-amber-300 font-bold text-xs rounded-xl cursor-pointer transition-all"
                  >
                    <BookOpen size={13} />
                    <span>Manage Vault &amp; Drafts ({draftCount})</span>
                  </button>
                </div>
              )}

              {/* Armory Codex Stats Card */}
              <div className="bg-stone-900 text-amber-100 p-4 rounded-2xl border border-amber-900/30 text-xs space-y-2">
                <div className="flex items-center gap-1.5 text-amber-400 font-bold text-[11px] uppercase tracking-wider">
                  <BookOpen size={12} />
                  <span>Guild Library Ledger</span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                  <div className="bg-stone-950/70 p-2 rounded-xl border border-stone-800">
                    <span className="text-stone-400 block text-[9px] uppercase">Articles</span>
                    <span className="text-white font-black text-sm">{visiblePosts.length}</span>
                  </div>
                  <div className="bg-stone-950/70 p-2 rounded-xl border border-stone-800">
                    <span className="text-stone-400 block text-[9px] uppercase">Categories</span>
                    <span className="text-white font-black text-sm">{categories.length - 1}</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Main Content Area */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            {/* Top Toolbar: Search + Sort + Shuffle */}
            <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-xs space-y-3 transition-colors">
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                {/* Search Bar */}
                <div className="relative w-full sm:flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500" size={17} />
                  <input
                    type="text"
                    placeholder="Search guild logs, keywords, authors, or tags..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 font-sans"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-full cursor-pointer"
                      title="Clear search term"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {/* Controls: Category Filter Dropdown, Shuffle, Sort, Refresh */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end flex-wrap">
                  {/* Category Filter Dropdown */}
                  <div className="min-h-[44px] flex items-center gap-1.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs shadow-2xs">
                    <Filter size={13} className="text-amber-700 dark:text-amber-400" />
                    <select
                      value={selectedCategory}
                      onChange={e => handleSelectCategory(e.target.value)}
                      className="bg-transparent font-bold text-stone-700 dark:text-stone-200 focus:outline-none cursor-pointer text-xs h-full"
                      aria-label="Filter by Category"
                    >
                      {categories.map(cat => (
                        <option key={cat} value={cat} className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">
                          {cat === 'All' ? 'All Categories' : `${cat} (${categoryCounts[cat] ?? 0})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Shuffle Button */}
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl border transition-all cursor-pointer shadow-2xs ${
                      sortMode === 'shuffled'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700/60 hover:border-amber-400'
                    }`}
                    title="Randomize post display order"
                  >
                    <Shuffle size={14} className={sortMode === 'shuffled' ? 'animate-pulse' : ''} />
                    <span>Shuffle</span>
                  </button>

                  {/* Sort Selector */}
                  <div className="min-h-[44px] flex items-center gap-1.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs shadow-2xs">
                    <ArrowUpDown size={13} className="text-stone-400 dark:text-stone-500" />
                    <select
                      value={sortMode}
                      onChange={e => setSortMode(e.target.value as any)}
                      className="bg-transparent font-bold text-stone-700 dark:text-stone-200 focus:outline-none cursor-pointer text-xs h-full"
                    >
                      <option value="newest" className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">Newest First</option>
                      <option value="likes" className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">Most Liked</option>
                      <option value="oldest" className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">Oldest First</option>
                      <option value="alpha" className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">Title A–Z</option>
                      <option value="shuffled" className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100">Shuffled</option>
                    </select>
                  </div>

                  {/* Restore / Recover Button - Admin Only */}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleManualScanAndRecover}
                      disabled={manualScanning}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-black text-amber-950 bg-amber-400 hover:bg-amber-300 dark:bg-amber-500 dark:hover:bg-amber-400 px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
                      title="Deep recovery sweep for previously created posts and drafts across browser storage"
                    >
                      <Sparkles size={13} className={manualScanning ? 'animate-spin' : ''} />
                      <span>{manualScanning ? 'Restoring...' : 'Restore Created Posts'}</span>
                    </button>
                  )}

                  {/* Refresh from Firestore */}
                  <button
                    type="button"
                    onClick={() => fetchPosts()}
                    disabled={loading}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-bold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 px-3 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                    title="Refresh posts from database"
                  >
                    <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                    <span className="hidden md:inline">Refresh</span>
                  </button>
                </div>
              </div>

              {/* Search Keywords Active Notification */}
              {searchTerm && (
                <div className="flex items-center justify-between text-xs font-bold text-stone-600 dark:text-stone-300 bg-amber-50/70 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-200/60 dark:border-amber-900/50">
                  <span className="flex items-center gap-1.5">
                    <span>Showing <strong className="text-stone-900 dark:text-stone-100">{filteredPosts.length}</strong> matching scrolls for</span>
                    <span className="bg-amber-200/80 dark:bg-amber-900/80 text-amber-950 dark:text-amber-200 px-2 py-0.5 rounded-md font-mono font-black">"{searchTerm}"</span>
                  </span>
                  <span className="text-[11px] text-amber-800 dark:text-amber-400 font-medium hidden sm:inline-block">
                    ⚡ Search keywords highlighted in gold
                  </span>
                </div>
              )}
            </div>

            {/* Recovery Success Banner - Admin Only */}
            {isAdmin && recoverySuccessMessage && (
              <div className="bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 p-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 shadow-lg animate-fadeIn">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                  <span>{recoverySuccessMessage}</span>
                </div>
                <button onClick={() => setRecoverySuccessMessage(null)} className="text-emerald-400 hover:text-white cursor-pointer">
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Archive Recovered Chronicles Banner - Admin Only */}
            {isAdmin && draftCount > 0 && !recoveredBannerDismissed && (
              <div className="bg-gradient-to-r from-amber-500/15 via-amber-600/10 to-transparent border border-amber-500/30 p-3.5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-950 dark:text-amber-200 animate-fadeIn">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <span className="text-xs font-black block">
                      Showing {liveCount} Published Chronicle{liveCount === 1 ? '' : 's'} on Anvil &amp; Scroll
                    </span>
                    <span className="text-[11px] text-stone-600 dark:text-stone-400">
                      {draftCount} unpublished draft{draftCount === 1 ? ' is' : 's are'} hidden from Anvil &amp; Scroll until published.
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowRecoverModal(true)}
                    className="text-xs font-bold px-2.5 py-1 bg-stone-900 dark:bg-stone-800 text-white rounded-lg transition-colors cursor-pointer"
                  >
                    Manage Vault ({draftCount} Drafts)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecoveredBannerDismissed(true)}
                    className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1 cursor-pointer"
                    title="Dismiss notification"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* View Stats Header */}
            <div ref={gridTopRef} className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 font-medium px-1">
              <span>
                Showing <strong className="text-stone-900 dark:text-stone-100">{sortedFilteredPosts.length === 0 ? 0 : startIndex + 1}–{endIndex}</strong> of <strong className="text-stone-900 dark:text-stone-100">{sortedFilteredPosts.length}</strong> Chronicles
                {selectedCategory !== 'All' && <span> in <strong className="text-amber-800 dark:text-amber-400">{selectedCategory}</strong></span>}
                {selectedTag && <span> tagged <strong className="text-amber-800 dark:text-amber-400">#{selectedTag}</strong></span>}
              </span>
              <span className="font-mono text-[11px]">9 per page</span>
            </div>

            {/* Loading state */}
            {loading ? (
              <div className="py-24 text-center space-y-3">
                <div className="inline-block animate-spin w-8 h-8 rounded-full border-4 border-amber-600 border-t-transparent" />
                <p className="text-stone-500 text-sm font-medium font-fantasy">Unrolling parchment chronicles...</p>
              </div>
            ) : displayedPosts.length === 0 ? (
              <div className="py-16 text-center max-w-md mx-auto bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 shadow-sm transition-colors">
                <AlertCircle className="mx-auto text-amber-500 mb-3" size={36} />
                <h3 className="font-bold text-stone-900 dark:text-stone-100 mb-1">No chronicled scrolls found</h3>
                <p className="text-stone-500 dark:text-stone-400 text-xs mb-6 leading-relaxed">
                  There are no blog posts corresponding to your keyword or filter criteria in the armory library yet.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-stone-900 dark:bg-amber-600 text-white dark:text-stone-950 px-4 py-2 rounded-xl hover:bg-stone-800 dark:hover:bg-amber-500 transition-all cursor-pointer mb-3"
                  >
                    <RotateCcw size={12} />
                    <span>Clear Active Filters</span>
                  </button>
                )}
                {isAdmin && (
                  <div>
                    <button
                      onClick={handleSeedDocs}
                      disabled={seeding}
                      className="inline-flex items-center gap-2 text-xs font-bold bg-amber-600 text-white px-5 py-2.5 rounded-xl hover:bg-amber-700 active:scale-95 duration-150 shadow-md cursor-pointer disabled:opacity-50"
                    >
                      {seeding ? <RefreshCw className="animate-spin" size={12} /> : <Sparkles size={12} />}
                      <span>Seed Beautiful Mythic Sample Posts</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Grid of beautiful posts (9 per page) with enhanced spacing */
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-7 lg:gap-8">
                {displayedPosts.map(post => (
                  <article
                    key={post.id}
                    onClick={() => onSelectPost(post.slug || post.id)}
                    className="group bg-white dark:bg-stone-900 rounded-3xl border border-stone-200/80 dark:border-stone-800 overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col cursor-pointer ring-1 ring-black/[0.02] dark:ring-white/[0.02]"
                  >
                    {/* Cover visual with balanced aspect ratio */}
                    <div className="relative aspect-[16/10] overflow-hidden bg-stone-100 dark:bg-stone-850">
                      {(() => {
                        const anyPost = post as any;
                        const categoryFallback = getCategoryCoverFallback(post.category);
                        const cardCover = post.coverImage || anyPost.imageUrl || anyPost.image || anyPost.thumbnail || (Array.isArray(post.sections) && post.sections.find((s: any) => s?.imageUrl)?.imageUrl) || categoryFallback;
                        return (
                          <img
                            src={cardCover}
                            alt={post.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.currentTarget;
                              target.onerror = null;
                              target.src = categoryFallback;
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 duration-500 transition-all filter brightness-[0.96] dark:brightness-[0.88]"
                          />
                        );
                      })()}
                      
                      {/* Category overlay */}
                      <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5 items-center max-w-[85%]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectCategory(post.category);
                            handleSelectTag(null);
                          }}
                          title={`Filter by ${post.category} path on Anvil & Scroll`}
                          className="min-h-[32px] inline-flex items-center justify-center bg-white/95 dark:bg-stone-900/90 hover:bg-amber-100 dark:hover:bg-amber-950/80 hover:text-amber-900 dark:hover:text-amber-300 transition-colors backdrop-blur-md text-[10px] font-mono font-bold tracking-wider uppercase text-amber-800 dark:text-amber-300 border border-stone-200/50 dark:border-stone-700/50 px-3 py-1 rounded-full shadow-xs cursor-pointer"
                        >
                          <HighlightText text={post.category} highlight={searchTerm} />
                        </button>
                        {(() => {
                          const timing = getArticleTimingStatus(post);
                          if (timing.type === 'draft') {
                            return (
                              <span className="bg-slate-900/95 border border-slate-700 text-amber-300 text-[9px] font-mono px-2 py-0.5 rounded-full font-black uppercase shadow-xs">
                                Draft
                              </span>
                            );
                          }
                          if (timing.type === 'scheduled') {
                            return (
                              <span className="bg-indigo-950/90 backdrop-blur-sm border border-indigo-500/50 text-indigo-200 text-[9px] font-mono px-2.5 py-0.5 rounded-full font-black uppercase shadow-xs flex items-center gap-1">
                                <Clock size={10} className="text-indigo-400" />
                                <span>Scheduled ({timing.scheduledText})</span>
                              </span>
                            );
                          }
                          if (timing.type === 'backdated') {
                            return (
                              <span className="bg-purple-950/90 backdrop-blur-sm border border-purple-500/50 text-purple-200 text-[9px] font-mono px-2.5 py-0.5 rounded-full font-black uppercase shadow-xs flex items-center gap-1">
                                <span>📜 Backdated ({timing.dateText})</span>
                              </span>
                            );
                          }
                          return null;
                        })()}
                        {(() => {
                          const hasMap = (post as any).downloadAsset?.assetType === 'battlemap' || (post as any).downloadAsset?.assetType === 'map' || (post as any).sections?.some((s: any) => s.type === 'download' && (s.assetType === 'battlemap' || s.assetType === 'map'));
                          const hasDownload = Boolean((post as any).downloadAsset || (post as any).downloadAssets?.length || (post as any).sections?.some((s: any) => s.type === 'download'));
                          if (hasMap) {
                            return (
                              <span className="bg-amber-950/90 backdrop-blur-sm border border-amber-500/50 text-amber-200 text-[9px] font-mono px-2 py-0.5 rounded-full font-black uppercase shadow-xs flex items-center gap-1">
                                <span>🗺️ Map Download</span>
                              </span>
                            );
                          }
                          if (hasDownload) {
                            return (
                              <span className="bg-emerald-950/90 backdrop-blur-sm border border-emerald-500/50 text-emerald-200 text-[9px] font-mono px-2 py-0.5 rounded-full font-black uppercase shadow-xs flex items-center gap-1">
                                <span>📥 Free Asset</span>
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>

                      {/* Read time overlay */}
                      <div className="absolute bottom-3 right-3 bg-black/60 backdrop-blur-sm text-amber-300 text-[10px] font-semibold flex items-center gap-1 px-2.5 py-1 rounded-full">
                        <Clock size={10} />
                        <span>{post.readTime}</span>
                      </div>
                    </div>

                    {/* Info and excerpt with polished breathing room */}
                    <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-3.5">
                      <div>
                        <div className="text-[10px] font-mono font-medium text-stone-400 dark:text-stone-500 mb-2 flex items-center gap-1.5 flex-wrap">
                          <Calendar size={11} className="text-stone-400 dark:text-stone-500" />
                          <span>{post.scheduledAt ? formatScheduledDate(post.scheduledAt) : post.date}</span>
                          <span>&bull;</span>
                          <HighlightText text={post.author} highlight={searchTerm} />
                        </div>
                        <h3 className="text-base sm:text-lg font-bold font-heading text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug group-hover:text-amber-800 dark:group-hover:text-amber-400 transition-colors duration-200 mb-2.5">
                          <HighlightText text={post.title} highlight={searchTerm} />
                        </h3>
                        
                        {/* Tags block on card - refined compact micro-tags */}
                        {(() => {
                          const cleanCardTags = sanitizeBlogTags(post.tags);
                          if (cleanCardTags.length === 0) return null;
                          return (
                            <div className="flex flex-wrap items-center gap-1 mb-2.5">
                              {cleanCardTags.slice(0, 3).map(t => (
                                <button
                                  type="button"
                                  key={t}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectTag(t === selectedTag ? null : t);
                                  }}
                                  title={`Filter by #${t} on Anvil & Scroll`}
                                  className={cn(
                                    "inline-flex items-center text-[9px] font-mono font-medium px-1.5 py-0.5 rounded transition-all cursor-pointer",
                                    selectedTag === t
                                      ? "bg-amber-600 text-white shadow-2xs"
                                      : "bg-stone-100 dark:bg-stone-800/80 text-stone-500 dark:text-stone-400 hover:bg-amber-50 hover:text-amber-800 dark:hover:bg-amber-950/60 dark:hover:text-amber-300 border border-stone-200/50 dark:border-stone-800"
                                  )}
                                >
                                  #<HighlightText text={t} highlight={searchTerm} />
                                </button>
                              ))}
                              {cleanCardTags.length > 3 && (
                                <span 
                                  title={cleanCardTags.slice(3).map(t => `#${t}`).join(', ')}
                                  className="text-[9px] font-mono text-stone-400 dark:text-stone-500 px-1 py-0.5"
                                >
                                  +{cleanCardTags.length - 3}
                                </span>
                              )}
                            </div>
                          );
                        })()}

                        {(() => {
                          const relExcerpt = getRelevantExcerpt(post, searchTerm);
                          return (
                            <div className="mb-2">
                              {relExcerpt.isSectionMatch && (
                                <div className="text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800 mb-1.5 w-fit flex items-center gap-1 shadow-2xs">
                                  <Sparkles size={10} className="text-amber-600 dark:text-amber-400" />
                                  <span>Matched in section "{relExcerpt.sectionTitle}":</span>
                                </div>
                              )}
                              <p className="text-stone-600 dark:text-stone-300 text-xs sm:text-[13px] leading-relaxed line-clamp-3 font-normal">
                                <HighlightText text={relExcerpt.text} highlight={searchTerm} />
                              </p>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex items-center justify-between pt-3.5 border-t border-stone-100/80 dark:border-stone-800">
                        <span className="min-h-[44px] inline-flex items-center text-xs font-bold text-amber-800 dark:text-amber-400 gap-1 group-hover:translate-x-1 duration-200 transition-transform">
                          <span>Read Scroll</span>
                          <ChevronRight size={14} className="text-amber-600 dark:text-amber-400" />
                        </span>

                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {/* Bookmark / Reading List Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleReadingList({
                                postId: post.id,
                                title: post.title,
                                excerpt: post.excerpt,
                                category: post.category,
                                coverImage: post.coverImage,
                                author: post.author,
                                readTime: post.readTime
                              });
                            }}
                            title={isBookmarked(post.id) ? "Saved in your Guild Reading List" : "Save to Guild Reading List"}
                            className={cn(
                              "min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                              isBookmarked(post.id)
                                ? "bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shadow-2xs"
                                : "bg-stone-100/80 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-stone-600 dark:text-stone-300 hover:text-amber-800 dark:hover:text-amber-300 border border-stone-200/60 dark:border-stone-700"
                            )}
                          >
                            <Bookmark
                              size={14}
                              className={cn(
                                "transition-transform active:scale-125",
                                isBookmarked(post.id) ? "fill-amber-600 text-amber-600 dark:fill-amber-400 dark:text-amber-400" : "text-stone-400 dark:text-stone-500"
                              )}
                            />
                            <span className="font-mono text-xs hidden sm:inline">
                              {isBookmarked(post.id) ? "Saved" : "Save"}
                            </span>
                          </button>

                          {/* Like Button with counter */}
                          <button
                            type="button"
                            onClick={(e) => handleLikePost(post.id, e)}
                            title={likedPostIds.has(post.id) ? "You liked this chronicle!" : "Like this chronicle"}
                            className={cn(
                              "min-h-[38px] min-w-[38px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                              likedPostIds.has(post.id)
                                ? "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shadow-2xs"
                                : "bg-stone-100/80 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-stone-600 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 border border-stone-200/60 dark:border-stone-700"
                            )}
                          >
                            <Heart
                              size={14}
                              className={cn(
                                "transition-transform active:scale-125",
                                likedPostIds.has(post.id) ? "fill-amber-500 text-amber-500" : "text-stone-400 dark:text-stone-500 group-hover:text-amber-500"
                              )}
                            />
                            <span className="font-mono text-xs">{post.likes ?? 0}</span>
                          </button>

                          {isAdmin && onEditPost && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditPost(post.id);
                              }}
                              className="min-h-[38px] inline-flex items-center justify-center text-xs font-black bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-750 dark:text-stone-200 hover:text-stone-950 dark:hover:text-white px-2.5 py-1.5 rounded-xl transition-all cursor-pointer shadow-2xs border border-stone-200 dark:border-stone-700"
                              title="Edit in PageBuilder"
                            >
                              ✏️ Edit
                            </button>
                          )}

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPostForCoverChange(post);
                              }}
                              className="min-h-[38px] inline-flex items-center justify-center text-xs font-black bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-300 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer shadow-2xs border border-amber-300/60 dark:border-amber-800 gap-1 active:scale-95"
                              title="Change cover image for this chronicle"
                            >
                              <Camera size={12} className="text-amber-600 dark:text-amber-400" />
                              <span>Cover</span>
                            </button>
                          )}

                          {isAdmin && post.status === 'draft' && (
                            <button
                              type="button"
                              onClick={(e) => handlePublishDraft(post, e)}
                              className="min-h-[38px] inline-flex items-center justify-center text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded-xl transition-all cursor-pointer shadow-sm gap-1"
                              title="Publish this draft to live status"
                            >
                              <Zap size={12} /> Publish Live
                            </button>
                          )}

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPostToDelete(post);
                              }}
                              className="min-h-[38px] inline-flex items-center justify-center text-xs font-black bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 text-rose-700 dark:text-rose-300 hover:text-white px-2.5 py-1.5 rounded-xl transition-all cursor-pointer shadow-2xs border border-rose-200 dark:border-rose-900/60 gap-1 active:scale-95"
                              title="Delete this article permanently"
                            >
                              <Trash2 size={12} />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* 9-Post Pagination Bar */}
            {!loading && sortedFilteredPosts.length > 0 && (
              <div className="mt-8 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200/90 dark:border-stone-800 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors">
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-300 font-medium">
                  <span className="bg-amber-100/90 dark:bg-amber-950/70 text-amber-950 dark:text-amber-200 font-mono font-black px-2.5 py-1 rounded-lg border border-amber-300/80 dark:border-amber-800/50 text-[11px] flex items-center gap-1.5 shadow-2xs">
                    <BookOpen size={11} className="text-amber-700 dark:text-amber-400" />
                    <span>9 Posts / Page</span>
                  </span>
                  <span className="text-stone-700 dark:text-stone-200 font-bold">
                    Showing <span className="text-stone-900 dark:text-stone-100 font-black">{startIndex + 1}–{endIndex}</span> of <span className="text-stone-900 dark:text-stone-100 font-black">{sortedFilteredPosts.length}</span>
                  </span>
                  <span className="text-stone-400 dark:text-stone-500 font-mono text-[11px]">| Page {currentPageClamped} of {totalPages}</span>
                </div>

                {/* Pagination controls */}
                <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-end">
                  {/* Previous page */}
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPageClamped - 1)}
                    disabled={currentPageClamped <= 1}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <ChevronLeft size={15} />
                    <span>Prev</span>
                  </button>

                  {/* Numbered pages */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => handlePageChange(page)}
                      className={`min-w-[44px] min-h-[44px] w-11 h-11 inline-flex items-center justify-center text-xs font-bold rounded-xl transition-all cursor-pointer ${
                        currentPageClamped === page
                          ? 'bg-stone-900 dark:bg-amber-500 text-white dark:text-stone-950 shadow-sm font-black'
                          : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 border border-transparent'
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  {/* Next page */}
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPageClamped + 1)}
                    disabled={currentPageClamped >= totalPages}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight size={15} />
                  </button>

                  {/* Shuffle from pagination */}
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="ml-1 min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 text-xs font-bold rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/50 transition-all cursor-pointer"
                    title="Shuffle order of posts"
                  >
                    <Shuffle size={14} />
                    <span className="hidden sm:inline">Shuffle</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Master Chest Controls for Restoring and Managing Chronicles (Admin Only) */}
        {isAdmin && posts.length > 0 && (
          <div className="mt-16 p-6 border border-dashed border-stone-300 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/60 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <h4 className="font-bold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5 justify-center sm:justify-start">
                <Sparkles size={14} className="text-amber-500" />
                <span>Armory Master Chest & Archive Vault</span>
              </h4>
              <p className="text-stone-500 dark:text-stone-400 text-xs">
                Restore previously created articles and drafts, or re-sync standard placeholder chronicles without losing user posts.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <button
                type="button"
                onClick={handleManualScanAndRecover}
                disabled={manualScanning}
                className="min-h-[44px] text-xs font-black bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950 px-4 py-2.5 rounded-xl transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles size={14} className={manualScanning ? 'animate-spin' : ''} />
                <span>{manualScanning ? "Sweeping Storage..." : "✨ Restore My Created Posts"}</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleSeedDocs}
                  disabled={seeding}
                  className="min-h-[44px] text-xs font-black bg-stone-900 dark:bg-stone-800 text-amber-200 hover:text-white px-4 py-2.5 rounded-xl transition-all cursor-pointer border border-amber-900/20 disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {seeding ? "Tempering..." : "Over-write / Seed Mythic Posts"}
                </button>
              )}
            </div>
          </div>
        )}
        {/* Universal Article Upload & Paste Modal */}
        <UploadArticleModal
          isOpen={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          initialTab={uploadModalInitialTab}
          onArticleImported={handleArticleUploaded}
          availableCategories={categories.filter(c => c !== 'All')}
        />

        {/* Paste Spark JSON Modal Overlay */}
        {showPasteJsonModal && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-stone-900 border border-amber-600/40 text-stone-100 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-amber-400" />
                  <h3 className="text-sm font-black text-amber-200">Import Spark Article JSON</h3>
                </div>
                <button
                  onClick={() => setShowPasteJsonModal(false)}
                  className="text-stone-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <p className="text-xs text-stone-300 leading-relaxed">
                  Paste JSON from Gemini Spark or Google Apps Script. Markdown formatting (headings, bold, lists, quotes) is auto-converted to styled HTML.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPastedJsonText(JSON.stringify({
                      title: "5 Legendary Maintenance Rituals for Heavyweight Apparel",
                      excerpt: "Keep your guild apparel battle-ready with these ancient washing and care secrets.",
                      category: "Guild Guides",
                      author: "Gemini Spark AI",
                      readTime: "4 min read",
                      coverImage: "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&q=80",
                      tags: ["Apparel Care", "Guild Lore", "Maintenance"],
                      sections: [
                        {
                          type: "hero",
                          title: "5 Legendary Maintenance Rituals for Heavyweight Apparel",
                          subtitle: "Keep your guild apparel battle-ready with these ancient washing and care secrets.",
                          imageUrl: "https://images.unsplash.com/photo-1548345680-f5475ea5df84?w=1200&q=80",
                          backgroundColor: "#1E1B18",
                          textColor: "#FFFFFF"
                        },
                        {
                          type: "text",
                          title: "Chapter 1: Cold Water Incantation",
                          subtitle: "Preserving heavy fleece and insignia threadwork",
                          content: "Always turn your heavy fleece inside out before cold washing.\n\n> **Guild Master Tip:** Avoid abrasive powders to preserve rich garment dyes.\n\n### Core Care Rules:\n- Wash inside out in cold water\n- Air dry flat on standard racks\n- Store folded to maintain fleece shape"
                        },
                        {
                          type: "catalog",
                          title: "Featured Heavyweight Apparel",
                          subtitle: "Gear up for your next raid with our artisan fleece items",
                          curationMode: "all"
                        }
                      ]
                    }, null, 2));
                  }}
                  className="text-[10px] bg-stone-800 hover:bg-stone-700 text-amber-400 font-mono px-2.5 py-1 rounded-lg border border-amber-500/20 whitespace-nowrap cursor-pointer ml-2 transition-all"
                >
                  Insert Sample JSON
                </button>
              </div>

              <textarea
                rows={8}
                value={pastedJsonText}
                onChange={(e) => setPastedJsonText(e.target.value)}
                placeholder='Paste JSON output here... e.g. {"title": "...", "excerpt": "...", "sections": [...] }'
                className="w-full bg-stone-950 border border-stone-700 rounded-xl p-3 text-xs text-amber-100 font-mono placeholder-stone-600 focus:outline-none focus:border-amber-500 resize-none"
              />

              <div className="flex gap-2 justify-end pt-2">
                <button
                  onClick={() => setShowPasteJsonModal(false)}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImportSparkJson}
                  disabled={!pastedJsonText.trim()}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 text-xs font-black rounded-xl transition-all cursor-pointer shadow-md flex items-center gap-1.5"
                >
                  <Sparkles size={14} />
                  <span>Import Draft to Website</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Archive Recovery Sweep Modal - Admin Only */}
        {isAdmin && showRecoverModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-stone-900 border border-amber-600/40 text-stone-100 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col animate-fadeIn">
              <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-amber-200">Chronicle Archive Vault</h3>
                    <p className="text-[11px] text-stone-400">Recovered Chronicles & Active Storage</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRecoverModal(false)}
                  className="text-stone-400 hover:text-white p-1 rounded-lg cursor-pointer transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                <div className="bg-stone-950/70 p-3 rounded-2xl border border-stone-800 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-amber-300">Total Chronicles in Library</div>
                    <div className="text-[11px] text-stone-400">Includes live posts, recovered articles & drafts</div>
                  </div>
                  <div className="text-xl font-black text-white font-mono">{posts.length}</div>
                </div>

                <div className="text-xs font-bold text-stone-300 pt-1">
                  Active Chronicles ({posts.length}):
                </div>

                <div className="space-y-2">
                  {posts.map(p => {
                    const isDraft = p.status === 'draft';
                    return (
                      <div key={p.id} className="bg-stone-950/50 p-2.5 rounded-xl border border-stone-800/80 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-stone-100 truncate">{p.title}</div>
                          <div className="text-[10px] text-stone-400 flex items-center gap-2 mt-0.5">
                            <span className="text-amber-500/90 font-mono">{p.category}</span>
                            <span>•</span>
                            <span>{p.date}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full font-mono uppercase ${
                            isDraft ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}>
                            {p.status || 'live'}
                          </span>
                          {isDraft && (
                            <button
                              type="button"
                              onClick={(e) => handlePublishDraft(p, e)}
                              className="text-[10px] font-black bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-1 rounded-lg cursor-pointer transition-all active:scale-95"
                            >
                              Make Live
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPostToDelete(p);
                            }}
                            className="text-[10px] font-bold bg-rose-950/40 hover:bg-rose-600 text-rose-300 hover:text-white px-2 py-1 rounded-lg border border-rose-800/50 cursor-pointer transition-all active:scale-95 flex items-center gap-1"
                            title="Delete this article permanently"
                          >
                            <Trash2 size={10} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-stone-800 justify-between items-center">
                <button
                  type="button"
                  onClick={handlePublishAllDrafts}
                  disabled={draftCount === 0}
                  className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <Zap size={13} />
                  <span>Publish All Drafts to Live ({draftCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteAllDraftsModal(true)}
                  disabled={draftCount === 0 || isDeletingAllDrafts}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-950/50 hover:bg-rose-600 border border-rose-800/60 text-rose-300 hover:text-white disabled:opacity-40 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <Trash2 size={13} />
                  <span>Delete All Drafts ({draftCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRecoverModal(false)}
                  className="w-full sm:w-auto px-5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  Close & View Library
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete All Drafts Confirmation Modal */}
        {showDeleteAllDraftsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
                <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-950/60 flex items-center justify-center">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 className="font-heading font-black text-lg text-stone-900 dark:text-stone-100">Purge All Drafts?</h3>
                  <p className="text-xs text-stone-500 font-mono">Irreversible Action</p>
                </div>
              </div>

              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                Are you sure you want to permanently delete all <strong className="text-stone-900 dark:text-stone-100">{draftCount} draft articles</strong>?
                They will be wiped from your browser vault, server persistent disk, and database collections.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteAllDraftsModal(false)}
                  disabled={isDeletingAllDrafts}
                  className="px-4 py-2 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteAllDrafts}
                  disabled={isDeletingAllDrafts}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isDeletingAllDrafts ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Purging All Drafts...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={13} />
                      <span>Yes, Purge All Drafts</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Post Confirmation Modal */}
        {postToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
                <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-950/60 flex items-center justify-center">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 className="font-heading font-black text-lg text-stone-900 dark:text-stone-100">Delete Chronicle?</h3>
                  <p className="text-xs text-stone-500 font-mono">Irreversible Action</p>
                </div>
              </div>

              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                Are you sure you want to permanently delete <strong className="text-stone-900 dark:text-stone-100">"{postToDelete.title}"</strong>?
                {postToDelete.status === 'draft' ? ' This draft will be permanently purged from your vault, disk storage, and database.' : ' This live post will be permanently removed from your catalog and database.'}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPostToDelete(null)}
                  disabled={isDeletingPost}
                  className="px-4 py-2 text-xs font-bold rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeletePost}
                  disabled={isDeletingPost}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isDeletingPost ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={13} />
                      <span>Yes, Delete Permanently</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Success Toast */}
        {deleteSuccessMsg && (
          <div className="fixed bottom-6 right-6 z-50 bg-stone-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 border border-stone-700 text-xs animate-in slide-in-from-bottom-2">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{deleteSuccessMsg}</span>
          </div>
        )}

        {/* Change Cover Image Modal */}
        {postForCoverChange && (
          <ChangeCoverImageModal
            isOpen={Boolean(postForCoverChange)}
            onClose={() => setPostForCoverChange(null)}
            post={postForCoverChange}
            onCoverUpdated={(newUrl, updatedPost) => {
              setPosts(prev => prev.map(p => p.id === updatedPost.id ? { ...p, ...updatedPost } : p));
            }}
          />
        )}
      </div>
    </div>
  );
}
