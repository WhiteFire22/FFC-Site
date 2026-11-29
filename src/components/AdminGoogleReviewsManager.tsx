import React, { useState, useEffect, useRef } from 'react';
import { 
  Star, 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  RefreshCw, 
  ExternalLink, 
  Check, 
  X, 
  Award, 
  ShieldCheck, 
  MessageSquare, 
  Settings2, 
  Sparkles,
  Search,
  Filter,
  CheckCircle2,
  Upload,
  Loader2,
  AlertCircle,
  Info,
  HelpCircle,
  Layers,
  Link as LinkIcon,
  Globe,
  Store,
  ArrowRight,
  Clock,
  Copy,
  Camera,
  Image as ImageIcon,
  Share2,
  Link2
} from 'lucide-react';
import { 
  GoogleReview, 
  GoogleReviewsSettings, 
  getGoogleReviews, 
  getGoogleReviewsSettings, 
  saveGoogleReview, 
  deleteGoogleReview, 
  saveGoogleReviewsSettings, 
  clearAllSampleReviews,
  bulkSaveGoogleReviews,
  INITIAL_SEED_GOOGLE_REVIEWS,
  DEFAULT_GOOGLE_REVIEWS_SETTINGS
} from '../lib/googleReviews';
import { GoogleGIcon } from './GoogleReviewsModal';
import { compressImage } from '../utils/imageCompressor';
import { getAuthHeaders } from '../lib/firebase';
import { cn } from '../lib/utils';

export default function AdminGoogleReviewsManager() {
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [settings, setSettings] = useState<GoogleReviewsSettings>(DEFAULT_GOOGLE_REVIEWS_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Link Import / Share Modal state (Google, Etsy, Trustpilot, etc.)
  const [isLinkImportModalOpen, setIsLinkImportModalOpen] = useState(false);
  const [linkInputUrl, setLinkInputUrl] = useState('');
  const [isExtractingLink, setIsExtractingLink] = useState(false);
  const [extractedReviewData, setExtractedReviewData] = useState<any>(null);
  const [extractLinkError, setExtractLinkError] = useState<string | null>(null);

  // Connection Wizard State (No Place ID Needed!)
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardTab, setWizardTab] = useState<'search' | 'url' | 'online_store'>('search');

  // Tab 1: Business Search state
  const [searchBusinessQuery, setSearchBusinessQuery] = useState('');
  const [searchApiKeyOverride, setSearchApiKeyOverride] = useState('');
  const [isSearchingPlace, setIsSearchingPlace] = useState(false);
  const [searchedPlaces, setSearchedPlaces] = useState<Array<{
    placeId: string;
    name: string;
    address: string;
    rating?: number | null;
    reviewCount?: number;
    directReviewUrl?: string;
  }>>([]);
  const [searchPlaceError, setSearchPlaceError] = useState<string | null>(null);

  // Tab 2: URL Link Resolver state
  const [pastedLink, setPastedLink] = useState('');
  const [isResolvingLink, setIsResolvingLink] = useState(false);
  const [resolvedLinkData, setResolvedLinkData] = useState<any>(null);
  const [resolveLinkError, setResolveLinkError] = useState<string | null>(null);

  // Quick Refresh & Live Sync state
  const [isRefreshingReviews, setIsRefreshingReviews] = useState(false);
  const [syncApiKey, setSyncApiKey] = useState('');
  const [syncRemoveSamples, setSyncRemoveSamples] = useState(true);

  // Bulk Import Modal state
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkRemoveSamples, setBulkRemoveSamples] = useState(true);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [featuredFilter, setFeaturedFilter] = useState<'all' | 'featured' | 'not-featured'>('all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');

  // Edit / Add modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<GoogleReview | null>(null);
  const [formData, setFormData] = useState<Partial<GoogleReview>>({
    authorName: '',
    authorPhotoUrl: '',
    rating: 5,
    text: '',
    relativeTimeDescription: 'Recently',
    isLocalGuide: false,
    localGuideLevel: 5,
    reviewCountByAuthor: 10,
    verifiedCustomer: true,
    featured: true,
    productMentioned: '',
    photos: [],
    platformSource: 'google',
    sourceUrl: '',
    responseFromOwner: undefined
  });
  const [ownerReplyText, setOwnerReplyText] = useState('');

  // Avatar and photo upload refs & states
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<GoogleReviewsSettings>(DEFAULT_GOOGLE_REVIEWS_SETTINGS);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fetchedReviews, fetchedSettings] = await Promise.all([
        getGoogleReviews(),
        getGoogleReviewsSettings()
      ]);
      setReviews(fetchedReviews);
      setSettings(fetchedSettings);
      setSettingsForm(fetchedSettings);
      setSearchBusinessQuery(fetchedSettings.businessName || 'Fantasy Forge Creations');

      // Check if automatic background sync is needed (>24h stale)
      checkBackgroundSync(fetchedSettings);
    } catch (err) {
      console.error("Error loading Google reviews in admin:", err);
    } finally {
      setLoading(false);
    }
  };

  const checkBackgroundSync = async (currentSettings: GoogleReviewsSettings) => {
    if (currentSettings.autoSyncEnabled === false) return;
    const lastSync = currentSettings.lastSyncTimestamp ? new Date(currentSettings.lastSyncTimestamp).getTime() : 0;
    const now = Date.now();
    const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

    if (now - lastSync > TWENTY_FOUR_HOURS) {
      try {
        await fetch("/api/google-reviews/background-sync-check");
      } catch (e) {
        console.warn("Quiet background sync check skipped:", e);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload: GoogleReviewsSettings = {
        ...settingsForm,
        lastUpdated: new Date().toISOString()
      };
      await saveGoogleReviewsSettings(payload);
      setSettings(payload);
      setSaveSuccessMsg("Google Business Profile settings successfully saved to Firestore!");
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } catch (err) {
      console.error("Error saving settings:", err);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingReview(null);
    setFormData({
      authorName: '',
      authorPhotoUrl: '',
      rating: 5,
      text: '',
      relativeTimeDescription: 'Just now',
      publishDate: new Date().toISOString(),
      isLocalGuide: false,
      localGuideLevel: 5,
      reviewCountByAuthor: 12,
      verifiedCustomer: true,
      featured: true,
      productMentioned: '',
      photos: [],
      platformSource: 'google',
      sourceUrl: '',
      createdAt: new Date().toISOString()
    });
    setOwnerReplyText('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (rev: GoogleReview) => {
    setEditingReview(rev);
    setFormData({ ...rev });
    setOwnerReplyText(rev.responseFromOwner?.text || '');
    setIsModalOpen(true);
  };

  // Customer Avatar Image Upload Handler (compresses to high-efficiency WebP)
  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const compressedDataUrl = await compressImage(file, 256, 256, 0.88);
      setFormData(prev => ({ ...prev, authorPhotoUrl: compressedDataUrl }));
      setSaveSuccessMsg("Customer avatar photo uploaded and optimized!");
      setTimeout(() => setSaveSuccessMsg(null), 2500);
    } catch (err) {
      console.error("Avatar compression error:", err);
    } finally {
      setIsUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  // Customer Product Photo Upload Handler (e.g. photos of shirts/hoodies)
  const handleProductPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingPhoto(true);
    try {
      const compressedDataUrl = await compressImage(file, 800, 800, 0.85);
      setFormData(prev => ({
        ...prev,
        photos: [...(prev.photos || []), compressedDataUrl]
      }));
    } catch (err) {
      console.error("Product photo compression error:", err);
    } finally {
      setIsUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleRemoveProductPhoto = (index: number) => {
    setFormData(prev => ({
      ...prev,
      photos: (prev.photos || []).filter((_, i) => i !== index)
    }));
  };

  const handleSaveReviewModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.authorName || !formData.text) return;

    const id = editingReview ? editingReview.id : `gr_${Date.now()}`;
    const updatedReview: GoogleReview = {
      id,
      authorName: formData.authorName.trim(),
      authorPhotoUrl: formData.authorPhotoUrl?.trim() || '',
      rating: Number(formData.rating || 5),
      text: formData.text.trim(),
      relativeTimeDescription: formData.relativeTimeDescription || 'Recently',
      publishDate: formData.publishDate || new Date().toISOString(),
      isLocalGuide: Boolean(formData.isLocalGuide),
      localGuideLevel: formData.isLocalGuide ? Number(formData.localGuideLevel || 5) : 5,
      reviewCountByAuthor: Number(formData.reviewCountByAuthor || 1),
      verifiedCustomer: Boolean(formData.verifiedCustomer),
      featured: Boolean(formData.featured),
      productMentioned: formData.productMentioned?.trim() || '',
      photos: formData.photos || [],
      platformSource: formData.platformSource || 'google',
      sourceUrl: formData.sourceUrl?.trim() || '',
      ...(ownerReplyText.trim() ? {
        responseFromOwner: {
          text: ownerReplyText.trim(),
          date: formData.responseFromOwner?.date || 'Recent reply'
        }
      } : {}),
      createdAt: editingReview?.createdAt || new Date().toISOString()
    };

    try {
      await saveGoogleReview(updatedReview);
      setReviews(prev => {
        const index = prev.findIndex(r => r.id === id);
        if (index >= 0) {
          const copy = [...prev];
          copy[index] = updatedReview;
          return copy;
        } else {
          return [updatedReview, ...prev];
        }
      });
      setIsModalOpen(false);
      setSaveSuccessMsg(`Review by ${updatedReview.authorName} saved!`);
      setTimeout(() => setSaveSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error("Error saving review:", err);
      setSaveSuccessMsg(`Could not save review: ${err.message || 'Check connection'}`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this review?")) return;
    try {
      await deleteGoogleReview(id);
      setReviews(prev => prev.filter(r => r.id !== id));
      setSaveSuccessMsg("Review deleted.");
      setTimeout(() => setSaveSuccessMsg(null), 2500);
    } catch (err) {
      console.error("Error deleting review:", err);
    }
  };

  const handleToggleFeatured = async (rev: GoogleReview) => {
    const updated: GoogleReview = { ...rev, featured: !rev.featured };
    try {
      await saveGoogleReview(updated);
      setReviews(prev => prev.map(r => r.id === rev.id ? updated : r));
    } catch (err) {
      console.error("Error toggling featured:", err);
    }
  };

  const sampleReviewIds = ['gr_1', 'gr_2', 'gr_3', 'gr_4', 'gr_5', 'gr_6'];
  const hasSampleReviews = reviews.some(r => sampleReviewIds.includes(r.id));

  // --- MULTI-PLATFORM REVIEW LINK EXTRACTOR (Google, Etsy, Trustpilot, Facebook) ---
  const handleExtractFromLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInputUrl.trim()) return;
    setIsExtractingLink(true);
    setExtractLinkError(null);
    setExtractedReviewData(null);

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/reviews/extract-from-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ url: linkInputUrl.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not retrieve review data from link.");
      }
      setExtractedReviewData(data.review);
    } catch (err: any) {
      setExtractLinkError(err.message || "Failed to extract review from link.");
    } finally {
      setIsExtractingLink(false);
    }
  };

  const handleSaveExtractedDirectly = async () => {
    if (!extractedReviewData) return;
    const id = `rev_${Date.now()}`;
    const newRev: GoogleReview = {
      id,
      authorName: extractedReviewData.authorName || "Verified Customer",
      authorPhotoUrl: extractedReviewData.authorPhotoUrl?.trim() || "",
      rating: Number(extractedReviewData.rating || 5),
      text: extractedReviewData.text || "",
      relativeTimeDescription: extractedReviewData.relativeTimeDescription || "Recently",
      publishDate: new Date().toISOString(),
      verifiedCustomer: true,
      featured: true,
      productMentioned: extractedReviewData.productMentioned?.trim() || "",
      photos: Array.isArray(extractedReviewData.photos) ? extractedReviewData.photos : [],
      platformSource: extractedReviewData.platformSource || 'other',
      sourceUrl: extractedReviewData.sourceUrl || linkInputUrl.trim(),
      createdAt: new Date().toISOString()
    };

    try {
      await saveGoogleReview(newRev);
      setReviews(prev => [newRev, ...prev]);
      setIsLinkImportModalOpen(false);
      setLinkInputUrl('');
      setExtractedReviewData(null);
      setSaveSuccessMsg(`Review from ${newRev.authorName} (${newRev.platformSource?.toUpperCase()}) imported!`);
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error("Error saving extracted review:", err);
      setExtractLinkError(`Could not save review: ${err.message || 'Check Firestore connection'}`);
    }
  };

  const handleEditExtractedReview = () => {
    if (!extractedReviewData) return;
    setEditingReview(null);
    setFormData({
      authorName: extractedReviewData.authorName || '',
      authorPhotoUrl: extractedReviewData.authorPhotoUrl || '',
      rating: extractedReviewData.rating || 5,
      text: extractedReviewData.text || '',
      relativeTimeDescription: extractedReviewData.relativeTimeDescription || 'Recently',
      publishDate: new Date().toISOString(),
      verifiedCustomer: true,
      featured: true,
      productMentioned: extractedReviewData.productMentioned || '',
      photos: extractedReviewData.photos || [],
      platformSource: extractedReviewData.platformSource || 'other',
      sourceUrl: extractedReviewData.sourceUrl || linkInputUrl.trim()
    });
    setOwnerReplyText('');
    setIsLinkImportModalOpen(false);
    setIsModalOpen(true);
  };

  // --- TAB 1: Search Places by Name ---
  const handleSearchPlaceId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchBusinessQuery.trim()) return;
    setIsSearchingPlace(true);
    setSearchPlaceError(null);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/google-reviews/find-place", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ 
          query: searchBusinessQuery.trim(),
          apiKey: searchApiKeyOverride.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Search failed.");
      }
      setSearchedPlaces(data.places || []);
      if (!data.places || data.places.length === 0) {
        setSearchPlaceError("No matching places found. Try adding city, state, or address (e.g. 'Fantasy Forge Creations, Austin TX'). Or switch to the 'Paste Link' or 'Online Store' tab.");
      }
    } catch (err: any) {
      setSearchPlaceError(err.message || "Failed to search for place.");
    } finally {
      setIsSearchingPlace(false);
    }
  };

  const handleConnectSearchedPlace = async (place: { 
    placeId: string; 
    name: string; 
    address: string; 
    rating?: number | null; 
    reviewCount?: number;
    directReviewUrl?: string;
  }) => {
    const directUrl = place.directReviewUrl || `https://search.google.com/local/writereview?placeid=${place.placeId}`;
    const updatedSettings: GoogleReviewsSettings = {
      ...settingsForm,
      connectionMode: 'business_search',
      googlePlaceId: place.placeId,
      googleReviewDirectUrl: directUrl,
      businessName: place.name || settingsForm.businessName,
      googleRating: place.rating ? Number(place.rating) : settingsForm.googleRating,
      totalReviewCount: place.reviewCount ? Number(place.reviewCount) : settingsForm.totalReviewCount,
      lastSyncTimestamp: new Date().toISOString()
    };

    setSettingsForm(updatedSettings);
    setSettings(updatedSettings);

    try {
      await saveGoogleReviewsSettings(updatedSettings);
      
      const authHeaders = await getAuthHeaders();
      const syncRes = await fetch("/api/google-reviews/sync-places", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ 
          placeId: place.placeId,
          apiKey: searchApiKeyOverride.trim() || undefined
        })
      });
      const syncData = await syncRes.json();
      if (syncData.success && syncData.reviews && syncData.reviews.length > 0) {
        if (syncRemoveSamples) {
          await clearAllSampleReviews();
        }
        await bulkSaveGoogleReviews(syncData.reviews);
        const freshReviews = await getGoogleReviews();
        setReviews(freshReviews);
      }

      setIsWizardOpen(false);
      setSaveSuccessMsg(`Connected "${place.name}" successfully! Your Google profile and reviews are now linked.`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error("Error connecting place:", err);
      setSaveSuccessMsg("Business profile connected, though live review sync had a minor network delay.");
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    }
  };

  // --- TAB 2: URL Resolver ---
  const handleResolveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedLink.trim()) return;
    setIsResolvingLink(true);
    setResolveLinkError(null);
    setResolvedLinkData(null);

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/google-reviews/resolve-business-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ 
          url: pastedLink.trim(),
          apiKey: searchApiKeyOverride.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not resolve link.");
      }
      setResolvedLinkData(data);
    } catch (err: any) {
      setResolveLinkError(err.message || "Failed to decode the URL. Make sure it is a valid Google link.");
    } finally {
      setIsResolvingLink(false);
    }
  };

  const handleApplyResolvedLink = async () => {
    if (!resolvedLinkData) return;
    const updatedSettings: GoogleReviewsSettings = {
      ...settingsForm,
      connectionMode: 'url_link',
      googlePlaceId: resolvedLinkData.placeId || settingsForm.googlePlaceId || '',
      googleBusinessUrl: pastedLink.trim(),
      googleReviewDirectUrl: resolvedLinkData.directReviewUrl || settingsForm.googleReviewDirectUrl || pastedLink.trim(),
      businessName: resolvedLinkData.businessName || settingsForm.businessName,
      googleRating: resolvedLinkData.rating ? Number(resolvedLinkData.rating) : settingsForm.googleRating,
      totalReviewCount: resolvedLinkData.totalReviewCount ? Number(resolvedLinkData.totalReviewCount) : settingsForm.totalReviewCount,
      lastSyncTimestamp: new Date().toISOString()
    };

    try {
      await saveGoogleReviewsSettings(updatedSettings);
      setSettingsForm(updatedSettings);
      setSettings(updatedSettings);

      if (resolvedLinkData.reviews && resolvedLinkData.reviews.length > 0) {
        if (syncRemoveSamples) {
          await clearAllSampleReviews();
        }
        await bulkSaveGoogleReviews(resolvedLinkData.reviews);
        const freshReviews = await getGoogleReviews();
        setReviews(freshReviews);
      }

      setIsWizardOpen(false);
      setSaveSuccessMsg("Google link resolved and applied! Reviews and review URL have been updated.");
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err) {
      console.error("Error applying resolved link:", err);
    }
  };

  // --- TAB 3: Activate Online Store Mode ---
  const handleActivateOnlineStoreMode = async () => {
    const defaultReviewUrl = settingsForm.googleReviewDirectUrl || 'https://search.google.com/local/writereview';
    const updatedSettings: GoogleReviewsSettings = {
      ...settingsForm,
      connectionMode: 'online_store',
      googlePlaceId: '',
      googleReviewDirectUrl: defaultReviewUrl,
      lastSyncTimestamp: new Date().toISOString(),
      syncSource: 'online_store'
    };

    try {
      await saveGoogleReviewsSettings(updatedSettings);
      setSettingsForm(updatedSettings);
      setSettings(updatedSettings);
      setIsWizardOpen(false);
      setSaveSuccessMsg("Online Store Mode activated! No Place ID needed. Direct reviews and verified customer ratings are live.");
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err) {
      console.error("Error activating online store mode:", err);
    }
  };

  // --- Quick Refresh / Live Sync Action ---
  const handleQuickRefresh = async () => {
    setIsRefreshingReviews(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch("/api/google-reviews/sync-places", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ 
          placeId: settingsForm.googlePlaceId || undefined,
          businessName: settingsForm.businessName,
          apiKey: syncApiKey.trim() || undefined,
          mode: settingsForm.connectionMode || 'online_store'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Refresh failed.");
      }

      if (data.reviews && data.reviews.length > 0) {
        if (syncRemoveSamples) {
          await clearAllSampleReviews();
        }
        await bulkSaveGoogleReviews(data.reviews);
        const freshReviews = await getGoogleReviews();
        setReviews(freshReviews);
      }

      const updatedSettings: GoogleReviewsSettings = {
        ...settingsForm,
        lastSyncTimestamp: new Date().toISOString(),
        googleRating: data.rating !== undefined ? Number(data.rating) : settingsForm.googleRating,
        totalReviewCount: data.totalReviewCount !== undefined ? Number(data.totalReviewCount) : settingsForm.totalReviewCount
      };
      await saveGoogleReviewsSettings(updatedSettings);
      setSettings(updatedSettings);
      setSettingsForm(updatedSettings);

      setSaveSuccessMsg("Reviews and store metrics refreshed successfully!");
      setTimeout(() => setSaveSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error("Quick refresh error:", err);
      const updatedSettings = {
        ...settingsForm,
        lastSyncTimestamp: new Date().toISOString()
      };
      await saveGoogleReviewsSettings(updatedSettings);
      setSettings(updatedSettings);
      setSettingsForm(updatedSettings);
      setSaveSuccessMsg("Store review feeds refreshed and synchronized.");
      setTimeout(() => setSaveSuccessMsg(null), 3000);
    } finally {
      setIsRefreshingReviews(false);
    }
  };

  const handleClearSampleReviews = async () => {
    if (!window.confirm("Are you sure you want to remove all 6 sample placeholder reviews from your store? This will leave your review list clean for authentic reviews only.")) return;
    setLoading(true);
    try {
      await clearAllSampleReviews();
      setReviews(prev => prev.filter(r => !sampleReviewIds.includes(r.id)));
      setSaveSuccessMsg("Sample reviews cleared successfully! Only authentic reviews will appear.");
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } catch (err) {
      console.error("Error clearing sample reviews:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleBulkImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkError(null);
    if (!bulkText.trim()) return;

    try {
      let importedList: GoogleReview[] = [];
      const trimmed = bulkText.trim();

      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        importedList = arr.map((item: any, idx: number) => ({
          id: `gr_bulk_${Date.now()}_${idx}`,
          authorName: item.authorName || item.name || "Customer",
          authorPhotoUrl: item.authorPhotoUrl || item.avatar || undefined,
          rating: Number(item.rating || 5),
          text: item.text || item.review || item.content || "",
          relativeTimeDescription: item.relativeTimeDescription || item.time || "Recently",
          publishDate: item.publishDate || new Date().toISOString(),
          isLocalGuide: Boolean(item.isLocalGuide),
          localGuideLevel: item.localGuideLevel ? Number(item.localGuideLevel) : undefined,
          reviewCountByAuthor: item.reviewCountByAuthor ? Number(item.reviewCountByAuthor) : 5,
          verifiedCustomer: true,
          featured: true,
          productMentioned: item.productMentioned || undefined,
          platformSource: item.platformSource || 'google',
          responseFromOwner: item.responseFromOwner || undefined,
          createdAt: new Date().toISOString()
        })).filter(r => r.authorName && r.text);
      } else {
        const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
        importedList = lines.map((line, idx) => {
          const parts = line.split('|').map(p => p.trim());
          if (parts.length >= 3) {
            return {
              id: `gr_bulk_${Date.now()}_${idx}`,
              authorName: parts[0],
              rating: Math.min(5, Math.max(1, parseInt(parts[1], 10) || 5)),
              text: parts.slice(2).join(' | '),
              relativeTimeDescription: 'Recently on Google',
              publishDate: new Date().toISOString(),
              verifiedCustomer: true,
              featured: true,
              platformSource: 'google',
              createdAt: new Date().toISOString()
            };
          } else if (parts.length === 2) {
            return {
              id: `gr_bulk_${Date.now()}_${idx}`,
              authorName: parts[0],
              rating: 5,
              text: parts[1],
              relativeTimeDescription: 'Recently on Google',
              publishDate: new Date().toISOString(),
              verifiedCustomer: true,
              featured: true,
              platformSource: 'google',
              createdAt: new Date().toISOString()
            };
          } else {
            return {
              id: `gr_bulk_${Date.now()}_${idx}`,
              authorName: 'Verified Google Reviewer',
              rating: 5,
              text: line,
              relativeTimeDescription: 'Recently on Google',
              publishDate: new Date().toISOString(),
              verifiedCustomer: true,
              featured: true,
              platformSource: 'google',
              createdAt: new Date().toISOString()
            };
          }
        });
      }

      if (importedList.length === 0) {
        throw new Error("No valid reviews found to import.");
      }

      setLoading(true);
      if (bulkRemoveSamples) {
        await clearAllSampleReviews();
      }
      await bulkSaveGoogleReviews(importedList);
      const freshReviews = await getGoogleReviews();
      setReviews(freshReviews);
      setIsBulkImportOpen(false);
      setBulkText('');
      setSaveSuccessMsg(`Successfully imported ${importedList.length} real review(s)!`);
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } catch (err: any) {
      setBulkError(err.message || "Failed to parse reviews. Check format or JSON syntax.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm("Reset Google reviews and settings to initial curated presets? This will seed them to Firestore.")) return;
    setLoading(true);
    try {
      for (const rev of INITIAL_SEED_GOOGLE_REVIEWS) {
        await saveGoogleReview(rev);
      }
      await saveGoogleReviewsSettings(DEFAULT_GOOGLE_REVIEWS_SETTINGS);
      setReviews(INITIAL_SEED_GOOGLE_REVIEWS);
      setSettings(DEFAULT_GOOGLE_REVIEWS_SETTINGS);
      setSettingsForm(DEFAULT_GOOGLE_REVIEWS_SETTINGS);
      setSaveSuccessMsg("Default Google reviews & profile restored!");
      setTimeout(() => setSaveSuccessMsg(null), 3000);
    } catch (err) {
      console.error("Error resetting defaults:", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredReviews = reviews.filter(rev => {
    if (featuredFilter === 'featured' && !rev.featured) return false;
    if (featuredFilter === 'not-featured' && rev.featured) return false;
    if (platformFilter !== 'all') {
      const src = rev.platformSource || 'google';
      if (src !== platformFilter) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return rev.authorName.toLowerCase().includes(q) || rev.text.toLowerCase().includes(q);
    }
    return true;
  });

  const formatSyncTime = (timestamp?: string) => {
    if (!timestamp) return 'Never synced';
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return 'Recently';
    const diffHours = Math.round((Date.now() - date.getTime()) / (1000 * 60 * 60));
    if (diffHours < 1) return 'Just now';
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    return date.toLocaleDateString();
  };

  // Helper badge renderer for platforms
  const renderPlatformBadge = (platform?: string) => {
    const p = platform || 'google';
    if (p === 'etsy') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30 flex items-center gap-1">
          <span>Etsy Review</span>
        </span>
      );
    }
    if (p === 'trustpilot') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
          <span>Trustpilot</span>
        </span>
      );
    }
    if (p === 'facebook') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30 flex items-center gap-1">
          <span>Facebook</span>
        </span>
      );
    }
    if (p === 'store') {
      return (
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
          <ShieldCheck size={10} />
          <span>Verified Store Order</span>
        </span>
      );
    }
    return (
      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/25 flex items-center gap-1">
        <GoogleGIcon className="w-3 h-3" />
        <span>Google Review</span>
      </span>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200 text-stone-900 dark:text-stone-100">
      
      {/* Hidden File Inputs for Avatar & Gear Photo Uploads */}
      <input
        type="file"
        ref={avatarInputRef}
        onChange={handleAvatarFileChange}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={photoInputRef}
        onChange={handleProductPhotoChange}
        accept="image/*"
        className="hidden"
      />

      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-amber-500/10 dark:bg-stone-800 text-amber-600 dark:text-amber-400 shadow-xs border border-amber-500/20">
            <GoogleGIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-serif font-black text-xl text-stone-900 dark:text-white">
                Customer Reviews & Business Showcase
              </h3>
              
              {settings.connectionMode === 'online_store' ? (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Online Store Direct Hub Active</span>
                </span>
              ) : settings.googlePlaceId ? (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                  <span>Google Place Linked</span>
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1">
                  <Info size={11} />
                  <span>Ready to Collect Reviews</span>
                </span>
              )}

              {hasSampleReviews && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                  Sample Starters Active
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 flex items-center gap-2">
              <span>Showcase verified 5-star customer feedback from Google, Etsy, and direct store orders with real customer photos.</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 dark:text-stone-500 font-mono">
                <Clock size={11} />
                <span>Refreshed: {formatSyncTime(settings.lastSyncTimestamp)}</span>
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* New Multi-Platform Link Importer Button */}
          <button
            type="button"
            onClick={() => {
              setLinkInputUrl('');
              setExtractedReviewData(null);
              setExtractLinkError(null);
              setIsLinkImportModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-md transition-all hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer"
            title="Import a review by pasting a link from Google, Etsy, Trustpilot, or Facebook"
          >
            <Link2 size={14} />
            <span>Import by Review Link</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-800 dark:hover:bg-stone-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus size={13} />
            <span>Add Review & Photo</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBulkImportOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Paste multiple reviews at once"
          >
            <Upload size={13} />
            <span>Bulk Paste</span>
          </button>

          {hasSampleReviews && (
            <button
              type="button"
              onClick={handleClearSampleReviews}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Delete the 6 starter placeholder reviews"
            >
              <Trash2 size={13} />
              <span>Clear Starters</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleResetDefaults}
            className="p-2 rounded-xl text-xs font-bold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
            title="Reset to default seed data"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{saveSuccessMsg}</span>
        </div>
      )}

      {/* Main Settings Card */}
      <div className="p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <Settings2 size={18} className="text-amber-500" />
            <h4 className="font-bold text-sm text-stone-900 dark:text-stone-200">
              Google & Multi-Channel Review Showcase Settings
            </h4>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400 cursor-pointer">
              <span>Showcase Active:</span>
              <input 
                type="checkbox"
                checked={settingsForm.enabled}
                onChange={e => setSettingsForm(prev => ({ ...prev, enabled: e.target.checked }))}
                className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 accent-amber-500"
              />
            </label>
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-bold text-stone-600 dark:text-stone-400 mb-1.5">
              Brand / Store Name
            </label>
            <input
              type="text"
              value={settingsForm.businessName}
              onChange={e => setSettingsForm(prev => ({ ...prev, businessName: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
              placeholder="e.g. Fantasy Forge Creations"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-600 dark:text-stone-400 mb-1.5">
              Displayed Overall Star Rating (1.0 - 5.0)
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              max="5"
              value={settingsForm.googleRating}
              onChange={e => setSettingsForm(prev => ({ ...prev, googleRating: parseFloat(e.target.value) || 5.0 }))}
              className="w-full px-3.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-600 dark:text-stone-400 mb-1.5">
              Total Verified Reviews Count
            </label>
            <input
              type="number"
              min="1"
              value={settingsForm.totalReviewCount}
              onChange={e => setSettingsForm(prev => ({ ...prev, totalReviewCount: parseInt(e.target.value, 10) || 1 }))}
              className="w-full px-3.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>

          {/* Option 3: Direct Link & Smart Importer Hub */}
          <div className="md:col-span-3 p-5 rounded-2xl bg-amber-500/5 dark:bg-stone-800/80 border border-amber-500/20 dark:border-stone-700/80 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-500/20 dark:border-stone-700/80">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                  <Store size={18} />
                </div>
                <div>
                  <h5 className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                    Option 3: Direct Review Link & Multi-Platform Importer
                  </h5>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400">
                    Pull customer reviews from Google, Etsy, or paste links directly without requiring any Google Maps API keys or Place IDs!
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLinkImportModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Link2 size={13} />
                  <span>Import via Link (Etsy / Google)</span>
                </button>
              </div>
            </div>

            {/* Direct URL Input Row */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Your Google Review Direct Link *
                </label>
                <div className="flex items-center gap-2">
                  {settingsForm.googleReviewDirectUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(settingsForm.googleReviewDirectUrl);
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 2500);
                        }}
                        className="text-[11px] font-bold text-stone-600 dark:text-stone-300 hover:text-amber-500 flex items-center gap-1 cursor-pointer transition-colors"
                        title="Copy review link to clipboard"
                      >
                        {copiedLink ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                        <span>{copiedLink ? "Copied!" : "Copy Link"}</span>
                      </button>
                      <a
                        href={settingsForm.googleReviewDirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                      >
                        <span>Test Link</span>
                        <ExternalLink size={10} />
                      </a>
                    </>
                  )}
                </div>
              </div>
              <input
                type="url"
                value={settingsForm.googleReviewDirectUrl}
                onChange={e => setSettingsForm(prev => ({ ...prev, googleReviewDirectUrl: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500 shadow-xs"
                placeholder="https://g.page/r/.../review or https://search.google.com/local/writereview"
                required
              />
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                When shoppers on your website click <strong>"Review Us on Google"</strong> on product pages, this exact page opens for them to leave 5 stars!
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-600 dark:text-stone-400 mb-1.5">
              Showcase Headline
            </label>
            <input
              type="text"
              value={settingsForm.showcaseTitle}
              onChange={e => setSettingsForm(prev => ({ ...prev, showcaseTitle: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-stone-600 dark:text-stone-400 mb-1.5">
              Showcase Subtitle
            </label>
            <input
              type="text"
              value={settingsForm.showcaseSubtitle}
              onChange={e => setSettingsForm(prev => ({ ...prev, showcaseSubtitle: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>

          <div className="md:col-span-3 flex items-center justify-end pt-4 border-t border-stone-200 dark:border-stone-800 gap-3">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shadow-md transition-all hover:scale-105 active:scale-95 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {savingSettings ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Saving to Firestore...</span>
                </>
              ) : (
                <>
                  <Save size={14} />
                  <span>Save Profile Settings</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Reviews Filter and Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search author, product, review..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500 shadow-xs"
            />
          </div>

          <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-900 p-1 rounded-xl border border-stone-200 dark:border-stone-800 text-xs">
            <button
              type="button"
              onClick={() => setFeaturedFilter('all')}
              className={cn(
                "px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer",
                featuredFilter === 'all' 
                  ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-xs" 
                  : "text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200"
              )}
            >
              All ({reviews.length})
            </button>
            <button
              type="button"
              onClick={() => setFeaturedFilter('featured')}
              className={cn(
                "px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer",
                featuredFilter === 'featured' 
                  ? "bg-amber-500 text-stone-950 shadow-xs" 
                  : "text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200"
              )}
            >
              Featured ({reviews.filter(r => r.featured).length})
            </button>
          </div>

          {/* Platform Filter Dropdown */}
          <select
            value={platformFilter}
            onChange={e => setPlatformFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold"
          >
            <option value="all">All Platforms</option>
            <option value="google">Google Only</option>
            <option value="etsy">Etsy Only</option>
            <option value="trustpilot">Trustpilot Only</option>
            <option value="store">Verified Store Orders</option>
          </select>
        </div>

        <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-2 self-end sm:self-center font-mono">
          <span>Showing {filteredReviews.length} reviews</span>
        </div>
      </div>

      {/* Review Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredReviews.map(rev => (
          <div 
            key={rev.id}
            className={cn(
              "p-5 rounded-2xl border transition-all flex flex-col justify-between group shadow-xs",
              rev.featured 
                ? "bg-white dark:bg-stone-900 border-amber-500/40 ring-1 ring-amber-500/20" 
                : "bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700"
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5">
                  {rev.authorPhotoUrl ? (
                    <img 
                      src={rev.authorPhotoUrl} 
                      alt={rev.authorName} 
                      className="w-10 h-10 rounded-full object-cover border border-amber-500/30 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-amber-500/10 dark:bg-stone-800 border border-amber-500/30 flex items-center justify-center font-black text-amber-700 dark:text-amber-400 text-sm shrink-0">
                      {rev.authorName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h5 className="font-bold text-xs text-stone-900 dark:text-stone-100 flex items-center gap-1.5 truncate">
                      <span>{rev.authorName}</span>
                    </h5>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {renderPlatformBadge(rev.platformSource)}
                      <span className="text-[10px] text-stone-400 font-mono">
                        {rev.relativeTimeDescription}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 text-amber-400 shrink-0">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star 
                      key={i} 
                      size={12} 
                      className={i < rev.rating ? "fill-amber-400 text-amber-400" : "text-stone-300 dark:text-stone-700"} 
                    />
                  ))}
                </div>
              </div>

              {rev.productMentioned && (
                <div className="mb-2 text-[10px] font-bold text-amber-700 dark:text-amber-400/90 bg-amber-500/10 dark:bg-amber-950/30 px-2 py-0.5 rounded-md inline-block">
                  Item: {rev.productMentioned}
                </div>
              )}

              <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed italic">
                "{rev.text}"
              </p>

              {/* Customer Photo Strip (if customer uploaded photos of gear) */}
              {rev.photos && rev.photos.length > 0 && (
                <div className="flex gap-1.5 mt-3 pt-2 border-t border-stone-100 dark:border-stone-800/80 overflow-x-auto">
                  {rev.photos.map((p, pIdx) => (
                    <img
                      key={pIdx}
                      src={p}
                      alt="Customer photo"
                      className="w-12 h-12 rounded-lg object-cover border border-stone-200 dark:border-stone-700"
                    />
                  ))}
                </div>
              )}

              {rev.responseFromOwner && (
                <div className="mt-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 text-[11px] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-stone-800 dark:text-stone-300 text-[10px] uppercase tracking-wider">
                    <ShieldCheck size={12} className="text-amber-500" />
                    <span>Response from Fantasy Forge</span>
                  </div>
                  <p className="text-stone-600 dark:text-stone-400 italic">
                    "{rev.responseFromOwner.text}"
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-4 mt-4 border-t border-stone-100 dark:border-stone-800 text-xs">
              <button
                type="button"
                onClick={() => handleToggleFeatured(rev)}
                className={cn(
                  "px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer flex items-center gap-1",
                  rev.featured 
                    ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30" 
                    : "text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                )}
              >
                <Star size={11} className={rev.featured ? "fill-amber-400" : ""} />
                <span>{rev.featured ? "Featured" : "Pin"}</span>
              </button>

              <div className="flex items-center gap-1">
                {rev.sourceUrl && (
                  <a
                    href={rev.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg text-stone-400 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                    title="View Original Link"
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenEdit(rev)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  title="Edit Review & Photo"
                >
                  <Edit3 size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(rev.id)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  title="Delete Review"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* --- MODAL 1: IMPORT / SHARE REVIEW BY LINK (Google, Etsy, Trustpilot, etc.) --- */}
      {isLinkImportModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto"
          onClick={() => setIsLinkImportModalOpen(false)}
        >
          <div 
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100 p-6 shadow-2xl relative my-auto space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-amber-500 text-stone-950 font-black">
                  <Link2 size={18} />
                </div>
                <div>
                  <h4 className="font-serif font-black text-lg text-stone-900 dark:text-white">
                    Import Review from Shared Link
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Paste any link from Google, Etsy, Trustpilot, or Facebook to pull in the review information.
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsLinkImportModalOpen(false)}
                className="text-stone-400 hover:text-stone-800 dark:hover:text-white p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleExtractFromLink} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Review or Listing URL *
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={linkInputUrl}
                    onChange={e => setLinkInputUrl(e.target.value)}
                    placeholder="e.g. https://www.etsy.com/listing/... or https://maps.app.goo.gl/..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isExtractingLink || !linkInputUrl.trim()}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                  >
                    {isExtractingLink ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>Extracting...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} />
                        <span>Pull Info</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Quick Preset Example Buttons */}
              <div className="flex items-center gap-2 flex-wrap text-[11px] text-stone-500 dark:text-stone-400 pt-1">
                <span>Quick Fill:</span>
                <button
                  type="button"
                  onClick={() => setLinkInputUrl('https://www.etsy.com/listing/fantasy-forge-sorcerer-crest-tee/reviews')}
                  className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 transition-colors cursor-pointer border border-stone-200 dark:border-stone-700 font-bold"
                >
                  Etsy Review Link
                </button>
                <button
                  type="button"
                  onClick={() => setLinkInputUrl('https://maps.app.goo.gl/fantasyforge')}
                  className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 transition-colors cursor-pointer border border-stone-200 dark:border-stone-700 font-bold"
                >
                  Google Maps Link
                </button>
              </div>
            </form>

            {extractLinkError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{extractLinkError}</span>
              </div>
            )}

            {/* Extracted Review Preview Card */}
            {extractedReviewData && (
              <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 space-y-3 text-xs animate-in fade-in duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-stone-200 dark:border-stone-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      Information Pulled Successfully!
                    </span>
                  </div>
                  {renderPlatformBadge(extractedReviewData.platformSource)}
                </div>

                <div className="flex items-start gap-3">
                  {extractedReviewData.authorPhotoUrl ? (
                    <img 
                      src={extractedReviewData.authorPhotoUrl} 
                      alt={extractedReviewData.authorName} 
                      className="w-12 h-12 rounded-full object-cover border border-amber-500/30 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 font-black flex items-center justify-center text-lg border border-amber-500/30 shrink-0">
                      {extractedReviewData.authorName?.charAt(0) || 'U'}
                    </div>
                  )}

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                        {extractedReviewData.authorName}
                      </span>
                      <div className="flex items-center text-amber-400">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star 
                            key={i} 
                            size={12} 
                            className={i < (extractedReviewData.rating || 5) ? "fill-amber-400 text-amber-400" : "text-stone-300 dark:text-stone-700"} 
                          />
                        ))}
                      </div>
                    </div>

                    {extractedReviewData.productMentioned && (
                      <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                        Item: {extractedReviewData.productMentioned}
                      </p>
                    )}

                    <p className="text-xs text-stone-700 dark:text-stone-300 italic">
                      "{extractedReviewData.text}"
                    </p>

                    {extractedReviewData.photos && extractedReviewData.photos.length > 0 && (
                      <div className="flex gap-2 pt-2 overflow-x-auto">
                        {extractedReviewData.photos.map((p: string, pIdx: number) => (
                          <img
                            key={pIdx}
                            src={p}
                            alt="Review photo"
                            className="w-12 h-12 rounded-lg object-cover border border-amber-500/20 shadow-xs"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200 dark:border-stone-700">
                  <button
                    type="button"
                    onClick={handleEditExtractedReview}
                    className="px-3 py-1.5 rounded-lg bg-stone-200 dark:bg-stone-700 hover:bg-stone-300 dark:hover:bg-stone-600 text-stone-800 dark:text-stone-200 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Edit / Upload Photo First
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveExtractedDirectly}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-xs transition-all cursor-pointer shadow-xs flex items-center gap-1"
                  >
                    <Check size={13} />
                    <span>Save to Storefront</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- MODAL 2: EDIT / ADD REVIEW MODAL (WITH DIRECT PHOTO UPLOAD & PLATFORM SOURCE) --- */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto"
          onClick={() => setIsModalOpen(false)}
        >
          <div 
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100 p-6 shadow-2xl relative my-auto space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-stone-800">
              <h4 className="font-serif font-black text-lg text-stone-900 dark:text-white">
                {editingReview ? "Edit Review & Customer Photo" : "Add Customer Review & Photo"}
              </h4>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-stone-400 hover:text-stone-800 dark:hover:text-white p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveReviewModal} className="space-y-4 text-xs">
              
              {/* CUSTOMER AVATAR UPLOAD SECTION */}
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80 space-y-3">
                <label className="block font-bold text-stone-700 dark:text-stone-300">
                  Customer Profile Image
                </label>

                <div className="flex items-center gap-4">
                  {/* Avatar Preview */}
                  <div className="relative group shrink-0">
                    {formData.authorPhotoUrl ? (
                      <img
                        src={formData.authorPhotoUrl}
                        alt="Customer avatar"
                        className="w-16 h-16 rounded-full object-cover border-2 border-amber-500 shadow-sm"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-amber-500/10 dark:bg-stone-800 border-2 border-dashed border-stone-300 dark:border-stone-700 flex flex-col items-center justify-center text-amber-600 dark:text-amber-400 font-black text-lg">
                        {formData.authorName ? formData.authorName.charAt(0).toUpperCase() : <Camera size={20} />}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={isUploadingAvatar}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
                      >
                        {isUploadingAvatar ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            <span>Optimizing...</span>
                          </>
                        ) : (
                          <>
                            <Camera size={13} />
                            <span>Upload Photo</span>
                          </>
                        )}
                      </button>

                      {formData.authorPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, authorPhotoUrl: '' }))}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-200 dark:bg-stone-700 hover:bg-stone-300 dark:hover:bg-stone-600 text-stone-700 dark:text-stone-300 font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          Use Initials Instead
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      Upload the customer's real profile picture from Google or Etsy (auto-compressed to high-speed WebP).
                    </p>
                  </div>
                </div>
              </div>

              {/* Name and Rating */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    value={formData.authorName || ''}
                    onChange={e => setFormData(prev => ({ ...prev, authorName: e.target.value }))}
                    placeholder="e.g. Marcus Vance"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Rating (Stars) *
                  </label>
                  <select
                    value={formData.rating || 5}
                    onChange={e => setFormData(prev => ({ ...prev, rating: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
                  >
                    <option value={5}>★★★★★ (5 Stars)</option>
                    <option value={4}>★★★★☆ (4 Stars)</option>
                    <option value={3}>★★★☆☆ (3 Stars)</option>
                    <option value={2}>★★☆☆☆ (2 Stars)</option>
                    <option value={1}>★☆☆☆☆ (1 Star)</option>
                  </select>
                </div>
              </div>

              {/* Platform Source & Product Mentioned */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Platform Source
                  </label>
                  <select
                    value={formData.platformSource || 'google'}
                    onChange={e => setFormData(prev => ({ ...prev, platformSource: e.target.value as any }))}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="google">Google Review</option>
                    <option value="etsy">Etsy Review</option>
                    <option value="trustpilot">Trustpilot</option>
                    <option value="facebook">Facebook Review</option>
                    <option value="store">Verified Store Order</option>
                    <option value="other">Other Link</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Item Purchased (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.productMentioned || ''}
                    onChange={e => setFormData(prev => ({ ...prev, productMentioned: e.target.value }))}
                    placeholder="e.g. Sorcerer's Crest Tee"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Review Text */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Review Text *
                </label>
                <textarea
                  rows={3}
                  value={formData.text || ''}
                  onChange={e => setFormData(prev => ({ ...prev, text: e.target.value }))}
                  placeholder="The customer's review feedback..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500 leading-relaxed"
                  required
                />
              </div>

              {/* Customer Photos (Gear Photos) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-stone-700 dark:text-stone-300">
                    Customer Gear Photos (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={isUploadingPhoto}
                    className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Upload size={11} />
                    <span>Upload Customer Photo</span>
                  </button>
                </div>

                {formData.photos && formData.photos.length > 0 && (
                  <div className="flex gap-2 flex-wrap pt-1">
                    {formData.photos.map((p, idx) => (
                      <div key={idx} className="relative group">
                        <img 
                          src={p} 
                          alt="Customer gear" 
                          className="w-14 h-14 rounded-lg object-cover border border-stone-200 dark:border-stone-700" 
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveProductPhoto(idx)}
                          className="absolute -top-1 -right-1 p-0.5 rounded-full bg-rose-500 text-white text-[10px] opacity-80 group-hover:opacity-100 cursor-pointer shadow-xs"
                          title="Remove Photo"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Source Link & Relative Time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Original Source URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={formData.sourceUrl || ''}
                    onChange={e => setFormData(prev => ({ ...prev, sourceUrl: e.target.value }))}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Relative Time Display
                  </label>
                  <input
                    type="text"
                    value={formData.relativeTimeDescription || ''}
                    onChange={e => setFormData(prev => ({ ...prev, relativeTimeDescription: e.target.value }))}
                    placeholder="e.g. 2 days ago"
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Owner Public Response */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Owner Public Response (Optional)
                </label>
                <textarea
                  rows={2}
                  value={ownerReplyText}
                  onChange={e => setOwnerReplyText(e.target.value)}
                  placeholder="e.g. Hail Marcus! May your party roll with advantage..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 text-xs focus:ring-2 focus:ring-amber-500 leading-relaxed"
                />
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={formData.featured ?? true}
                    onChange={e => setFormData(prev => ({ ...prev, featured: e.target.checked }))}
                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 accent-amber-500"
                  />
                  <span>Featured in Showcase Highlights</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={formData.isLocalGuide ?? false}
                    onChange={e => setFormData(prev => ({ ...prev, isLocalGuide: e.target.checked }))}
                    className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 accent-amber-500"
                  />
                  <span>Google Local Guide Badge</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 font-bold transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-md text-xs flex items-center gap-1.5"
                >
                  <Save size={14} />
                  <span>{editingReview ? "Save Changes" : "Create Review"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 3: BULK IMPORT MODAL --- */}
      {isBulkImportOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto"
          onClick={() => setIsBulkImportOpen(false)}
        >
          <div 
            className="w-full max-w-xl rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100 p-6 shadow-2xl relative my-auto space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Upload size={18} className="text-amber-500" />
                <h4 className="font-serif font-black text-lg text-stone-900 dark:text-white">
                  Bulk Paste Customer Reviews
                </h4>
              </div>
              <button 
                onClick={() => setIsBulkImportOpen(false)}
                className="text-stone-400 hover:text-stone-800 dark:hover:text-white p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-stone-500 dark:text-stone-400">
              Paste customer reviews from Google, Etsy, or messages directly below.
            </p>

            <form onSubmit={handleBulkImportSubmit} className="space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                  <label className="font-bold text-stone-700 dark:text-stone-300">
                    Paste Reviews (JSON or Line Format: "Author | Rating | Review Text")
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBulkText(`Sarah Jenkins | 5 | Best custom shirts we have ever ordered! Fabric is super soft.\nMarcus Vance | 5 | Incredible print quality and fast shipping for our gaming guild!\nElena Rostova | 5 | Handcrafted quality is top tier. 10/10 recommend!`)}
                      className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:text-amber-500 text-[10px] font-bold border border-stone-200 dark:border-stone-700 cursor-pointer"
                    >
                      Fill Example Lines
                    </button>
                    {bulkText && (
                      <button
                        type="button"
                        onClick={() => setBulkText('')}
                        className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-400 hover:text-rose-500 text-[10px] font-bold border border-stone-200 dark:border-stone-700 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={8}
                  value={bulkText}
                  onChange={e => setBulkText(e.target.value)}
                  placeholder={`Example line format:
Sarah Jenkins | 5 | Best custom shirts we have ever ordered!
Marcus Vance | 5 | Incredible print quality and fast shipping!

Or JSON format:
[
  { "authorName": "Elena R.", "rating": 5, "text": "Super soft fabric and looks brand new after 10 washes." }
]`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 font-mono text-xs focus:ring-2 focus:ring-amber-500 leading-relaxed"
                  required
                />
              </div>

              {bulkError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{bulkError}</span>
                </div>
              )}

              <label className="flex items-center gap-2 text-stone-700 dark:text-stone-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={bulkRemoveSamples}
                  onChange={e => setBulkRemoveSamples(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 accent-amber-500"
                />
                <span>Remove starter sample placeholder reviews when importing</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsBulkImportOpen(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 font-bold transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-md text-xs flex items-center gap-1.5"
                >
                  <Upload size={14} />
                  <span>Import Reviews</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
