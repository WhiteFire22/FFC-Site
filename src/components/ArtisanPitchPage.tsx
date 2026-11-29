import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Sparkles, 
  Palette, 
  DollarSign, 
  Send, 
  Upload, 
  CheckCircle2, 
  ShieldCheck, 
  Package, 
  ArrowRight, 
  HelpCircle, 
  Layers, 
  Coins, 
  Award,
  Loader2,
  X
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { submitDesignPitch } from '../lib/royalty';

interface ArtisanPitchPageProps {
  onNavigate: (view: string) => void;
}

export default function ArtisanPitchPage({ onNavigate }: ArtisanPitchPageProps) {
  const { user, profile } = useFirebase();

  // Form state
  const [userName, setUserName] = useState(profile?.displayName || user?.displayName || '');
  const [userEmail, setUserEmail] = useState(user?.email || '');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [title, setTitle] = useState('');
  const [targetCategory, setTargetCategory] = useState('Heavy Guild Hoodie');
  const [proposedRoyaltyRate, setProposedRoyaltyRate] = useState<number>(20);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file must be under 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setImageUrl(result);
        setImagePreview(result);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !userEmail.trim() || !title.trim() || !description.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const pitchId = await submitDesignPitch({
        userId: user?.uid || undefined,
        userName: userName.trim(),
        userEmail: userEmail.trim().toLowerCase(),
        portfolioUrl: portfolioUrl.trim() || undefined,
        socialHandle: socialHandle.trim() || undefined,
        title: title.trim(),
        targetCategory,
        proposedRoyaltyRate: Number(proposedRoyaltyRate) || 20,
        description: description.trim(),
        imageUrl: imageUrl.trim() || undefined
      });

      setSubmittedId(pitchId);
    } catch (err: any) {
      console.error('Failed to submit pitch:', err);
      setError(err?.message || 'Error submitting your pitch.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-24 pb-20 max-w-6xl mx-auto px-4">
      {/* Hero Header */}
      <div className="text-center max-w-3xl mx-auto mb-14 space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-300 text-xs font-black uppercase tracking-wider">
          <Sparkles size={14} className="text-amber-500" />
          <span>Artisan Co-Designer Program</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-heading font-black text-gray-900 dark:text-stone-100 tracking-tight leading-tight">
          Pitch Your Design to the <span className="text-amber-600 dark:text-amber-400">Fantasy Forge</span>
        </h1>
        <p className="text-gray-600 dark:text-stone-300 text-base sm:text-lg leading-relaxed">
          Bring your illustrations, heraldic sigils, and tabletop concepts to life. We handle high-end manufacturing, global fulfillment, and customer care while you earn continuous royalties on every sale.
        </p>
      </div>

      {/* Program Benefits 3-Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
        {[
          {
            icon: DollarSign,
            title: "20% - 50% Profit Share",
            desc: "Earn kickback royalties on every shirt, hoodie, and artifact purchased across our global store network."
          },
          {
            icon: Package,
            title: "Zero Inventory Hassle",
            desc: "We take care of direct artisan fabrication, heavy cotton apparel sourcing, packaging, and parcel delivery."
          },
          {
            icon: Award,
            title: "Artist Attribution",
            desc: "Your name, profile, and portfolio are proudly showcased on the live product page and shared community galleries."
          }
        ].map((feat, idx) => (
          <div key={idx} className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <feat.icon size={22} />
            </div>
            <h3 className="font-heading font-black text-gray-900 dark:text-stone-100 text-lg">{feat.title}</h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 leading-relaxed">{feat.desc}</p>
          </div>
        ))}
      </div>

      {/* Form Container */}
      <div className="bg-white dark:bg-stone-900 rounded-[36px] border border-gray-100 dark:border-stone-800 shadow-xl overflow-hidden max-w-3xl mx-auto">
        <div className="bg-slate-900 dark:bg-stone-950 text-white p-6 sm:p-8 flex items-center justify-between border-b dark:border-stone-800">
          <div>
            <h2 className="font-heading font-black text-xl sm:text-2xl flex items-center gap-2.5">
              <Palette className="text-amber-400" size={24} />
              Submit Your Artisan Pitch
            </h2>
            <p className="text-slate-400 dark:text-stone-400 text-xs mt-1">
              Fill in your concept details. Our Forge Masters review proposals weekly.
            </p>
          </div>
          {user && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 dark:bg-stone-800 text-amber-300 text-xs font-bold rounded-full">
              <ShieldCheck size={14} /> Signed In
            </span>
          )}
        </div>

        <div className="p-6 sm:p-10">
          {submittedId ? (
            <div className="py-10 text-center space-y-5">
              <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center shadow-inner">
                <CheckCircle2 size={44} className="animate-bounce" />
              </div>
              <div>
                <h3 className="font-heading font-black text-2xl text-gray-900 dark:text-stone-100">Proposal Successfully Forged!</h3>
                <p className="text-sm text-gray-500 dark:text-stone-400 max-w-md mx-auto mt-2 leading-relaxed">
                  Thank you, artisan! Your pitch has been dispatched to the Forge Masters (Reference ID: <strong className="font-mono text-gray-800 dark:text-stone-200">{submittedId.slice(0, 8)}</strong>). 
                  We will evaluate the concept and reach out to <strong className="text-gray-900 dark:text-stone-100">{userEmail}</strong>.
                </p>
              </div>

              <div className="p-5 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200/70 dark:border-amber-800/60 max-w-md mx-auto text-left text-xs text-amber-900 dark:text-amber-200 space-y-2">
                <p className="font-bold">What happens next?</p>
                <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                  When accepted, an admin assigns your concept to a store SKU with your requested <strong>{proposedRoyaltyRate}% royalty split</strong>. You can configure your payout method (PayPal, Venmo, Bank, or Embers) in your Creator Studio.
                </p>
              </div>

              <div className="pt-4 flex justify-center gap-3">
                <button
                  onClick={() => onNavigate('home')}
                  className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-750 text-gray-700 dark:text-stone-300 font-bold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Back to Home
                </button>
                <button
                  onClick={() => {
                    setSubmittedId(null);
                    setTitle('');
                    setDescription('');
                    setImageUrl('');
                    setImagePreview(null);
                  }}
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl shadow-md cursor-pointer transition-colors"
                >
                  Submit Another Pitch
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs rounded-2xl flex items-center gap-2">
                  <X size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Creator Info */}
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-stone-300">
                  1. Artisan Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
                      Full Name / Artist Moniker *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Roland Emberforge"
                      value={userName}
                      onChange={e => setUserName(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
                      Contact Email *
                    </label>
                    <input
                      type="email"
                      placeholder="artisan@guild.com"
                      value={userEmail}
                      onChange={e => setUserEmail(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
                      Portfolio / ArtStation URL (Optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://artstation.com/artist"
                      value={portfolioUrl}
                      onChange={e => setPortfolioUrl(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500 font-mono text-[11px]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
                      Discord or Instagram Handle (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="@artisan_forge"
                      value={socialHandle}
                      onChange={e => setSocialHandle(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Design Concept */}
              <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-stone-800">
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-stone-300">
                  2. Design Concept & Gear Target
                </h3>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
                    Design Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Celestial Dragon Spellcaster Heavy Hoodie"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    className="w-full px-4 py-3 text-sm bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500 font-bold"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
                      Product Type
                    </label>
                    <select
                      value={targetCategory}
                      onChange={e => setTargetCategory(e.target.value)}
                      className="w-full px-4 py-2.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500 font-bold cursor-pointer"
                    >
                      <option value="Heavy Guild Hoodie">Heavy Guild Hoodie</option>
                      <option value="Adventure T-Shirt">Adventure T-Shirt</option>
                      <option value="Bag of Holding Tote">Bag of Holding Tote</option>
                      <option value="Campfire Mug">Campfire Mug</option>
                      <option value="Ranger Cap">Ranger Cap</option>
                      <option value="Custom Relic / Artifact">Custom Relic / Artifact</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1 flex justify-between">
                      <span>Proposed Net Profit Split</span>
                      <span className="text-amber-600 dark:text-amber-400 font-black font-mono">{proposedRoyaltyRate}%</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="5"
                        max="50"
                        value={proposedRoyaltyRate}
                        onChange={e => setProposedRoyaltyRate(Number(e.target.value))}
                        className="flex-1 accent-amber-500 cursor-pointer"
                      />
                      <span className="px-2.5 py-1 bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-lg text-xs font-mono font-black">
                        {proposedRoyaltyRate}%
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 mb-1">
                    Concept Lore & Visual Description *
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Describe the typography, rune elements, color aesthetics, chest/back placement, and the backstory behind this piece..."
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500 leading-relaxed"
                    required
                  />
                </div>

                {/* Image Upload */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Artwork Concept or Mockup Preview
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="url"
                      placeholder="Paste image URL (https://...)"
                      value={imageUrl.startsWith('data:') ? '' : imageUrl}
                      onChange={e => {
                        setImageUrl(e.target.value);
                        setImagePreview(e.target.value.trim() ? e.target.value : null);
                      }}
                      className="flex-1 px-4 py-2.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 rounded-xl outline-none focus:border-amber-500 font-mono text-[11px]"
                    />
                    <label className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-750 text-gray-700 dark:text-stone-300 border border-gray-200 dark:border-stone-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0">
                      <Upload size={14} />
                      <span>Upload Concept Art</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {imagePreview && (
                    <div className="relative w-full h-44 rounded-2xl overflow-hidden bg-gray-100 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 shadow-xs mt-2">
                      <img
                        src={imagePreview}
                        alt="Pitch Preview"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => { setImageUrl(''); setImagePreview(null); }}
                        className="absolute top-2 right-2 bg-black/60 text-white p-1 rounded-full text-xs cursor-pointer hover:bg-black"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-6 border-t border-gray-100 dark:border-stone-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-xs font-bold text-gray-500 hover:text-gray-800 dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-8 py-3.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-2"
                >
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  <span>Submit Pitch to Masters</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
