import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { subscribeToItemVisibility } from '../lib/catalogVisibility';
import { 
  Sparkles, 
  Check, 
  Copy, 
  ExternalLink, 
  Eye, 
  Save, 
  Sliders, 
  Package, 
  Search, 
  X, 
  Flame, 
  ShieldCheck, 
  Swords, 
  Scroll, 
  Gem, 
  Hammer,
  HelpCircle,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Product, AffiliateLandingTemplate } from '../types';

export interface AffiliateLandingSettings {
  landingPageTemplate?: AffiliateLandingTemplate;
  landingHeadline?: string;
  landingBio?: string;
  landingMotto?: string;
  featuredProductIds?: (string | number)[];
}

interface AffiliateLandingCustomizerProps {
  affiliateId: string;
  affiliateCode: string;
  affiliateUserId: string;
  affiliateUserName: string;
  initialSettings: AffiliateLandingSettings;
  availableProducts: Product[];
  isAdminEditing?: boolean;
  onSaved?: (updatedSettings: AffiliateLandingSettings) => void;
  onPreview?: (code: string) => void;
}

const TEMPLATES: Array<{
  id: AffiliateLandingTemplate;
  name: string;
  subtitle: string;
  icon: any;
  color: string;
  badge: string;
  description: string;
}> = [
  {
    id: 'hero-lore',
    name: 'Hero Lore',
    subtitle: 'Epic Adventurer Chronicle',
    icon: Scroll,
    color: 'border-amber-500/50 bg-amber-950/20 text-amber-400',
    badge: 'Illuminated Scroll',
    description: 'Deep obsidian stone with glowing runic borders. Features an epic hero greeting, personal backstory oath, and the "Creator Quest Pack".'
  },
  {
    id: 'loot-showcase',
    name: 'Loot Showcase',
    subtitle: 'High-Conversion Armory Vault',
    icon: Gem,
    color: 'border-yellow-500/50 bg-yellow-950/20 text-yellow-400',
    badge: 'Vault Display',
    description: 'High-contrast armory display with molten gold accents. Highlights top-tier forged relics with prominent 1-click Add-to-Satchel buttons.'
  },
  {
    id: 'guild-recruit',
    name: 'Guild Recruit',
    subtitle: 'Call-to-Arms & Company Perks',
    icon: Swords,
    color: 'border-emerald-500/50 bg-emerald-950/20 text-emerald-400',
    badge: 'Heraldic Banner',
    description: 'Medieval guild recruitment banner with company insignia, rank progression explainer, recruit referral bonuses, and starter company loadouts.'
  },
  {
    id: 'armory-gear',
    name: 'Armory Gear',
    subtitle: 'Masterwork Blacksmith Specs',
    icon: Hammer,
    color: 'border-blue-500/50 bg-blue-950/20 text-blue-400',
    badge: 'Tactical Forge',
    description: 'Dark slate and iron forge aesthetic. Features technical armor specs, durability stats, personal field-test review notes, and loadout grid.'
  }
];

export default function AffiliateLandingCustomizer({
  affiliateId,
  affiliateCode,
  affiliateUserId,
  affiliateUserName,
  initialSettings,
  availableProducts,
  isAdminEditing = false,
  onSaved,
  onPreview
}: AffiliateLandingCustomizerProps) {
  const [template, setTemplate] = useState<AffiliateLandingTemplate>(
    initialSettings.landingPageTemplate || 'hero-lore'
  );
  const [headline, setHeadline] = useState(
    initialSettings.landingHeadline || `Welcome to ${affiliateUserName}'s Guild Armory`
  );
  const [motto, setMotto] = useState(
    initialSettings.landingMotto || 'Forged in flame, proven in legend.'
  );
  const [bio, setBio] = useState(
    initialSettings.landingBio || 'Masterwork apparel and tabletop relics handpicked for our guild company. Equip yourself with the finest gear of the realm.'
  );
  const [featuredProductIds, setFeaturedProductIds] = useState<(string | number)[]>(
    initialSettings.featuredProductIds && initialSettings.featuredProductIds.length > 0
      ? initialSettings.featuredProductIds
      : availableProducts.slice(0, 4).map(p => p.id)
  );

  const [disabledProductIds, setDisabledProductIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [copiedLinkType, setCopiedLinkType] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToItemVisibility((disabledIds) => {
      setDisabledProductIds(disabledIds || []);
    });
    return () => unsubscribe();
  }, []);

  const domain = window.location.origin;
  const directJoinUrl = `${domain}/join/${affiliateCode}`;
  const refParamUrl = `${domain}/?ref=${affiliateCode}`;

  const currentUid = auth.currentUser?.uid;
  const isAuthorized = isAdminEditing || (currentUid && currentUid === affiliateUserId);

  const handleCopy = (url: string, type: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLinkType(type);
    setTimeout(() => setCopiedLinkType(null), 2000);
  };

  const toggleProduct = (productId: string | number) => {
    setFeaturedProductIds(prev => {
      if (prev.includes(productId)) {
        return prev.filter(id => id !== productId);
      }
      if (prev.length >= 6) {
        setFeedback({
          type: 'error',
          message: 'You can feature up to 6 priority relics on your landing page.'
        });
        return prev;
      }
      return [...prev, productId];
    });
  };

  const handleSave = async () => {
    if (!isAuthorized) {
      setFeedback({
        type: 'error',
        message: 'Only the assigned affiliate or a site administrator may edit these landing page settings.'
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const updatedSettings: AffiliateLandingSettings = {
      landingPageTemplate: template,
      landingHeadline: headline.trim(),
      landingBio: bio.trim(),
      landingMotto: motto.trim(),
      featuredProductIds: featuredProductIds
    };

    try {
      await updateDoc(doc(db, 'affiliates', affiliateId), {
        landingPageTemplate: updatedSettings.landingPageTemplate,
        landingHeadline: updatedSettings.landingHeadline,
        landingBio: updatedSettings.landingBio,
        landingMotto: updatedSettings.landingMotto,
        featuredProductIds: updatedSettings.featuredProductIds
      });

      setFeedback({
        type: 'success',
        message: 'Landing page settings successfully published to your live referral link!'
      });

      if (onSaved) {
        onSaved(updatedSettings);
      }
    } catch (err: any) {
      console.error("Error updating affiliate landing page:", err);
      setFeedback({
        type: 'error',
        message: 'Failed to update landing page settings: ' + (err.message || 'Permission denied')
      });
    } finally {
      setSaving(false);
    }
  };

  const visibleAvailableProducts = availableProducts.filter(p => {
    if (isAdminEditing) return true;
    return !disabledProductIds.includes(String(p.id));
  });

  const filteredProducts = visibleAvailableProducts.filter(p => 
    p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(productSearch.toLowerCase()))
  );

  return (
    <div className="space-y-8 text-left">
      {/* Top Controls & Clean Links */}
      <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 text-stone-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-black uppercase tracking-wider">
              Affiliate Code: {affiliateCode}
            </span>
            {isAdminEditing && (
              <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[9px] font-black uppercase">
                Admin Overriding {affiliateUserName}
              </span>
            )}
          </div>
          <h3 className="text-xl font-heading font-black text-amber-100">
            Personal Landing Page Configurator
          </h3>
          <p className="text-xs text-stone-400 max-w-xl">
            Select one of 4 curated fantasy styles, edit your welcoming lore, and showcase your favorite gear. Visitors clicking your link will be directed straight to this custom page.
          </p>
        </div>

        {/* Quick Links & Live Preview button */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (onPreview) {
                onPreview(affiliateCode);
              } else {
                window.open(directJoinUrl, '_blank');
              }
            }}
            className="px-4 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 border border-stone-700 hover:border-amber-500/50"
          >
            <Eye size={14} className="text-amber-400" />
            <span>Open Live Page</span>
            <ExternalLink size={12} className="text-stone-400" />
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !isAuthorized}
            className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 rounded-xl text-xs font-black shadow-lg shadow-amber-500/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Save size={14} />
            )}
            <span>{saving ? 'Publishing...' : 'Save & Publish'}</span>
          </button>
        </div>
      </div>

      {/* Share Links Pill Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
              Direct Route Link (Recommended)
            </span>
            <span className="font-mono text-xs text-stone-300 truncate block" title={directJoinUrl}>
              {directJoinUrl}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(directJoinUrl, 'direct')}
            className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer shrink-0 flex items-center gap-1"
          >
            {copiedLinkType === 'direct' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            <span>{copiedLinkType === 'direct' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 block">
              Query Referral Link
            </span>
            <span className="font-mono text-xs text-stone-400 truncate block" title={refParamUrl}>
              {refParamUrl}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(refParamUrl, 'query')}
            className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer shrink-0 flex items-center gap-1"
          >
            {copiedLinkType === 'query' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            <span>{copiedLinkType === 'query' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div className={cn(
          "p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 animate-fadeIn",
          feedback.type === 'success' 
            ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-300" 
            : "bg-red-950/70 border-red-500/40 text-red-300"
        )}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-stone-400 hover:text-white cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* STEP 1: CHOOSE TEMPLATE */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 text-xs flex items-center justify-center font-bold">1</span>
              <span>Choose Your Landing Page Template</span>
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Select one of the 4 tailored themes designed around the Fantasy Forge blacksmith aesthetic.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TEMPLATES.map((tmpl) => {
            const Icon = tmpl.icon;
            const isSelected = template === tmpl.id;

            return (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => setTemplate(tmpl.id)}
                className={cn(
                  "relative p-5 rounded-3xl border text-left transition-all cursor-pointer flex flex-col justify-between group",
                  isSelected
                    ? "bg-stone-900 dark:bg-stone-900 border-amber-500 shadow-lg shadow-amber-500/10 ring-2 ring-amber-500/40"
                    : "bg-white dark:bg-stone-900/60 border-stone-200 dark:border-stone-800 hover:border-amber-500/40"
                )}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className={cn("w-10 h-10 rounded-2xl border flex items-center justify-center", tmpl.color)}>
                      <Icon size={20} />
                    </div>
                    {isSelected && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-stone-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-xs">
                        <Check size={11} />
                        Active
                      </span>
                    )}
                  </div>

                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-500 block">
                    {tmpl.badge}
                  </span>
                  <h5 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 mt-0.5 mb-1">
                    {tmpl.name}
                  </h5>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed mb-4">
                    {tmpl.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between text-[11px] font-bold text-stone-400">
                  <span>{tmpl.subtitle}</span>
                  <span className={cn(isSelected ? "text-amber-500" : "text-stone-500 group-hover:text-stone-300")}>
                    {isSelected ? "Selected" : "Select"} &rarr;
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 2: CUSTOMIZE HEADLINE, GREETING & MOTTO */}
      <div className="space-y-4">
        <div>
          <h4 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 text-xs flex items-center justify-center font-bold">2</span>
            <span>Personalize Greeting & Lore</span>
          </h4>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Craft a warm, legendary welcome for prospective guild recruits and shoppers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Main Headline */}
          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Welcome Headline
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={`e.g. Welcome to ${affiliateUserName}'s Guild Armory`}
              maxLength={100}
              className="w-full px-4 py-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-800 rounded-2xl text-stone-900 dark:text-stone-100 font-heading font-bold text-sm focus:outline-none focus:border-amber-500 transition-colors"
            />
            <div className="flex justify-between text-[10px] text-stone-400">
              <span>Appears prominently at the top of the landing page</span>
              <span>{headline.length}/100</span>
            </div>
          </div>

          {/* Creed / Motto */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Guild Creed / Battle Cry
            </label>
            <input
              type="text"
              value={motto}
              onChange={(e) => setMotto(e.target.value)}
              placeholder="e.g. Forged in flame, proven in legend."
              maxLength={80}
              className="w-full px-4 py-3 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-800 rounded-2xl text-stone-900 dark:text-stone-100 text-xs focus:outline-none focus:border-amber-500 transition-colors"
            />
            <div className="flex justify-between text-[10px] text-stone-400">
              <span>Sub-motto shown under your champion badge</span>
              <span>{motto.length}/80</span>
            </div>
          </div>

          {/* Bio / Welcoming Note */}
          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Personal Bio / Adventurer Note
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              placeholder="Tell your community why you wear and recommend Fantasy Forge gear..."
              maxLength={350}
              className="w-full p-4 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-800 rounded-2xl text-stone-900 dark:text-stone-100 text-xs focus:outline-none focus:border-amber-500 transition-colors resize-none leading-relaxed"
            />
            <div className="flex justify-between text-[10px] text-stone-400">
              <span>Brief message from the promoter to their audience</span>
              <span>{bio.length}/350</span>
            </div>
          </div>
        </div>
      </div>

      {/* STEP 3: PICK FEATURED FAVORITE GEAR */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 text-xs flex items-center justify-center font-bold">3</span>
              <span>Pick Featured Favorite Gear ({featuredProductIds.length}/6)</span>
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Select 3 to 6 products from the store catalog to highlight as your personal loadout recommendations.
            </p>
          </div>

          {/* Search catalog input */}
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search gear by name..."
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-500"
            />
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            {productSearch && (
              <button
                type="button"
                onClick={() => setProductSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Product selector grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-h-[420px] overflow-y-auto p-1">
          {filteredProducts.map((prod) => {
            const isFeatured = featuredProductIds.includes(prod.id);
            return (
              <div
                key={prod.id}
                onClick={() => toggleProduct(prod.id)}
                className={cn(
                  "relative p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between group select-none",
                  isFeatured
                    ? "bg-amber-50 dark:bg-amber-950/30 border-amber-500 shadow-xs ring-2 ring-amber-500/30"
                    : "bg-white dark:bg-stone-900/60 border-stone-200 dark:border-stone-800 hover:border-amber-400/50"
                )}
              >
                {/* Active check indicator */}
                <div className={cn(
                  "absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center transition-all z-10",
                  isFeatured
                    ? "bg-amber-500 text-stone-950 font-bold"
                    : "bg-stone-900/60 text-stone-400 group-hover:bg-stone-800"
                )}>
                  {isFeatured ? <Check size={14} /> : <span className="text-[10px]">+</span>}
                </div>

                <div className="aspect-square rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-800 mb-2">
                  <img
                    src={prod.thumbnail_url}
                    alt={prod.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>

                <div>
                  <h6 className="text-xs font-bold text-stone-900 dark:text-stone-100 line-clamp-1 mb-0.5">
                    {prod.name}
                  </h6>
                  <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400">
                    ${Number(prod.price || prod.retail_price || 24.99).toFixed(2)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Bottom Save Action Bar */}
      <div className="pt-6 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4">
        <div className="text-xs text-stone-500 dark:text-stone-400">
          Template: <strong className="text-amber-500 capitalize">{template}</strong> &bull; {featuredProductIds.length} featured gear selected
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !isAuthorized}
          className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-amber-500/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
        >
          {saving ? (
            <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
          ) : (
            <Save size={15} />
          )}
          <span>{saving ? 'Publishing Changes...' : 'Save & Publish Landing Page'}</span>
        </button>
      </div>
    </div>
  );
}
