import React, { useState, useEffect } from 'react';
import { 
  X, 
  Link, 
  Copy, 
  Check, 
  ExternalLink, 
  Sparkles, 
  RotateCcw, 
  Sliders, 
  Globe, 
  Tag, 
  Layers, 
  Compass,
  AlertCircle,
  CheckCircle2,
  Share2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export interface CustomizeTrackingUrlData {
  customTrackingUrl: string;
  targetLandingPath: string;
  paramType: 'ref' | 'aff';
  customUrlParams: string;
}

interface CustomizeTrackingUrlModalProps {
  isOpen: boolean;
  onClose: () => void;
  affiliateCode: string;
  currentCustomUrl?: string;
  currentTargetPath?: string;
  currentParamType?: 'ref' | 'aff';
  currentUrlParams?: string;
  onSave: (data: CustomizeTrackingUrlData) => Promise<void>;
  promoterName?: string;
  isAdminEditing?: boolean;
}

const DESTINATION_PRESETS = [
  {
    id: 'home',
    label: 'Store Homepage',
    path: '/',
    description: 'Direct to main featured storefront banner & top products'
  },
  {
    id: 'catalog',
    label: 'All Apparel & Catalog',
    path: '/?view=catalog',
    description: 'Landing directly on the complete custom product collection'
  },
  {
    id: 'themed_showcase',
    label: 'Themed Showcase & Styles',
    path: '/?view=themed_showcase',
    description: 'Showcases curated adventure, mystic, and family style collections'
  },
  {
    id: 'blog',
    label: 'Lore, Guides & Stories',
    path: '/?view=blog',
    description: 'Guides and editorial stories featuring community gear'
  },
  {
    id: 'custom',
    label: 'Custom Page / Deep Link',
    path: '',
    description: 'Enter any specific collection, product ID, or landing path'
  }
];

const CAMPAIGN_PRESETS = [
  { label: 'Instagram', value: 'utm_source=instagram&utm_medium=social' },
  { label: 'TikTok', value: 'utm_source=tiktok&utm_medium=short_video' },
  { label: 'YouTube', value: 'utm_source=youtube&utm_medium=video' },
  { label: 'Discord / Twitch', value: 'utm_source=community&utm_medium=chat' },
  { label: 'Newsletter', value: 'utm_source=newsletter&utm_medium=email' },
  { label: 'Seasonal Drop', value: 'campaign=summer_drop' }
];

export default function CustomizeTrackingUrlModal({
  isOpen,
  onClose,
  affiliateCode,
  currentCustomUrl,
  currentTargetPath,
  currentParamType = 'ref',
  currentUrlParams = '',
  onSave,
  promoterName,
  isAdminEditing = false
}: CustomizeTrackingUrlModalProps) {
  const domain = window.location.origin;

  // Selected destination preset or custom path
  const [selectedPresetId, setSelectedPresetId] = useState<string>('home');
  const [customPath, setCustomPath] = useState<string>('');
  
  // Tracking param style: 'ref' or 'aff'
  const [paramType, setParamType] = useState<'ref' | 'aff'>(currentParamType);
  
  // Additional query / campaign params
  const [campaignParams, setCampaignParams] = useState<string>(currentUrlParams);
  
  // Direct Manual Override Mode
  const [manualMode, setManualMode] = useState<boolean>(false);
  const [manualUrl, setManualUrl] = useState<string>('');

  // State feedback
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Initialize from existing props
  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSaveSuccess(false);

      if (currentCustomUrl) {
        setManualUrl(currentCustomUrl);
      } else {
        setManualUrl(`${domain}/?ref=${affiliateCode}`);
      }

      setParamType(currentParamType || 'ref');
      setCampaignParams(currentUrlParams || '');

      if (currentTargetPath) {
        const match = DESTINATION_PRESETS.find(p => p.path === currentTargetPath && p.id !== 'custom');
        if (match) {
          setSelectedPresetId(match.id);
          setCustomPath('');
        } else {
          setSelectedPresetId('custom');
          setCustomPath(currentTargetPath);
        }
      } else {
        setSelectedPresetId('home');
        setCustomPath('');
      }
    }
  }, [isOpen, currentCustomUrl, currentTargetPath, currentParamType, currentUrlParams, affiliateCode, domain]);

  if (!isOpen) return null;

  // Build the live computed URL
  const computeGeneratedUrl = (): string => {
    if (manualMode && manualUrl.trim()) {
      return manualUrl.trim();
    }

    let basePath = '/';
    if (selectedPresetId === 'custom') {
      const trimmed = customPath.trim();
      basePath = trimmed ? (trimmed.startsWith('/') || trimmed.startsWith('?') ? trimmed : `/${trimmed}`) : '/';
    } else {
      const match = DESTINATION_PRESETS.find(p => p.id === selectedPresetId);
      basePath = match?.path || '/';
    }

    // Determine query separator
    const hasQuery = basePath.includes('?');
    const separator = hasQuery ? '&' : '?';

    let trackingTag = `${paramType}=${encodeURIComponent(affiliateCode)}`;
    
    // Append campaign tags if present
    const cleanCampaign = campaignParams.trim().replace(/^(&|\?)/, '');
    let finalQuery = trackingTag;
    if (cleanCampaign) {
      finalQuery += `&${cleanCampaign}`;
    }

    // Build absolute URL
    let fullUrl = '';
    if (basePath.startsWith('http://') || basePath.startsWith('https://')) {
      const fullUrlObj = new URL(basePath);
      fullUrlObj.searchParams.set(paramType, affiliateCode);
      if (cleanCampaign) {
        const searchParts = cleanCampaign.split('&');
        searchParts.forEach(part => {
          const [k, v] = part.split('=');
          if (k) fullUrlObj.searchParams.set(k, v || '');
        });
      }
      fullUrl = fullUrlObj.toString();
    } else {
      fullUrl = `${domain}${basePath}${separator}${finalQuery}`;
    }

    return fullUrl;
  };

  const generatedUrl = computeGeneratedUrl();

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTestLink = () => {
    window.open(generatedUrl, '_blank');
  };

  const handleResetToDefault = () => {
    setSelectedPresetId('home');
    setCustomPath('');
    setParamType('ref');
    setCampaignParams('');
    setManualMode(false);
    setManualUrl(`${domain}/?ref=${affiliateCode}`);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      let targetPath = '/';
      if (selectedPresetId === 'custom') {
        targetPath = customPath.trim() || '/';
      } else {
        const match = DESTINATION_PRESETS.find(p => p.id === selectedPresetId);
        targetPath = match?.path || '/';
      }

      await onSave({
        customTrackingUrl: generatedUrl,
        targetLandingPath: targetPath,
        paramType,
        customUrlParams: campaignParams.trim()
      });

      setSaveSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error("Failed to save custom tracking URL:", err);
      setErrorMsg(err.message || "Failed to save customized URL. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white rounded-[36px] border border-gray-100 shadow-2xl w-full max-w-2xl overflow-hidden my-8 text-left"
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-gray-900 via-indigo-950 to-brand-primary p-6 sm:p-8 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
          >
            <X size={20} />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-widest text-amber-300 mb-3">
            <Sliders size={12} />
            <span>Tracking URL Customizer</span>
          </div>

          <h3 className="text-2xl sm:text-3xl font-heading font-black tracking-tight">
            Customize Full Tracking URL
          </h3>
          <p className="text-xs text-white/80 mt-1 max-w-lg font-medium">
            {isAdminEditing && promoterName ? (
              <>Customizing tracking destination and campaign parameters for promoter <strong className="text-amber-300">{promoterName}</strong> (Code: <span className="font-mono">{affiliateCode}</span>).</>
            ) : (
              <>Choose where visitors land when clicking your link, customize campaign tags, and craft high-converting links for specific channels.</>
            )}
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Mode Switch (Preset Builder vs Manual URL) */}
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <span className="text-xs font-black uppercase tracking-wider text-gray-500">
              Customization Mode
            </span>
            <div className="flex bg-gray-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setManualMode(false)}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                  !manualMode ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-800"
                )}
              >
                Guided Builder
              </button>
              <button
                type="button"
                onClick={() => {
                  setManualMode(true);
                  setManualUrl(generatedUrl);
                }}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                  manualMode ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-800"
                )}
              >
                Direct URL Input
              </button>
            </div>
          </div>

          {!manualMode ? (
            <>
              {/* Step 1: Destination Page Presets */}
              <div className="space-y-2.5">
                <label className="block text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                  <Compass size={14} className="text-brand-primary" />
                  <span>1. Choose Destination Page (Where Visitors Land)</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DESTINATION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPresetId(preset.id)}
                      className={cn(
                        "p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between",
                        selectedPresetId === preset.id
                          ? "bg-brand-primary/5 border-brand-primary ring-2 ring-brand-primary/20 text-gray-900"
                          : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                      )}
                    >
                      <div className="font-black text-xs text-gray-900 mb-0.5">{preset.label}</div>
                      <div className="text-[10px] text-gray-500 leading-snug">{preset.description}</div>
                      {preset.path && (
                        <div className="text-[9px] font-mono text-brand-primary mt-1.5 font-bold truncate">
                          {preset.path}
                        </div>
                      )}
                    </button>
                  ))}
                </div>

                {selectedPresetId === 'custom' && (
                  <div className="mt-3 p-3 bg-gray-50 rounded-2xl border border-gray-200 space-y-1.5">
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-600">
                      Enter Custom Relative Path or Query
                    </label>
                    <input
                      type="text"
                      value={customPath}
                      onChange={(e) => setCustomPath(e.target.value)}
                      placeholder="e.g. /products/sorcerers-crest-tee or /?theme=family_adventures"
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-mono text-gray-800 focus:outline-none focus:border-brand-primary"
                    />
                    <p className="text-[10px] text-gray-400">
                      Can be any page route or search parameter in the store. Referral parameter will be automatically appended.
                    </p>
                  </div>
                )}
              </div>

              {/* Step 2: Referral Parameter Style */}
              <div className="space-y-2">
                <label className="block text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                  <Tag size={14} className="text-emerald-600" />
                  <span>2. Referral Parameter Tag</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setParamType('ref')}
                    className={cn(
                      "p-3 rounded-2xl border text-left transition-all cursor-pointer",
                      paramType === 'ref'
                        ? "bg-emerald-50/50 border-emerald-500 ring-2 ring-emerald-500/20 text-gray-900"
                        : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                    )}
                  >
                    <div className="font-mono font-black text-xs text-gray-900">?ref={affiliateCode}</div>
                    <div className="text-[10px] text-gray-500">Standard referral tag (Recommended)</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setParamType('aff')}
                    className={cn(
                      "p-3 rounded-2xl border text-left transition-all cursor-pointer",
                      paramType === 'aff'
                        ? "bg-emerald-50/50 border-emerald-500 ring-2 ring-emerald-500/20 text-gray-900"
                        : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                    )}
                  >
                    <div className="font-mono font-black text-xs text-gray-900">?aff={affiliateCode}</div>
                    <div className="text-[10px] text-gray-500">Affiliate alias tag (Fully supported)</div>
                  </button>
                </div>
              </div>

              {/* Step 3: Campaign & Channel Tags */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                    <Layers size={14} className="text-purple-600" />
                    <span>3. Campaign & Social Channel Tag (Optional)</span>
                  </label>
                  {campaignParams && (
                    <button
                      type="button"
                      onClick={() => setCampaignParams('')}
                      className="text-[10px] text-gray-400 hover:text-red-500 font-bold"
                    >
                      Clear Tag
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CAMPAIGN_PRESETS.map((cp) => (
                    <button
                      key={cp.label}
                      type="button"
                      onClick={() => setCampaignParams(cp.value)}
                      className={cn(
                        "px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all cursor-pointer border",
                        campaignParams === cp.value
                          ? "bg-purple-100 text-purple-900 border-purple-300 font-black"
                          : "bg-gray-50 hover:bg-gray-100 text-gray-600 border-gray-200"
                      )}
                    >
                      {cp.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={campaignParams}
                  onChange={(e) => setCampaignParams(e.target.value)}
                  placeholder="e.g. utm_source=instagram&utm_campaign=summer_promo"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono text-gray-800 focus:outline-none focus:border-brand-primary"
                />
              </div>
            </>
          ) : (
            /* Direct Manual URL Input */
            <div className="space-y-3">
              <label className="block text-xs font-black uppercase tracking-wider text-gray-700">
                Direct Full Tracking URL String
              </label>
              <textarea
                rows={3}
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="https://example.com/?ref=CODE"
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-mono text-gray-900 focus:outline-none focus:border-brand-primary"
              />
              <p className="text-[11px] text-gray-400">
                Must include your referral code <code className="font-bold text-brand-primary">ref={affiliateCode}</code> or <code className="font-bold text-brand-primary">aff={affiliateCode}</code> so purchases are properly credited.
              </p>
            </div>
          )}

          {/* Real-time Computed URL Preview Card */}
          <div className="p-4 bg-gray-900 text-white rounded-2xl border border-gray-800 space-y-2 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Globe size={12} />
                <span>Live Active Full Tracking URL</span>
              </span>
              <span className="text-[10px] font-mono text-gray-400">
                {generatedUrl.length} chars
              </span>
            </div>

            <div className="p-2.5 bg-black/60 rounded-xl border border-white/10 font-mono text-xs text-brand-primary break-all font-bold">
              {generatedUrl}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-1.5 bg-white text-gray-900 hover:bg-gray-100 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  <span>{copied ? "Copied!" : "Copy Link"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleTestLink}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  <ExternalLink size={13} />
                  <span>Test Link</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetToDefault}
                className="text-[10px] text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw size={11} />
                <span>Reset to Default</span>
              </button>
            </div>
          </div>

          {/* Feedback Toasts */}
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-bold flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>Full Tracking URL successfully customized and saved!</span>
            </div>
          )}

          {/* Modal Footer Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-3 bg-brand-primary hover:bg-brand-primary/95 text-white font-black text-xs rounded-2xl shadow-lg shadow-brand-primary/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving Customized URL...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Save as Full Tracking URL</span>
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
