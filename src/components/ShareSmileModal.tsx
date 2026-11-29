import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useFirebase } from './FirebaseProvider';
import { db, getAuthHeaders } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { X, Upload, Check, Sparkles, Smile, Image as ImageIcon, LogIn, Flame, Zap, ShieldCheck, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { Product } from '../types';
import { compressImage } from '../utils/imageCompressor';
import { scanReviewContent } from '../utils/reviewSafetyScanner';

interface ShareSmileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitSuccess: () => void;
  availableProducts?: Product[];
}

// Preset high-fidelity realistic family/kid photos to allow instant testing without local files
const PRESET_MOCK_PHOTOS = [
  {
    url: "https://images.unsplash.com/photo-1544816153-12ad5d714b48?w=800&auto=format&fit=crop",
    label: "Style & Tote"
  },
  {
    url: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=800&auto=format&fit=crop",
    label: "Outdoors Kids"
  },
  {
    url: "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=800&auto=format&fit=crop",
    label: "Family Spark"
  },
  {
    url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800&auto=format&fit=crop",
    label: "Sunny Baby"
  }
];

export default function ShareSmileModal({ isOpen, onClose, onSubmitSuccess, availableProducts }: ShareSmileModalProps) {
  const { user, profile, addCredits, signIn } = useFirebase();
  const [imageUrl, setImageUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [productName, setProductName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [successWithBonus, setSuccessWithBonus] = useState(false);
  const [wasInstantLive, setWasInstantLive] = useState(false);

  const isAdmin = user?.email?.toLowerCase() === 'sithknight2@gmail.com' || profile?.role === 'admin';
  const [instantPublish, setInstantPublish] = useState(true);
  const [isFeaturedDirect, setIsFeaturedDirect] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultProducts = [
    "Sorcerer's Crest Tee",
    "Dragon's Ember Hoodie",
    "Bag of Holding Tote",
    "Explorer's Mythic Cap",
    "Hero-in-Training Bodysuit",
    "The Forged Tavern Mug"
  ];

  // Starting price helper to load preset or fetched prices beautifully
  const getProductStartingPrice = (product: Product) => {
    if (product.variants && product.variants.length > 0) {
      const prices = product.variants.map(v => Number(v.price)).filter(p => !isNaN(p));
      if (prices.length > 0) {
        const minPrice = Math.min(...prices);
        return `$${minPrice.toFixed(2)}`;
      }
    }
    
    // Fallback static defaults based on product name if variants are still loading
    const name = product.name.toLowerCase();
    if (name.includes('hoodie') || name.includes('sweatshirt')) return '$39.99';
    if (name.includes('tote') || name.includes('bag')) return '$18.99';
    if (name.includes('cap') || name.includes('hat')) return '$15.99';
    if (name.includes('onesie') || name.includes('baby')) return '$19.99';
    if (name.includes('mug') || name.includes('cup')) return '$14.99';
    return '$24.99';
  };

  // Deduplicate products by trimmed name to ensure unique select options and eliminate React duplicate keys
  const productsInfoList = useMemo(() => {
    if (availableProducts && availableProducts.length > 0) {
      const seenNames = new Set<string>();
      const list: { id: string | number; name: string; displayText: string }[] = [];
      for (const p of availableProducts) {
        const cleanName = (p.name || '').trim();
        if (!cleanName || seenNames.has(cleanName)) continue;
        seenNames.add(cleanName);
        const price = getProductStartingPrice(p);
        list.push({
          id: p.id || cleanName,
          name: cleanName,
          displayText: `${cleanName} — ${price}`
        });
      }
      return list;
    }
    return defaultProducts.map((name, idx) => {
      const fallbackPrices = ["$24.99", "$39.99", "$18.99", "$15.99", "$19.99", "$14.99"];
      const price = fallbackPrices[idx] || "$24.99";
      return {
        id: `default_${idx}`,
        name,
        displayText: `${name} — ${price}`
      };
    });
  }, [availableProducts]);

  const productsList = useMemo(() => {
    return productsInfoList.map(p => p.name);
  }, [productsInfoList]);

  // Don't auto-tag any product by default
  // Allow user to leave untagged or choose a product if desired
  useEffect(() => {
    // Keep productName as whatever the user explicitly set (or blank for untagged)
  }, [isOpen]);

  if (!isOpen) return null;

  // Handle local file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    setUploading(true);
    try {
      const compressed = await compressImage(file, 1600, 1600, 0.9);
      let finalUrl = compressed;
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch('/api/blog/upload-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ image: compressed, fileName: file.name })
        });
        const data = await res.json();
        if (data.success && data.url) {
          finalUrl = data.url;
        }
      } catch (_) {}
      setImageUrl(finalUrl);
    } catch (err) {
      console.error("Error compressing file:", err);
    } finally {
      setUploading(false);
    }
  };

  // Drag handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl || !caption) return;

    setUploading(true);
    try {
      const earnedCredits = user ? 20 : 0;
      const isApprovedDirect = isAdmin && instantPublish;

      // Run automated text moderation scanning against prohibited terms & spam
      const scan = scanReviewContent(caption, productName, user?.displayName || '');
      const hasProhibitedOrFlagged = scan.safetyScore !== 'clean' || scan.isAutoRejected;
      
      const submissionData = {
        userId: user?.uid || 'guest',
        userDisplayName: user?.displayName || (isAdmin ? 'Guild Master' : 'Guest Smiler'),
        userPhotoURL: user?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user?.displayName || 'guest')}`,
        imageUrl,
        caption,
        productName,
        // If flagged by automated moderation, never instant publish directly
        status: (isApprovedDirect && !hasProhibitedOrFlagged) ? 'approved' : 'pending',
        featured: (isApprovedDirect && !hasProhibitedOrFlagged) ? Boolean(isFeaturedDirect) : false,
        isUserSubmission: true,
        earnedCredits,
        isFlagged: hasProhibitedOrFlagged,
        safetyScore: scan.safetyScore,
        safetyFlags: scan.safetyFlags,
        safetyDetails: scan.details,
        moderationNotes: hasProhibitedOrFlagged ? `Auto-moderation check: ${scan.details}` : '',
        createdAt: serverTimestamp()
      };

      // Add to Firestore collection
      await addDoc(collection(db, 'submissions'), submissionData);

      setWasInstantLive(isApprovedDirect && !hasProhibitedOrFlagged);

      // Award credits if signed in
      if (user) {
        await addCredits(earnedCredits);
        setSuccessWithBonus(true);
        setTimeout(() => {
          setSuccessWithBonus(false);
          setImageUrl('');
          setCaption('');
          onSubmitSuccess();
          onClose();
        }, 2800);
      } else {
        setImageUrl('');
        setCaption('');
        onSubmitSuccess();
        onClose();
      }
    } catch (error) {
      console.error("Error submitting smile photo:", error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="bg-white dark:bg-stone-900 w-full max-w-2xl rounded-[28px] sm:rounded-[40px] shadow-2xl overflow-hidden relative border border-gray-100 dark:border-stone-800 flex flex-col max-h-[92vh] text-stone-900 dark:text-stone-100"
        >
          {/* Close button */}
          <button 
            onClick={onClose}
            className="absolute top-4 sm:top-6 right-4 sm:right-6 p-2 bg-gray-50 dark:bg-stone-800 hover:bg-gray-100 dark:hover:bg-stone-700 rounded-full text-gray-400 hover:text-gray-900 dark:hover:text-stone-100 transition-colors z-10 border border-gray-150 dark:border-stone-700 cursor-pointer"
          >
            <X size={20} />
          </button>

          {successWithBonus ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-1 p-8 sm:p-12 flex flex-col items-center justify-center text-center bg-amber-500/5 space-y-6"
            >
              <div className={cn(
                "w-20 sm:w-24 h-20 sm:h-24 rounded-full flex items-center justify-center text-white shadow-xl animate-bounce",
                wasInstantLive ? "bg-amber-600" : "bg-brand-primary"
              )}>
                {wasInstantLive ? <Zap size={44} /> : <Flame size={44} />}
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-heading font-black text-gray-900 dark:text-stone-100">
                  {wasInstantLive ? "Artifact Published Live!" : "Artifact Submitted to the Guild!"}
                </h2>
                <p className="text-gray-500 dark:text-stone-400 text-sm sm:text-base max-w-md mx-auto">
                  {wasInstantLive 
                    ? "Your artifact photo is now live on the store homepage & community armory gallery without waiting for review."
                    : "Thank you for submitting your custom gear! It is now waiting in our guild moderation queue."}
                </p>
              </div>

              <motion.div 
                initial={{ scale: 0.8 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, delay: 0.3 }}
                className="bg-white dark:bg-stone-800 px-6 sm:px-8 py-4 sm:py-5 rounded-3xl border-2 border-dashed border-amber-500/30 shadow-md flex items-center gap-4 mt-4"
              >
                <div className="w-12 h-12 bg-amber-500/10 rounded-2xl flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Sparkles size={24} className="animate-spin-slow" />
                </div>
                <div className="text-left">
                  <p className="text-xs uppercase font-black text-amber-600 dark:text-amber-400 tracking-widest">Guild Adventurer Bonus</p>
                  <p className="text-base sm:text-lg font-black text-gray-900 dark:text-stone-100">+20 Forge Embers Awarded!</p>
                </div>
              </motion.div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col h-full overflow-y-auto">
              {/* Header */}
              <div className="p-5 sm:p-8 border-b border-gray-100 dark:border-stone-800 flex items-center justify-between">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className={cn(
                    "w-10 sm:w-12 h-10 sm:h-12 rounded-2xl flex items-center justify-center shrink-0",
                    isAdmin ? "bg-amber-500/10 text-amber-600 dark:text-amber-400" : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  )}>
                    {isAdmin ? <Zap size={22} /> : <Flame size={22} />}
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-heading font-black text-gray-900 dark:text-stone-100">
                      {isAdmin ? "Admin Guild Upload" : "Submit Guild Artifact"}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-500 dark:text-stone-400">
                      {isAdmin 
                        ? "Upload artifact snapshots directly to the Live Armory Gallery" 
                        : "Showcase your custom-forged gear & claim 20 Forge Embers!"}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <span className="hidden sm:inline-flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full border border-amber-200 dark:border-amber-800">
                    <ShieldCheck size={13} />
                    <span>Guild Master</span>
                  </span>
                )}
              </div>

              {/* Form Content */}
              <div className="p-5 sm:p-8 space-y-6 overflow-y-auto flex-1">
                {/* Visual Image Uploader Container */}
                <div>
                  <label className="block text-xs font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 mb-2">Artifact Photo</label>
                  
                  {imageUrl ? (
                    <div className="relative aspect-video rounded-[24px] overflow-hidden group border-2 border-brand-primary">
                      <img src={imageUrl} className="w-full h-full object-cover" alt="Uploaded preview" />
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="absolute top-4 right-4 bg-black/70 hover:bg-black/90 backdrop-blur-sm text-white p-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      >
                        Change Photo
                      </button>
                    </div>
                  ) : (
                    <div 
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={cn(
                        "border-3 sm:border-4 border-dashed rounded-[24px] sm:rounded-[32px] p-6 sm:p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center group min-h-[200px]",
                        dragActive ? "border-brand-primary bg-brand-primary/5" : "border-gray-200 dark:border-stone-700 bg-gray-50/50 dark:bg-stone-800/40 hover:bg-gray-50 dark:hover:bg-stone-800 hover:border-brand-primary/50"
                      )}
                    >
                      <input 
                        ref={fileInputRef}
                        type="file" 
                        accept=".jpeg,.jpg,.png,.webp,image/jpeg,image/png,image/webp,image/*" 
                        className="hidden" 
                        onChange={handleFileChange} 
                      />
                      <div className="w-12 sm:w-14 h-12 sm:h-14 bg-white dark:bg-stone-700 rounded-2xl shadow-sm border border-gray-150 dark:border-stone-600 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform mb-3 sm:mb-4">
                        <Upload size={22} />
                      </div>
                      <p className="font-bold text-sm sm:text-base text-gray-800 dark:text-stone-200">Drag and drop your artifact photo here</p>
                      <p className="text-xs text-gray-400 dark:text-stone-400 mt-1 font-medium">PNG, JPEG, WEBP up to 10MB</p>
                      <span className="text-brand-primary font-bold text-xs sm:text-sm underline mt-2.5">or browse from your device</span>
                    </div>
                  )}
                </div>

                {/* Tag Product and write Caption */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 mb-2">Armor / Gear Styled (Optional)</label>
                    <select
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      className="w-full p-3.5 sm:p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-bold text-sm text-gray-900 dark:text-stone-100 focus:ring-2 focus:ring-brand-primary transition-all appearance-none cursor-pointer"
                    >
                      <option value="">None (Untagged Artifact)</option>
                      {productsInfoList.map((prod) => (
                        <option key={`smile-prod-${prod.id}-${prod.name}`} value={prod.name}>{prod.displayText}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-gray-400 dark:text-stone-400 mb-2">Artifact Inscription / Caption</label>
                    <input
                      type="text"
                      required
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="e.g. Ready for the grand raid in the Sorcerer's Crest Tee!"
                      className="w-full p-3.5 sm:p-4 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-2xl font-bold text-sm text-gray-900 dark:text-stone-100 focus:ring-2 focus:ring-brand-primary transition-all"
                    />
                  </div>
                </div>

                {/* Admin Instant Live Publishing Switch */}
                {isAdmin && (
                  <div className="p-4 bg-amber-500/10 dark:bg-amber-950/30 rounded-3xl border border-amber-500/20 space-y-3">
                    <div 
                      onClick={() => setInstantPublish(!instantPublish)}
                      className="flex items-center justify-between cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-amber-600 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-sm">
                          <Zap size={20} />
                        </div>
                        <div>
                          <p className="text-xs font-black uppercase text-amber-800 dark:text-amber-300 tracking-wider">⚡ Instant Live Publish</p>
                          <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Bypass moderation queue and publish immediately to Live Armory Gallery</p>
                        </div>
                      </div>
                      <input 
                        type="checkbox"
                        checked={instantPublish}
                        onChange={() => {}}
                        className="w-5 h-5 rounded text-amber-600 focus:ring-amber-500 pointer-events-none accent-amber-600"
                      />
                    </div>

                    {instantPublish && (
                      <div 
                        onClick={() => setIsFeaturedDirect(!isFeaturedDirect)}
                        className="pt-2 border-t border-amber-500/20 flex items-center justify-between cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300">
                          <Star size={14} fill={isFeaturedDirect ? "currentColor" : "none"} className={isFeaturedDirect ? "text-amber-500" : "text-gray-400"} />
                          <span>Pin as Featured / Spotlight artifact in gallery</span>
                        </div>
                        <input 
                          type="checkbox"
                          checked={isFeaturedDirect}
                          onChange={() => {}}
                          className="w-4 h-4 rounded text-amber-500 pointer-events-none accent-amber-500"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Forge Embers callout */}
                {user ? (
                  <div className="bg-amber-500/5 dark:bg-amber-950/20 p-4 rounded-3xl border border-amber-500/15 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-amber-500/10 dark:bg-stone-800 rounded-xl flex items-center justify-center text-amber-500 shadow-sm">
                        <Flame size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest">Guild Adventurer Reward</p>
                        <p className="text-xs sm:text-sm font-bold text-gray-700 dark:text-stone-300">Receive 20 Forge Embers instantly on submission!</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="bg-amber-500 text-stone-950 text-xs px-3 py-1.5 rounded-full font-black">
                        +20 EMBERS
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-amber-50/70 dark:bg-stone-800/60 p-4 sm:p-5 rounded-3xl border border-amber-200/60 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-white dark:bg-stone-700 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-sm shrink-0 mt-0.5">
                        <LogIn size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-black uppercase text-amber-700 dark:text-amber-400 tracking-widest">Share & Claim Embers</p>
                        <p className="text-xs text-gray-600 dark:text-stone-400 mt-0.5 font-medium leading-relaxed max-w-sm">
                          You are submitting as an anonymous adventurer. Sign in to link this gear to your vault and claim **20 Forge Embers**!
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        signIn().catch(console.error);
                      }}
                      className="bg-amber-600 hover:bg-amber-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs transition-colors shrink-0 cursor-pointer"
                    >
                      Sign In Now
                    </button>
                  </div>
                )}
              </div>

              {/* CTA Footer */}
              <div className="p-4 sm:p-6 border-t border-gray-100 dark:border-stone-800 flex gap-3 sm:gap-4 bg-gray-50/50 dark:bg-stone-900/50">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3.5 sm:py-4 bg-white dark:bg-stone-800 hover:bg-gray-100 dark:hover:bg-stone-700 border border-gray-200 dark:border-stone-700 rounded-2xl font-black text-gray-600 dark:text-stone-300 text-center transition-colors cursor-pointer text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !imageUrl || !caption}
                  className={cn(
                    "flex-[2] py-3.5 sm:py-4 text-white rounded-2xl font-black text-sm sm:text-base shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-2 cursor-pointer",
                    "bg-brand-primary hover:bg-brand-primary/95 shadow-brand-primary/25"
                  )}
                >
                  {uploading 
                    ? "Submitting Artifact..." 
                    : (isAdmin && instantPublish ? "⚡ Publish Directly to Armory Gallery" : "Submit Guild Artifact")}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
