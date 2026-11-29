import React, { useState, useEffect, useMemo } from 'react';
import { 
  Key, 
  Lock, 
  Unlock, 
  Copy, 
  Check, 
  Share2, 
  QrCode, 
  Plus, 
  Trash2, 
  Edit3, 
  ExternalLink, 
  Users, 
  User, 
  Sparkles, 
  Calendar, 
  Clock, 
  Shield, 
  Gift, 
  FileText, 
  Package, 
  Percent, 
  Search, 
  Filter, 
  X, 
  Eye, 
  AlertCircle,
  Dices,
  Layers,
  Crown
} from 'lucide-react';
import QRCode from 'qrcode';
import { 
  SecretLink, 
  Product, 
  SecretLinkRecipientType, 
  SecretLinkTargetType, 
  SecretLinkBannerTheme 
} from '../types';
import { 
  subscribeSecretLinks, 
  saveSecretLink, 
  deleteSecretLink, 
  generateRandomSecretToken 
} from '../lib/secretLinks';
import { PageLayout } from '../data/defaultPages';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface AdminSecretLinksManagerProps {
  availableProducts?: Product[];
  pageLayouts?: PageLayout[];
  onNavigate?: (view: string, params?: any) => void;
  onRefreshProducts?: () => void;
}

const THEME_OPTIONS: Array<{ id: SecretLinkBannerTheme; label: string; bg: string; border: string; accent: string }> = [
  { id: 'obsidian_gold', label: 'Obsidian & Gold', bg: 'bg-stone-950', border: 'border-amber-500/40', accent: 'text-amber-400' },
  { id: 'emerald_mystic', label: 'Emerald Mystic', bg: 'bg-emerald-950', border: 'border-emerald-500/40', accent: 'text-emerald-400' },
  { id: 'ruby_ember', label: 'Ruby Ember', bg: 'bg-rose-950', border: 'border-rose-500/40', accent: 'text-rose-400' },
  { id: 'royal_amethyst', label: 'Royal Amethyst', bg: 'bg-purple-950', border: 'border-purple-500/40', accent: 'text-purple-400' },
  { id: 'parchment_scroll', label: 'Antique Parchment', bg: 'bg-amber-50 dark:bg-stone-900', border: 'border-amber-300 dark:border-stone-700', accent: 'text-amber-800 dark:text-amber-300' }
];

export default function AdminSecretLinksManager({
  availableProducts = [],
  pageLayouts = [],
  onNavigate,
  onRefreshProducts
}: AdminSecretLinksManagerProps) {
  const [links, setLinks] = useState<SecretLink[]>([]);
  const [activeTab, setActiveTab] = useState<'links' | 'vault'>('links');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRecipient, setFilterRecipient] = useState<'all' | 'person' | 'group'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'expired'>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<SecretLink | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formRecipientType, setFormRecipientType] = useState<SecretLinkRecipientType>('person');
  const [formRecipientName, setFormRecipientName] = useState('');
  const [formRecipientEmail, setFormRecipientEmail] = useState('');
  const [formToken, setFormToken] = useState('');
  const [formPasscode, setFormPasscode] = useState('');
  const [formTargetType, setFormTargetType] = useState<SecretLinkTargetType>('exclusive_item');
  const [formTargetPageId, setFormTargetPageId] = useState('');
  const [formTargetProductId, setFormTargetProductId] = useState<string>('');
  const [formUnlockedProductIds, setFormUnlockedProductIds] = useState<string[]>([]);
  const [formExclusiveNotes, setFormExclusiveNotes] = useState('');
  const [formDiscountPercent, setFormDiscountPercent] = useState<number>(15);
  const [formFreeShipping, setFormFreeShipping] = useState(true);
  const [formPriorityForging, setFormPriorityForging] = useState(true);
  const [formCustomGift, setFormCustomGift] = useState('');
  const [formWelcomeHeadline, setFormWelcomeHeadline] = useState('');
  const [formWelcomeMessage, setFormWelcomeMessage] = useState('');
  const [formBannerTheme, setFormBannerTheme] = useState<SecretLinkBannerTheme>('obsidian_gold');
  const [formExpiresAt, setFormExpiresAt] = useState('');
  const [formMaxUses, setFormMaxUses] = useState<string>('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formMarkProductsSecret, setFormMarkProductsSecret] = useState(true);

  // QR Code Modal State
  const [qrModalLink, setQrModalLink] = useState<SecretLink | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  // Copy Feedback
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Subscribe to real-time secret links
  useEffect(() => {
    const unsub = subscribeSecretLinks((updatedLinks) => {
      setLinks(updatedLinks);
    });
    return () => unsub();
  }, []);

  // Compute stats
  const stats = useMemo(() => {
    const total = links.length;
    const active = links.filter(l => l.isActive && (!l.expiresAt || new Date(l.expiresAt).getTime() > Date.now())).length;
    const individual = links.filter(l => l.recipientType === 'person').length;
    const group = links.filter(l => l.recipientType === 'group').length;
    const totalUnlocks = links.reduce((sum, l) => sum + (l.useCount || 0), 0);
    const exclusiveProductsCount = availableProducts.filter(p => p.isSecretOnly).length;
    return { total, active, individual, group, totalUnlocks, exclusiveProductsCount };
  }, [links, availableProducts]);

  // Filtered links
  const filteredLinks = useMemo(() => {
    return links.filter(link => {
      if (filterRecipient !== 'all' && link.recipientType !== filterRecipient) return false;
      const isExpired = link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now();
      if (filterStatus === 'active' && (!link.isActive || isExpired)) return false;
      if (filterStatus === 'expired' && (!isExpired && link.isActive)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = link.title.toLowerCase().includes(q);
        const matchesRecipient = link.recipientName.toLowerCase().includes(q);
        const matchesToken = link.token.toLowerCase().includes(q);
        const matchesNotes = (link.exclusiveOptionsNotes || '').toLowerCase().includes(q);
        return matchesTitle || matchesRecipient || matchesToken || matchesNotes;
      }
      return true;
    });
  }, [links, filterRecipient, filterStatus, searchQuery]);

  // Build full URL for a secret link
  const getFullSecretUrl = (token: string, targetType?: string, targetPageId?: string, targetProductId?: string | number) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fantasyforge.realm';
    let url = `${origin}/?secret=${encodeURIComponent(token)}`;
    if (targetType === 'special_page' && targetPageId) {
      url += `&view=${encodeURIComponent(targetPageId)}`;
    } else {
      url += `&view=secret_link`;
    }
    return url;
  };

  const handleCopyLink = async (link: SecretLink) => {
    const fullUrl = getFullSecretUrl(link.token, link.targetType, link.targetPageId, link.targetProductId);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLinkId(link.id);
      setTimeout(() => setCopiedLinkId(null), 2500);
    } catch (_) {
      // Fallback
      setCopiedLinkId(link.id);
      setTimeout(() => setCopiedLinkId(null), 2500);
    }
  };

  const handleOpenQrModal = async (link: SecretLink) => {
    const fullUrl = getFullSecretUrl(link.token, link.targetType, link.targetPageId, link.targetProductId);
    setQrModalLink(link);
    try {
      const dataUrl = await QRCode.toDataURL(fullUrl, {
        width: 340,
        margin: 2,
        color: {
          dark: '#1c1917',
          light: '#fafaf9'
        }
      });
      setQrCodeDataUrl(dataUrl);
    } catch (e) {
      console.error("QR Code generation error:", e);
    }
  };

  const handlePreviewLink = (link: SecretLink) => {
    if (onNavigate) {
      onNavigate('secret_link', { secretLink: link, token: link.token });
    } else {
      const fullUrl = getFullSecretUrl(link.token, link.targetType, link.targetPageId, link.targetProductId);
      window.location.href = fullUrl;
    }
  };

  // Open creation modal
  const handleOpenCreateModal = (presetProduct?: Product) => {
    setEditingLink(null);
    setFormTitle(presetProduct ? `Exclusive Commission: ${presetProduct.name}` : '');
    setFormDescription(presetProduct ? `Bespoke options and secret listing for ${presetProduct.name}` : '');
    setFormRecipientType('person');
    setFormRecipientName('');
    setFormRecipientEmail('');
    setFormToken(generateRandomSecretToken());
    setFormPasscode('');
    setFormTargetType(presetProduct ? 'exclusive_item' : 'exclusive_collection');
    setFormTargetPageId('');
    setFormTargetProductId(presetProduct ? String(presetProduct.id) : '');
    setFormUnlockedProductIds(presetProduct ? [String(presetProduct.id)] : []);
    setFormExclusiveNotes(presetProduct?.exclusiveOptionIdeas?.join('\n') || 'Includes custom fabric finishes, bespoke embroidery, and VIP priority crafting.');
    setFormDiscountPercent(15);
    setFormFreeShipping(true);
    setFormPriorityForging(true);
    setFormCustomGift('');
    setFormWelcomeHeadline('Welcome to Your Exclusive Options');
    setFormWelcomeMessage('These bespoke items and custom variants were forged specifically for you.');
    setFormBannerTheme('obsidian_gold');
    setFormExpiresAt('');
    setFormMaxUses('');
    setFormIsActive(true);
    setFormMarkProductsSecret(true);
    setIsModalOpen(true);
  };

  // Open edit modal
  const handleOpenEditModal = (link: SecretLink) => {
    setEditingLink(link);
    setFormTitle(link.title);
    setFormDescription(link.description || '');
    setFormRecipientType(link.recipientType);
    setFormRecipientName(link.recipientName);
    setFormRecipientEmail(link.recipientEmail || '');
    setFormToken(link.token);
    setFormPasscode(link.passcode || '');
    setFormTargetType(link.targetType);
    setFormTargetPageId(link.targetPageId || '');
    setFormTargetProductId(link.targetProductId ? String(link.targetProductId) : '');
    setFormUnlockedProductIds((link.unlockedProductIds || []).map(String));
    setFormExclusiveNotes(link.exclusiveOptionsNotes || '');
    setFormDiscountPercent(link.exclusivePerks?.discountPercent || 0);
    setFormFreeShipping(Boolean(link.exclusivePerks?.freeShipping));
    setFormPriorityForging(Boolean(link.exclusivePerks?.priorityForging));
    setFormCustomGift(link.exclusivePerks?.customGift || '');
    setFormWelcomeHeadline(link.welcomeHeadline || '');
    setFormWelcomeMessage(link.welcomeMessage || '');
    setFormBannerTheme(link.bannerTheme || 'obsidian_gold');
    setFormExpiresAt(link.expiresAt || '');
    setFormMaxUses(link.maxUses ? String(link.maxUses) : '');
    setFormIsActive(link.isActive);
    setFormMarkProductsSecret(false);
    setIsModalOpen(true);
  };

  // Handle Save Link
  const handleSubmitLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formRecipientName.trim() || !formToken.trim()) {
      alert("Please enter a Title, Recipient Name, and Secret Token.");
      return;
    }

    setIsSubmitting(true);
    try {
      const linkPayload: SecretLink = {
        id: editingLink ? editingLink.id : `link-${Date.now()}`,
        token: formToken.trim().toLowerCase(),
        title: formTitle.trim(),
        description: formDescription.trim(),
        recipientType: formRecipientType,
        recipientName: formRecipientName.trim(),
        recipientEmail: formRecipientEmail.trim() || null,
        targetType: formTargetType,
        targetPageId: formTargetType === 'special_page' && formTargetPageId ? formTargetPageId : null,
        targetProductId: formTargetType === 'exclusive_item' && formTargetProductId ? formTargetProductId : null,
        unlockedProductIds: Array.from(new Set([
          ...formUnlockedProductIds,
          ...(formTargetType === 'exclusive_item' && formTargetProductId ? [formTargetProductId] : [])
        ])).map(id => isNaN(Number(id)) ? id : Number(id)),
        exclusiveOptionsNotes: formExclusiveNotes.trim() || null,
        exclusivePerks: {
          discountPercent: formDiscountPercent > 0 ? formDiscountPercent : null,
          freeShipping: Boolean(formFreeShipping),
          priorityForging: Boolean(formPriorityForging),
          customGift: formCustomGift.trim() || null
        },
        welcomeHeadline: formWelcomeHeadline.trim() || `Welcome, ${formRecipientName}`,
        welcomeMessage: formWelcomeMessage.trim() || 'You have unlocked exclusive secret listings and tailored options.',
        bannerTheme: formBannerTheme,
        passcode: formPasscode.trim() || null,
        isActive: formIsActive,
        expiresAt: formExpiresAt || null,
        maxUses: formMaxUses ? parseInt(formMaxUses, 10) : null,
        useCount: editingLink ? editingLink.useCount : 0,
        createdAt: editingLink ? editingLink.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await saveSecretLink(linkPayload);

      // If user toggled "Hide selected items from main store catalog", update products
      const productsToMark = Array.from(new Set([
        ...formUnlockedProductIds,
        ...(formTargetType === 'exclusive_item' && formTargetProductId ? [formTargetProductId] : [])
      ]));

      if (formMarkProductsSecret && productsToMark.length > 0) {
        for (const pid of productsToMark) {
          const match = availableProducts.find(p => String(p.id) === String(pid));
          if (match) match.isSecretOnly = true;
          try {
            await updateDoc(doc(db, 'products', String(pid)), {
              isSecretOnly: true,
              secretRecipientNotes: formRecipientName
            });
          } catch (_) {}
        }
        if (onRefreshProducts) onRefreshProducts();
      }

      setIsModalOpen(false);
    } catch (err) {
      console.error("Error saving secret link:", err);
      alert("Failed to save secret link. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (link: SecretLink) => {
    if (!confirm(`Are you sure you want to delete secret link "${link.title}"?`)) return;
    await deleteSecretLink(link.id);
  };

  const handleToggleProductSecret = async (product: Product) => {
    const newVal = !product.isSecretOnly;
    try {
      await updateDoc(doc(db, 'products', String(product.id)), {
        isSecretOnly: newVal
      });
      if (onRefreshProducts) onRefreshProducts();
    } catch (err) {
      console.error("Error updating product secret status:", err);
      // Local fallback in state
      product.isSecretOnly = newVal;
    }
  };

  const toggleUnlockedProductId = (idStr: string) => {
    if (formUnlockedProductIds.includes(idStr)) {
      setFormUnlockedProductIds(formUnlockedProductIds.filter(id => id !== idStr));
    } else {
      setFormUnlockedProductIds([...formUnlockedProductIds, idStr]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-850 to-amber-950 p-6 rounded-3xl text-white shadow-lg border border-amber-500/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0 shadow-inner">
              <Key size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Exclusive Distribution
                </span>
                <span className="text-xs text-stone-400">Vault & Private URLs</span>
              </div>
              <h2 className="text-2xl font-black font-heading tracking-tight mt-1">
                Secret Links & Exclusive Options
              </h2>
              <p className="text-stone-300 text-xs max-w-2xl mt-1">
                Share private VIP links to special pages, bespoke custom ideas, and secret item listings with specific individuals or groups. Access persists across their entire visit.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleOpenCreateModal()}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Plus size={18} />
              <span>Forge Secret Link</span>
            </button>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 pt-6 border-t border-white/10">
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Active Links</div>
            <div className="text-2xl font-black text-amber-400 mt-0.5">{stats.active} <span className="text-xs text-stone-400 font-normal">/ {stats.total}</span></div>
          </div>
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Individuals</div>
            <div className="text-2xl font-black text-blue-400 mt-0.5">{stats.individual}</div>
          </div>
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Groups</div>
            <div className="text-2xl font-black text-purple-400 mt-0.5">{stats.group}</div>
          </div>
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Secret Products</div>
            <div className="text-2xl font-black text-emerald-400 mt-0.5">{stats.exclusiveProductsCount}</div>
          </div>
          <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
            <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Total Unlocks</div>
            <div className="text-2xl font-black text-amber-300 mt-0.5">{stats.totalUnlocks}</div>
          </div>
        </div>
      </div>

      {/* Sub-navigation & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Tab switch */}
        <div className="flex bg-stone-100 dark:bg-stone-900 p-1.5 rounded-2xl border border-stone-200 dark:border-stone-800">
          <button
            onClick={() => setActiveTab('links')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'links'
                ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <Key size={14} className="text-amber-500" />
            <span>Secret Links Directory ({links.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('vault')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'vault'
                ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <Shield size={14} className="text-emerald-500" />
            <span>Vault Items ({availableProducts.filter(p => p.isSecretOnly).length})</span>
          </button>
        </div>

        {/* Search & Filter */}
        {activeTab === 'links' && (
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search links, recipients, keys..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 w-48 sm:w-64"
              />
            </div>

            <select
              value={filterRecipient}
              onChange={(e) => setFilterRecipient(e.target.value as any)}
              className="py-2 px-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-700 dark:text-stone-300 font-bold focus:outline-none"
            >
              <option value="all">All Recipients</option>
              <option value="person">Specific Person</option>
              <option value="group">Specific Group</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="py-2 px-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-700 dark:text-stone-300 font-bold focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="expired">Expired / Inactive</option>
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: SECRET LINKS DIRECTORY */}
      {activeTab === 'links' && (
        <div className="space-y-4">
          {filteredLinks.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-stone-900 rounded-3xl border border-dashed border-stone-300 dark:border-stone-800 space-y-4">
              <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                <Key size={32} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">No Secret Links Found</h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto mt-1">
                  {searchQuery ? "No secret links matched your query." : "You haven't forged any secret links yet. Create one to share private item listings, exclusive option ideas, or special pages."}
                </p>
              </div>
              <button
                onClick={() => handleOpenCreateModal()}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs cursor-pointer shadow-sm"
              >
                Forge Your First Secret Link
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLinks.map((link) => {
                const isExpired = link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now();
                const isMaxUsed = Boolean(link.maxUses && link.useCount >= link.maxUses);
                const isLive = link.isActive && !isExpired && !isMaxUsed;
                const fullUrl = getFullSecretUrl(link.token, link.targetType, link.targetPageId, link.targetProductId);

                return (
                  <div
                    key={link.id}
                    className={`p-5 rounded-3xl border transition-all duration-200 bg-white dark:bg-stone-900 shadow-sm hover:shadow-md flex flex-col justify-between ${
                      isLive 
                        ? 'border-stone-200 dark:border-stone-800 hover:border-amber-500/50' 
                        : 'border-red-200/80 dark:border-red-950/80 opacity-80'
                    }`}
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className={`p-2 rounded-xl flex items-center justify-center text-xs font-black ${
                            link.recipientType === 'person'
                              ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                              : 'bg-purple-500/10 text-purple-500 border border-purple-500/20'
                          }`}>
                            {link.recipientType === 'person' ? <User size={15} /> : <Users size={15} />}
                          </span>
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-wider text-stone-400">
                              {link.recipientType === 'person' ? 'Person' : 'Group'}: {link.recipientName}
                            </span>
                            <h4 className="text-base font-black font-heading text-stone-900 dark:text-stone-100 line-clamp-1">
                              {link.title}
                            </h4>
                          </div>
                        </div>

                        {/* Status Pill */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isLive ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active
                            </span>
                          ) : isExpired ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/20">
                              Expired
                            </span>
                          ) : isMaxUsed ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-500 border border-amber-500/20">
                              Max Uses
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-stone-500/10 text-stone-500">
                              Paused
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Description / Notes */}
                      {link.description && (
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-2 line-clamp-2">
                          {link.description}
                        </p>
                      )}

                      {/* Destination & Unlocked Scope */}
                      <div className="mt-3.5 pt-3.5 border-t border-stone-100 dark:border-stone-800 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-400 font-medium">Destination:</span>
                          <span className="font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1">
                            {link.targetType === 'special_page' && <FileText size={12} className="text-amber-500" />}
                            {link.targetType === 'exclusive_item' && <Package size={12} className="text-amber-500" />}
                            {link.targetType === 'exclusive_collection' && <Layers size={12} className="text-amber-500" />}
                            {link.targetType === 'special_page' ? `Page: ${link.targetPageId || 'Custom'}` : 
                             link.targetType === 'exclusive_item' ? `Single Item #${link.targetProductId}` : 
                             'Curated Vault Collection'}
                          </span>
                        </div>

                        {/* Unlocked Items Pills */}
                        {link.unlockedProductIds && link.unlockedProductIds.length > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-stone-400 font-medium">Unlocked Items:</span>
                            <div className="flex items-center gap-1 flex-wrap justify-end">
                              <span className="px-2 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg font-bold text-[11px]">
                                {link.unlockedProductIds.length} item{link.unlockedProductIds.length > 1 ? 's' : ''} unlocked across store
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Perks */}
                        {link.exclusivePerks?.discountPercent ? (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-stone-400 font-medium">VIP Perk:</span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-lg text-[11px] border border-emerald-500/20">
                              {link.exclusivePerks.discountPercent}% VIP Discount
                              {link.exclusivePerks.freeShipping ? ' + Free Shipping' : ''}
                            </span>
                          </div>
                        ) : null}

                        {/* Token Box */}
                        <div className="bg-stone-50 dark:bg-stone-850 p-2.5 rounded-xl border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 mt-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Key size={13} className="text-amber-500 shrink-0" />
                            <code className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 truncate">
                              ?secret={link.token}
                            </code>
                          </div>
                          <span className="text-[10px] text-stone-400 shrink-0 font-medium">
                            {link.useCount} use{link.useCount !== 1 ? 's' : ''} {link.maxUses ? `/ ${link.maxUses}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(link)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            copiedLinkId === link.id
                              ? 'bg-emerald-500 text-white shadow-sm'
                              : 'bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300'
                          }`}
                          title="Copy Full Shareable URL"
                        >
                          {copiedLinkId === link.id ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copiedLinkId === link.id ? 'Copied URL!' : 'Copy Link'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenQrModal(link)}
                          className="p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 cursor-pointer"
                          title="View Shareable QR Code"
                        >
                          <QrCode size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handlePreviewLink(link)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-black transition-all cursor-pointer"
                          title="Open Secret Page in Store"
                        >
                          <Eye size={13} />
                          <span>View Page</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(link)}
                          className="p-1.5 rounded-xl text-stone-500 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                          title="Edit Secret Link"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(link)}
                          className="p-1.5 rounded-xl text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title="Delete Secret Link"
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
      )}

      {/* TAB 2: VAULT EXCLUSIVE ITEMS MANAGER */}
      {activeTab === 'vault' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-stone-900 p-5 rounded-3xl border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-black font-heading text-stone-900 dark:text-stone-100">
                Exclusive Armory Vault Listings
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Toggle products as &quot;Secret Only&quot; to hide them from the public catalog. They will only be visible to customers who visit with a Secret Link!
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-stone-500">
                {availableProducts.filter(p => p.isSecretOnly).length} items currently locked in vault
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {availableProducts.map((prod) => {
              const isSecret = Boolean(prod.isSecretOnly);
              return (
                <div
                  key={prod.id}
                  className={`p-4 rounded-2xl border transition-all bg-white dark:bg-stone-900 flex items-center justify-between gap-3 ${
                    isSecret 
                      ? 'border-amber-500/50 bg-amber-500/5 dark:bg-amber-950/10 shadow-sm' 
                      : 'border-stone-200 dark:border-stone-800 opacity-90'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={prod.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=200'}
                      alt={prod.name}
                      className="w-14 h-14 rounded-xl object-cover border border-stone-200 dark:border-stone-800 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                          {prod.name}
                        </h4>
                      </div>
                      <div className="text-[11px] text-stone-500 font-medium">
                        ${prod.price || '29.99'}
                      </div>
                      {isSecret ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md mt-1">
                          <Lock size={10} /> Secret Vault Only
                        </span>
                      ) : (
                        <span className="text-[10px] text-stone-400 mt-1 block">
                          Public in Catalog
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleProductSecret(prod)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                        isSecret
                          ? 'bg-amber-500 hover:bg-amber-600 text-stone-950 font-black'
                          : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {isSecret ? 'Make Public' : 'Make Secret'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenCreateModal(prod)}
                      className="px-3 py-1 rounded-lg text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      + Forge Link
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* FORGE / EDIT SECRET LINK MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200 dark:border-stone-800 p-6 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
                  <Key size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-black font-heading text-stone-900 dark:text-stone-100">
                    {editingLink ? 'Edit Secret Link & Exclusive Options' : 'Forge New Secret Link'}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Configure personalized access, exclusive options ideas, and unlocked listings
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitLink} className="space-y-6">
              {/* STEP 1: Recipient & Identity */}
              <div className="space-y-4">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <User size={13} />
                  <span>1. Recipient & Audience</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Recipient Type *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormRecipientType('person')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          formRecipientType === 'person'
                            ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500 font-black'
                            : 'bg-stone-50 dark:bg-stone-850 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-800'
                        }`}
                      >
                        <User size={14} /> Specific Person
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormRecipientType('group')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          formRecipientType === 'group'
                            ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500 font-black'
                            : 'bg-stone-50 dark:bg-stone-850 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-800'
                        }`}
                      >
                        <Users size={14} /> Specific Group
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Recipient / Group Name *
                    </label>
                    <input
                      type="text"
                      placeholder={formRecipientType === 'person' ? 'e.g. Lord Branden Vance' : 'e.g. Emerald Dragon Officers'}
                      value={formRecipientName}
                      onChange={(e) => setFormRecipientName(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Internal Title / Label *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Private Dragon Armory Preview"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Recipient Email (Optional)
                    </label>
                    <input
                      type="email"
                      placeholder="e.g. branden@vance.com"
                      value={formRecipientEmail}
                      onChange={(e) => setFormRecipientEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                {/* Secret Token & Passcode */}
                <div className="bg-amber-500/5 border border-amber-500/20 p-4 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-amber-900 dark:text-amber-300">
                      Secret URL Token / Slug *
                    </label>
                    <button
                      type="button"
                      onClick={() => setFormToken(generateRandomSecretToken())}
                      className="flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      <Dices size={12} /> Randomize Rune Key
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-stone-400 shrink-0">?secret=</span>
                    <input
                      type="text"
                      placeholder="my-secret-vault-code"
                      value={formToken}
                      onChange={(e) => setFormToken(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-stone-900 border border-amber-500/30 rounded-xl text-xs font-mono font-bold text-amber-600 dark:text-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* STEP 2: Destination & Scope ("not just on one page") */}
              <div className="space-y-4 pt-4 border-t border-stone-200 dark:border-stone-800">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Layers size={13} />
                  <span>2. Target Destination & Scope</span>
                </h4>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Primary Destination When Link is Opened
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormTargetType('exclusive_item')}
                      className={`p-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex flex-col items-center gap-1 text-center ${
                        formTargetType === 'exclusive_item'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500 font-black'
                          : 'bg-stone-50 dark:bg-stone-850 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      <Package size={16} />
                      <span>Specific Item Listing</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormTargetType('special_page')}
                      className={`p-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex flex-col items-center gap-1 text-center ${
                        formTargetType === 'special_page'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500 font-black'
                          : 'bg-stone-50 dark:bg-stone-850 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      <FileText size={16} />
                      <span>Special Secret Page</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormTargetType('exclusive_collection')}
                      className={`p-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex flex-col items-center gap-1 text-center ${
                        formTargetType === 'exclusive_collection'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500 font-black'
                          : 'bg-stone-50 dark:bg-stone-850 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      <Crown size={16} />
                      <span>Curated VIP Collection</span>
                    </button>
                  </div>
                </div>

                {/* Conditional Destination Selectors */}
                {formTargetType === 'exclusive_item' && (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Choose Specific Product Listing
                    </label>
                    <select
                      value={formTargetProductId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormTargetProductId(val);
                        if (val && !formUnlockedProductIds.includes(val)) {
                          setFormUnlockedProductIds([...formUnlockedProductIds, val]);
                        }
                      }}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100"
                    >
                      <option value="">-- Select Product --</option>
                      {availableProducts.map(p => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name} (${p.price || '29.99'}) {p.isSecretOnly ? '🔒 [Secret Vault]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {formTargetType === 'special_page' && (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Choose Secret Page
                    </label>
                    <select
                      value={formTargetPageId}
                      onChange={(e) => setFormTargetPageId(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100"
                    >
                      <option value="">-- Select Page --</option>
                      {pageLayouts.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.id}) {p.isSecret ? '🔒 [Secret Page]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Choose Items to Show on this Secret Link Page (Hidden from main store) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                      Choose Items for this Secret Link Page ({formUnlockedProductIds.length} Selected)
                    </label>
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                      Shows on this Secret Page • Hidden from main store
                    </span>
                  </div>

                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mb-2">
                    Similar to the Seasonal page: check the items you want to display on this secret link page. These products will be secluded from the public main catalog.
                  </p>

                  <div className="max-h-52 overflow-y-auto bg-stone-50 dark:bg-stone-850 p-2 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-1.5">
                    {availableProducts.map(p => {
                      const idStr = String(p.id);
                      const isChecked = formUnlockedProductIds.includes(idStr);
                      return (
                        <label
                          key={p.id}
                          className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-amber-500/15 border border-amber-500/40 font-bold'
                              : 'hover:bg-stone-100 dark:hover:bg-stone-800 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleUnlockedProductId(idStr)}
                              className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                            />
                            <img
                              src={p.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=100'}
                              alt={p.name}
                              className="w-7 h-7 rounded-lg object-cover"
                            />
                            <span className="truncate text-stone-800 dark:text-stone-200">
                              {p.name}
                            </span>
                          </div>
                          <span className="text-[11px] text-stone-400 font-mono shrink-0">
                            ${p.price || '29.99'}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <label className="flex items-center gap-2 mt-2.5 text-xs text-stone-700 dark:text-stone-300 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formMarkProductsSecret}
                      onChange={(e) => setFormMarkProductsSecret(e.target.checked)}
                      className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-amber-800 dark:text-amber-300 font-bold">Hide selected items from main store catalog (visible only via this Secret Link)</span>
                  </label>
                </div>

                {/* Exclusive Option Ideas & Notes */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Exclusive Option Ideas &amp; Bespoke Specifications
                  </label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Option 1: Hand-tooled leather trim with brass rivets. Option 2: Heavy 450gsm flame-spun fleece with custom embroidered guild crest."
                    value={formExclusiveNotes}
                    onChange={(e) => setFormExclusiveNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* STEP 3: Perks & Presentation */}
              <div className="space-y-4 pt-4 border-t border-stone-200 dark:border-stone-800">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Gift size={13} />
                  <span>3. VIP Perks &amp; Heraldic Theme</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      VIP Discount %
                    </label>
                    <div className="relative">
                      <Percent size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={formDiscountPercent}
                        onChange={(e) => setFormDiscountPercent(parseInt(e.target.value, 10) || 0)}
                        className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formFreeShipping}
                        onChange={(e) => setFormFreeShipping(e.target.checked)}
                        className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span>Free Shipping</span>
                    </label>
                  </div>

                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formPriorityForging}
                        onChange={(e) => setFormPriorityForging(e.target.checked)}
                        className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span>Priority Forging</span>
                    </label>
                  </div>
                </div>

                {/* Banner Theme Selection */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Welcome Banner Heraldry &amp; Theme
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {THEME_OPTIONS.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setFormBannerTheme(theme.id)}
                        className={`p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex flex-col items-center gap-1 ${
                          formBannerTheme === theme.id
                            ? 'ring-2 ring-amber-500 border-amber-500 font-black'
                            : 'border-stone-200 dark:border-stone-800'
                        } ${theme.bg} ${theme.accent}`}
                      >
                        <Sparkles size={14} />
                        <span className="text-[10px] text-center leading-tight">{theme.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Welcome Headline
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Welcome to the Inner Sanctum"
                      value={formWelcomeHeadline}
                      onChange={(e) => setFormWelcomeHeadline(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Welcome Message
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Your bespoke ceremonial equipment is ready for review."
                      value={formWelcomeMessage}
                      onChange={(e) => setFormWelcomeMessage(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              </div>

              {/* STEP 4: Expiration & Controls */}
              <div className="space-y-4 pt-4 border-t border-stone-200 dark:border-stone-800">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Clock size={13} />
                  <span>4. Expiration &amp; Limits</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Expiration Date (Optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={formExpiresAt ? formExpiresAt.slice(0, 16) : ''}
                      onChange={(e) => setFormExpiresAt(e.target.value ? new Date(e.target.value).toISOString() : '')}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-medium text-stone-900 dark:text-stone-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Max Uses (Leave empty for unlimited)
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Unlimited"
                      value={formMaxUses}
                      onChange={(e) => setFormMaxUses(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100"
                    />
                  </div>

                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formIsActive}
                        onChange={(e) => setFormIsActive(e.target.checked)}
                        className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span>Active &amp; Unlockable</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingLink ? 'Update Secret Link' : 'Forge Secret Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR CODE DISPLAY MODAL */}
      {qrModalLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl border border-stone-200 dark:border-stone-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-600">
                Scan to Unlock
              </span>
              <button
                onClick={() => setQrModalLink(null)}
                className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <h3 className="text-base font-black font-heading text-stone-900 dark:text-stone-100">
              {qrModalLink.title}
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Shared with {qrModalLink.recipientType === 'person' ? '👤 ' : '👥 '}
              <span className="font-bold text-stone-800 dark:text-stone-200">{qrModalLink.recipientName}</span>
            </p>

            {qrCodeDataUrl ? (
              <div className="p-4 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-800 inline-block shadow-inner">
                <img
                  src={qrCodeDataUrl}
                  alt="QR Code"
                  className="w-56 h-56 mx-auto rounded-lg"
                />
              </div>
            ) : (
              <div className="w-56 h-56 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto">
                <Clock className="animate-spin text-stone-400" />
              </div>
            )}

            <div className="space-y-2">
              <button
                onClick={() => handleCopyLink(qrModalLink)}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
              >
                {copiedLinkId === qrModalLink.id ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLinkId === qrModalLink.id ? 'Copied Full URL!' : 'Copy Secret URL'}</span>
              </button>

              <button
                onClick={() => setQrModalLink(null)}
                className="w-full py-2 rounded-xl text-xs font-bold text-stone-500 hover:text-stone-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
