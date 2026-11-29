import React, { useState } from 'react';
import { 
  Image as ImageIcon, 
  Trash2, 
  Eye, 
  EyeOff, 
  Check, 
  Sparkles, 
  AlertCircle, 
  RefreshCw, 
  ShieldCheck, 
  Info,
  Layers,
  Plus
} from 'lucide-react';
import { doc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { cn } from '../lib/utils';

export interface FillerImageDefinition {
  id: string;
  url: string;
  name: string;
  location: string;
  description: string;
  defaultAltText: string;
}

export const KNOWN_SITE_FILLER_IMAGES: FillerImageDefinition[] = [
  {
    id: 'filler-gallery-1',
    url: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=800&auto=format&fit=crop",
    name: "Sorcerer's Crest Tee (Child Lifestyle Mockup)",
    location: "Artifact Gallery & Homepage Showcase",
    description: "Sample lifestyle mockup of child adventurer wearing custom tee.",
    defaultAltText: "Young adventurer smiling in sunlit forest wearing Sorcerer's Crest tee"
  },
  {
    id: 'filler-gallery-2',
    url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800&auto=format&fit=crop",
    name: "Hero-in-Training Bodysuit (Baby Lifestyle Mockup)",
    location: "Artifact Gallery & Homepage Showcase",
    description: "Sample lifestyle photo of baby adventurer in cozy heroic bodysuit.",
    defaultAltText: "Cute baby adventurer playing on soft nursery rug in Hero-in-Training Bodysuit"
  },
  {
    id: 'filler-gallery-3',
    url: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=800&auto=format&fit=crop",
    name: "Dragon's Ember Hoodie (Adult Lifestyle Mockup)",
    location: "Artifact Gallery & Homepage Showcase",
    description: "Sample lifestyle photo of adult adventurer in black heavy dragon hoodie.",
    defaultAltText: "Adult adventurer in autumnal misty outdoors wearing Dragon's Ember Hoodie"
  },
  {
    id: 'filler-gallery-4',
    url: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800&auto=format&fit=crop",
    name: "Bag of Holding Tote (Gear Showcase Mockup)",
    location: "Artifact Gallery & Homepage Showcase",
    description: "Sample lifestyle photo of canvas adventure tote bag packed with scrolls.",
    defaultAltText: "Durable canvas Bag of Holding tote bag resting on rustic wooden tavern table"
  },
  {
    id: 'filler-hero-1',
    url: "https://images.unsplash.com/photo-1609220136736-443140cffec6?q=80&w=1200&auto=format&fit=crop",
    name: "Hero Banner Lifestyle Family Mockup",
    location: "Storefront Main Hero Banner (Fallback)",
    description: "Fallback lifestyle photo displayed when catalog images are loading or absent.",
    defaultAltText: "Family of adventurers laughing together wearing custom fantasy apparel"
  }
];

interface AdminFillerMediaManagerProps {
  brandSettings: any;
  onUpdateBranding?: (updated: any) => Promise<void> | void;
  onOpenImageOptimizer?: () => void;
}

export default function AdminFillerMediaManager({
  brandSettings,
  onUpdateBranding,
  onOpenImageOptimizer
}: AdminFillerMediaManagerProps) {
  const [hideAllFiller, setHideAllFiller] = useState<boolean>(
    Boolean(brandSettings?.hideFillerImages)
  );
  const [removedUrls, setRemovedUrls] = useState<string[]>(
    brandSettings?.removedFillerUrls || []
  );
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const saveSettings = async (newHideAll: boolean, newRemovedUrls: string[]) => {
    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const updatedBrand = {
        ...(brandSettings || {}),
        hideFillerImages: newHideAll,
        removedFillerUrls: newRemovedUrls
      };

      const brandDocRef = doc(db, 'settings', 'brand');
      await setDoc(brandDocRef, { value: updatedBrand }, { merge: true });

      if (onUpdateBranding) {
        await onUpdateBranding(updatedBrand);
      }

      setSuccessMsg("Site filler media configuration saved successfully!");
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      console.error("Error saving filler image settings:", err);
      setErrorMsg("Failed to save media settings to Firestore.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleHideAll = async () => {
    const nextVal = !hideAllFiller;
    setHideAllFiller(nextVal);
    await saveSettings(nextVal, removedUrls);
  };

  const handleToggleRemoveImage = async (url: string) => {
    let nextList: string[];
    if (removedUrls.includes(url)) {
      nextList = removedUrls.filter(u => u !== url);
    } else {
      nextList = [...removedUrls, url];
    }
    setRemovedUrls(nextList);
    await saveSettings(hideAllFiller, nextList);
  };

  const handleAddCustomUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrlInput.trim()) return;
    const url = customUrlInput.trim();
    if (removedUrls.includes(url)) {
      setErrorMsg("This URL is already in the removed list.");
      return;
    }
    const nextList = [...removedUrls, url];
    setRemovedUrls(nextList);
    setCustomUrlInput('');
    await saveSettings(hideAllFiller, nextList);
  };

  const handleRestoreAll = async () => {
    if (!window.confirm("Restore all filler images across the entire site?")) return;
    setHideAllFiller(false);
    setRemovedUrls([]);
    await saveSettings(false, []);
  };

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="bg-stone-900/80 border border-stone-800 rounded-3xl p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-black uppercase tracking-wider font-mono mb-2">
              <Layers size={14} />
              <span>Site Media & Filler Management</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-stone-100 font-heading">
              Remove & Manage Site Filler Images
            </h2>
            <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-2xl">
              Easily remove or hide placeholder/mockup images from any page on the store. 
              You can turn on Clean Store Mode (strictly authentic customer submissions and synced merchandise) or remove specific images individually.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onOpenImageOptimizer && (
              <button
                type="button"
                onClick={onOpenImageOptimizer}
                className="px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles size={14} className="text-amber-400" />
                <span>Image Optimizer Studio</span>
              </button>
            )}

            <button
              onClick={handleRestoreAll}
              disabled={isSaving || (!hideAllFiller && removedUrls.length === 0)}
              className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
            >
              Restore All Defaults
            </button>
          </div>
        </div>

        {/* Feedback Messages */}
        {successMsg && (
          <div className="mt-4 p-3.5 bg-emerald-950/50 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs flex items-center gap-2">
            <Check size={15} className="shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mt-4 p-3.5 bg-rose-950/50 border border-rose-500/30 text-rose-300 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Master Switch */}
        <div className="mt-6 p-5 rounded-2xl bg-stone-950/70 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-black text-stone-100">
                Hide All Filler & Placeholder Images (Site-Wide)
              </span>
              {hideAllFiller ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30 font-mono">
                  Active (Clean Mode)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-stone-800 text-stone-400 font-mono">
                  Sample Fallbacks Enabled
                </span>
              )}
            </div>
            <p className="text-xs text-stone-400 max-w-xl">
              When toggled ON, all placeholder lifestyle mockups in the gallery and hero sections are completely removed. The site will exclusively show genuine adventurer uploads and synchronized catalog products.
            </p>
          </div>

          <button
            onClick={handleToggleHideAll}
            disabled={isSaving}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-black transition-all shadow-lg flex items-center gap-2 shrink-0 cursor-pointer",
              hideAllFiller
                ? "bg-amber-500 text-stone-950 hover:bg-amber-400"
                : "bg-stone-800 text-stone-200 hover:bg-stone-700"
            )}
          >
            {hideAllFiller ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{hideAllFiller ? "Filler Images Hidden" : "Hide All Filler Images"}</span>
          </button>
        </div>
      </div>

      {/* Granular Filler Images List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-black text-stone-200 uppercase tracking-wider font-mono flex items-center gap-2">
            <ImageIcon size={15} className="text-amber-400" />
            <span>Site Filler Images Catalog ({KNOWN_SITE_FILLER_IMAGES.length})</span>
          </h3>
          <span className="text-xs text-stone-400">
            {removedUrls.length} individually removed
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {KNOWN_SITE_FILLER_IMAGES.map((img) => {
            const isRemoved = hideAllFiller || removedUrls.includes(img.url);

            return (
              <div
                key={img.id}
                className={cn(
                  "p-4 rounded-2xl border transition-all flex gap-4 bg-stone-900/80",
                  isRemoved 
                    ? "border-rose-500/30 bg-rose-950/10 opacity-75" 
                    : "border-stone-800 hover:border-stone-700"
                )}
              >
                {/* Thumbnail */}
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-stone-950 border border-stone-800 shrink-0">
                  <img
                    src={img.url}
                    alt={img.defaultAltText}
                    className="w-full h-full object-cover"
                  />
                  {isRemoved && (
                    <div className="absolute inset-0 bg-rose-950/80 backdrop-blur-[1px] flex items-center justify-center">
                      <span className="text-[10px] font-black uppercase tracking-wider text-rose-300 px-2 py-1 rounded bg-stone-950/80 border border-rose-500/40">
                        Hidden
                      </span>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-black uppercase text-amber-400 font-mono tracking-wider">
                        {img.location}
                      </span>
                      <span className={cn(
                        "text-[9px] font-bold px-1.5 py-0.5 rounded font-mono uppercase",
                        isRemoved ? "bg-rose-950 text-rose-300 border border-rose-800" : "bg-emerald-950 text-emerald-300 border border-emerald-800"
                      )}>
                        {isRemoved ? "Removed" : "Live"}
                      </span>
                    </div>

                    <h4 className="text-xs font-black text-stone-100 mt-1 truncate">
                      {img.name}
                    </h4>
                    <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-2">
                      {img.description}
                    </p>
                    <div className="text-[10px] text-stone-500 font-mono mt-1 truncate italic">
                      Alt: "{img.defaultAltText}"
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end">
                    <button
                      onClick={() => handleToggleRemoveImage(img.url)}
                      disabled={isSaving || hideAllFiller}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40",
                        isRemoved
                          ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                          : "bg-stone-800 hover:bg-rose-950/60 hover:text-rose-300 text-stone-300 border border-stone-700"
                      )}
                      title={hideAllFiller ? "Disabled because all filler images are currently hidden by master switch" : ""}
                    >
                      {isRemoved ? (
                        <>
                          <Check size={12} />
                          <span>Restore to Site</span>
                        </>
                      ) : (
                        <>
                          <Trash2 size={12} />
                          <span>Remove from Site</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Remove Custom URL form */}
      <div className="bg-stone-900/60 border border-stone-800 rounded-3xl p-5 space-y-3">
        <h4 className="text-xs font-black text-stone-200 uppercase tracking-wider font-mono flex items-center gap-2">
          <Plus size={14} className="text-amber-400" />
          <span>Remove Any Additional Image By URL</span>
        </h4>
        <p className="text-xs text-stone-400">
          Paste any image URL from any page on the site to add it to the exclusion blacklist.
        </p>

        <form onSubmit={handleAddCustomUrl} className="flex gap-2">
          <input
            type="url"
            value={customUrlInput}
            onChange={(e) => setCustomUrlInput(e.target.value)}
            placeholder="https://images.unsplash.com/... or site photo URL"
            className="flex-1 bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={isSaving || !customUrlInput.trim()}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-colors cursor-pointer disabled:opacity-50"
          >
            Remove Image
          </button>
        </form>

        {removedUrls.length > 0 && (
          <div className="mt-3 pt-3 border-t border-stone-800 space-y-1.5">
            <span className="text-[11px] font-bold text-stone-400 uppercase font-mono">
              Custom Excluded Image URLs ({removedUrls.length}):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {removedUrls.map((u, i) => (
                <div key={i} className="flex items-center gap-1.5 bg-stone-950 border border-stone-800 px-2.5 py-1 rounded-lg text-[10px] text-stone-300 font-mono max-w-sm truncate">
                  <span className="truncate">{u}</span>
                  <button
                    onClick={() => handleToggleRemoveImage(u)}
                    className="text-stone-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
