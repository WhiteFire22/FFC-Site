import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Send, 
  Upload, 
  Image as ImageIcon, 
  CheckCircle2, 
  Loader2, 
  X, 
  Palette, 
  DollarSign, 
  HelpCircle, 
  ExternalLink,
  Shield,
  Layers,
  FileText
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { submitDesignPitch } from '../lib/royalty';

interface ArtisanPitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategory?: string;
}

export default function ArtisanPitchModal({ isOpen, onClose, initialCategory }: ArtisanPitchModalProps) {
  const { user, profile } = useFirebase();

  // Form State
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [title, setTitle] = useState('');
  const [targetCategory, setTargetCategory] = useState(initialCategory || 'Heavy Hoodie');
  const [proposedRoyaltyRate, setProposedRoyaltyRate] = useState<number>(20);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Status State
  const [submitting, setSubmitting] = useState(false);
  const [submittedPitchId, setSubmittedPitchId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync user info when open or user changes
  useEffect(() => {
    if (isOpen) {
      if (user) {
        setUserName(profile?.displayName || user.displayName || user.email?.split('@')[0] || '');
        setUserEmail(user.email || '');
      }
      setTargetCategory(initialCategory || 'Heavy Hoodie');
      setError(null);
      setSubmittedPitchId(null);
    }
  }, [isOpen, user, profile, initialCategory]);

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

  const handleImageUrlChange = (url: string) => {
    setImageUrl(url);
    setImagePreview(url.trim() ? url : null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !userEmail.trim() || !title.trim() || !description.trim()) {
      setError('Please fill in all required fields (Name, Email, Title, and Description).');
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

      setSubmittedPitchId(pitchId);
    } catch (err: any) {
      console.error('Failed to submit artisan pitch:', err);
      setError(err?.message || 'Failed to submit proposal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setTitle('');
    setDescription('');
    setImageUrl('');
    setImagePreview(null);
    setPortfolioUrl('');
    setSocialHandle('');
    setSubmittedPitchId(null);
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-2xl bg-white rounded-[32px] p-6 sm:p-8 shadow-2xl border border-gray-100 relative my-8 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-start justify-between mb-6 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 shrink-0">
                <Sparkles size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-heading font-black text-xl text-gray-900">
                    Artisan Co-Design Pitch
                  </h3>
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-black uppercase rounded-full tracking-wider">
                    Profit-Share
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Submit original artwork concepts or apparel themes to forge into official store merch.
                </p>
              </div>
            </div>
            <button
              onClick={handleResetAndClose}
              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Success State */}
          {submittedPitchId ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-inner">
                <CheckCircle2 size={36} className="animate-bounce" />
              </div>
              <div>
                <h4 className="font-heading font-black text-2xl text-gray-900">Pitch Submitted to the Guild!</h4>
                <p className="text-xs text-gray-500 max-w-md mx-auto mt-1 leading-relaxed">
                  The Forge Masters have received your concept proposal (ID: <span className="font-mono font-bold text-gray-700">{submittedPitchId.slice(0, 8)}</span>). 
                  We will review your submission and contact you at <strong className="text-gray-900">{userEmail}</strong> once reviewed.
                </p>
              </div>

              <div className="p-4 bg-amber-50/70 border border-amber-200/60 rounded-2xl max-w-md mx-auto text-left space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <HelpCircle size={15} className="text-amber-600" />
                  <span>Next Steps for Co-Designers</span>
                </div>
                <ul className="text-[11px] text-amber-800/90 space-y-1 list-disc pl-4 leading-relaxed">
                  <li>Upon approval, our admin links your concept to a live store listing.</li>
                  <li>You will receive your requested <strong>{proposedRoyaltyRate}% kickback</strong> on all net profits.</li>
                  <li>Earnings and monthly payouts can be tracked anytime in your <strong>Creator Studio</strong>.</li>
                </ul>
              </div>

              <div className="pt-4 flex justify-center">
                <button
                  onClick={handleResetAndClose}
                  className="px-8 py-3 bg-gray-900 hover:bg-gray-800 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
                >
                  Return to Store
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <X size={15} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Creator Info Section */}
              <div className="p-4 bg-gray-50/70 rounded-2xl border border-gray-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                    <Palette size={14} className="text-amber-500" />
                    Artisan Contact Information
                  </h4>
                  {user && (
                    <span className="text-[10px] text-emerald-700 bg-emerald-100 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Shield size={11} /> Verified Account
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                      Your Full Name / Artisan Alias *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Roland Emberforge"
                      value={userName}
                      onChange={e => setUserName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      placeholder="artisan@gmail.com"
                      value={userEmail}
                      onChange={e => setUserEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                      Portfolio / ArtStation Link (Optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://artstation.com/artist"
                      value={portfolioUrl}
                      onChange={e => setPortfolioUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                      Discord / Instagram Handle (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="@artisan_guild"
                      value={socialHandle}
                      onChange={e => setSocialHandle(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Concept Details */}
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-700 mb-1">
                    Design Concept Title *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Arcane Dragon Knight Heavy Hoodie"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    className="w-full px-4 py-3 text-sm bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-700 mb-1">
                      Target Merchandise Category
                    </label>
                    <select
                      value={targetCategory}
                      onChange={e => setTargetCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-bold"
                    >
                      <option value="Heavy Hoodie">Heavy Guild Hoodie</option>
                      <option value="Adventure T-Shirt">Adventure T-Shirt</option>
                      <option value="Bag of Holding Tote">Bag of Holding Tote</option>
                      <option value="Campfire Mug">Campfire Mug</option>
                      <option value="Ranger Cap">Ranger Cap</option>
                      <option value="Custom Relic / Artifact">Custom Relic / Artifact</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-700 mb-1 flex items-center justify-between">
                      <span>Proposed Profit Cut</span>
                      <span className="text-amber-600 font-mono font-black">{proposedRoyaltyRate}%</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="5"
                        max="50"
                        step="1"
                        value={proposedRoyaltyRate}
                        onChange={e => setProposedRoyaltyRate(Number(e.target.value))}
                        className="flex-1 accent-amber-500 cursor-pointer"
                      />
                      <input
                        type="number"
                        min="5"
                        max="50"
                        value={proposedRoyaltyRate}
                        onChange={e => setProposedRoyaltyRate(Number(e.target.value))}
                        className="w-16 px-2.5 py-1.5 text-xs text-center bg-gray-50 border border-gray-200 rounded-xl font-bold font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-700 mb-1">
                    Concept Lore, Colorways & Artwork Description *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Describe the aesthetic, typography runes, character lore, recommended placement (chest, back print, sleeve), and color pairings..."
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 leading-relaxed"
                    required
                  />
                </div>

                {/* Concept Image / File Upload */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-700">
                    Artwork Preview / Reference Image
                  </label>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                      <input
                        type="url"
                        placeholder="Paste image URL (https://...)"
                        value={imageUrl.startsWith('data:') ? '' : imageUrl}
                        onChange={e => handleImageUrlChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500 font-mono text-[11px]"
                      />
                    </div>
                    <label className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0">
                      <Upload size={14} />
                      <span>Upload File</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {imagePreview && (
                    <div className="relative w-full h-36 rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 shadow-xs mt-2 group">
                      <img
                        src={imagePreview}
                        alt="Pitch preview"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={() => {
                          setError('Unable to load image from provided URL.');
                          setImagePreview(null);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => { setImageUrl(''); setImagePreview(null); }}
                        className="absolute top-2 right-2 bg-black/60 hover:bg-black text-white p-1 rounded-full text-xs cursor-pointer opacity-80 hover:opacity-100 transition-opacity"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Profit Calculation Explanation */}
              <div className="p-3 bg-amber-50/70 border border-amber-200/50 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                <DollarSign size={15} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Guild Co-Design Terms:</strong> You earn {proposedRoyaltyRate}% of net profit on every unit sold. Payouts disburse monthly via PayPal, Venmo, or Instore Forge Embers.
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-5 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-7 py-3 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center gap-2"
                >
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  <span>Submit Pitch to Masters</span>
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
