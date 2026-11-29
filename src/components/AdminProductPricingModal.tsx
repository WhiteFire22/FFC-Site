import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  DollarSign, 
  TrendingUp, 
  Check, 
  Sparkles, 
  RotateCcw, 
  Tag, 
  ShieldCheck, 
  Layers, 
  Info, 
  Percent,
  Sliders
} from 'lucide-react';
import { Product, ProductPricingOverride, PricingRuleConfig } from '../types';
import { 
  detectProvider, 
  getEffectiveProductPrice, 
  saveProductPricingOverride, 
  deleteProductPricingOverride,
  applyMarkup
} from '../lib/pricingService';

interface AdminProductPricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  pricingConfig: PricingRuleConfig;
  onSaved?: () => void;
}

export default function AdminProductPricingModal({
  isOpen,
  onClose,
  product,
  pricingConfig,
  onSaved
}: AdminProductPricingModalProps) {
  if (!isOpen || !product) return null;

  const provider = detectProvider(product);
  const pIdStr = String(product.id);
  const existingOverride = pricingConfig.productOverrides[pIdStr];

  // Resolve current provider base price
  const effectiveInfo = getEffectiveProductPrice(product, pricingConfig);
  const providerBasePrice = effectiveInfo.providerBasePrice || 24.99;

  // Form states
  const [pricingMode, setPricingMode] = useState<'provider' | 'custom' | 'markup'>(
    existingOverride?.price ? 'custom' : 'provider'
  );
  const [customPrice, setCustomPrice] = useState<string>(
    existingOverride?.price ? String(existingOverride.price) : providerBasePrice.toFixed(2)
  );
  const [compareAtPrice, setCompareAtPrice] = useState<string>(
    existingOverride?.compareAtPrice ? String(existingOverride.compareAtPrice) : ''
  );
  const [markupType, setMarkupType] = useState<'percent' | 'fixed'>('percent');
  const [markupValue, setMarkupValue] = useState<number>(20);
  const [roundTo99, setRoundTo99] = useState<boolean>(pricingConfig.roundTo99);
  const [variantPrices, setVariantPrices] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    if (existingOverride?.variantPrices) {
      for (const [k, v] of Object.entries(existingOverride.variantPrices)) {
        map[k] = String(v);
      }
    }
    return map;
  });
  const [showVariantsTable, setShowVariantsTable] = useState(false);
  const [notes, setNotes] = useState(existingOverride?.notes || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Sync state when product changes
  useEffect(() => {
    if (existingOverride) {
      if (existingOverride.price) {
        setPricingMode('custom');
        setCustomPrice(String(existingOverride.price));
      } else {
        setPricingMode('provider');
        setCustomPrice(providerBasePrice.toFixed(2));
      }
      setCompareAtPrice(existingOverride.compareAtPrice ? String(existingOverride.compareAtPrice) : '');
      const map: Record<string, string> = {};
      if (existingOverride.variantPrices) {
        for (const [k, v] of Object.entries(existingOverride.variantPrices)) {
          map[k] = String(v);
        }
      }
      setVariantPrices(map);
      setNotes(existingOverride.notes || '');
    } else {
      setPricingMode('provider');
      setCustomPrice(providerBasePrice.toFixed(2));
      setCompareAtPrice('');
      setVariantPrices({});
      setNotes('');
    }
  }, [pIdStr, existingOverride, providerBasePrice]);

  // Compute preview price
  const calculatedPrice = React.useMemo(() => {
    if (pricingMode === 'custom') {
      const num = parseFloat(customPrice);
      return isNaN(num) || num <= 0 ? providerBasePrice : num;
    }
    if (pricingMode === 'markup') {
      return applyMarkup(providerBasePrice, markupType, markupValue, roundTo99);
    }
    // provider mode
    return roundTo99 ? applyMarkup(providerBasePrice, 'none', 0, true) : providerBasePrice;
  }, [pricingMode, customPrice, markupType, markupValue, roundTo99, providerBasePrice]);

  const profitMargin = calculatedPrice - providerBasePrice;
  const profitMarginPercent = providerBasePrice > 0 ? (profitMargin / providerBasePrice) * 100 : 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (pricingMode === 'provider' && Object.keys(variantPrices).length === 0) {
        // Clearing override
        await deleteProductPricingOverride(product.id);
      } else {
        const overridePayload: ProductPricingOverride = {
          price: pricingMode === 'provider' ? undefined : Number(calculatedPrice.toFixed(2)),
          compareAtPrice: compareAtPrice && !isNaN(Number(compareAtPrice)) ? Number(Number(compareAtPrice).toFixed(2)) : undefined,
          providerBasePrice: Number(providerBasePrice.toFixed(2)),
          provider,
          verifiedStatus: 'verified',
          lastVerifiedAt: new Date().toISOString(),
          notes: notes.trim() || undefined
        };

        // Filter and sanitize variant prices
        const sanitizedVariants: Record<string, number> = {};
        for (const [vId, vPrice] of Object.entries(variantPrices)) {
          const num = parseFloat(vPrice);
          if (!isNaN(num) && num > 0) {
            sanitizedVariants[vId] = Number(num.toFixed(2));
          }
        }
        if (Object.keys(sanitizedVariants).length > 0) {
          overridePayload.variantPrices = sanitizedVariants;
        }

        await saveProductPricingOverride(product.id, overridePayload);
      }

      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        if (onSaved) onSaved();
        onClose();
      }, 700);
    } catch (err) {
      console.error("Failed to save pricing override:", err);
      alert("Error saving pricing adjustment. Please verify your connection.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToProvider = async () => {
    if (window.confirm("Restore this item to default live provider pricing?")) {
      setIsSaving(true);
      try {
        await deleteProductPricingOverride(product.id);
        setPricingMode('provider');
        setCustomPrice(providerBasePrice.toFixed(2));
        setCompareAtPrice('');
        setVariantPrices({});
        if (onSaved) onSaved();
        onClose();
      } catch (err) {
        console.error("Error resetting pricing:", err);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const providerLabel = provider === 'printify' ? 'Printify' : provider === 'gelato' ? 'Gelato' : 'Workshop Studio (Printful)';

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white dark:bg-stone-900 border border-gray-100 dark:border-stone-800 rounded-[32px] shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden font-sans"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 dark:border-stone-800 flex items-center justify-between bg-stone-50/50 dark:bg-stone-850/50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
              <DollarSign size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-gray-900 dark:text-stone-100 text-base leading-tight">
                  Item Pricing Engine
                </h3>
                <span className="text-[10px] font-mono font-bold text-gray-400 bg-gray-100 dark:bg-stone-800 px-2 py-0.5 rounded-full">
                  ID: {product.id}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-stone-400 font-medium truncate max-w-sm">
                {product.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-stone-200 hover:bg-gray-100 dark:hover:bg-stone-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
          {/* Provider Sync Diagnostics Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/60 via-purple-50/40 to-teal-50/50 dark:from-stone-800/60 dark:via-stone-800/40 dark:to-stone-800/50 border border-blue-100 dark:border-stone-700 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-300">
                <ShieldCheck size={13} className="text-emerald-500" />
                <span>Source Provider: {providerLabel}</span>
              </div>
              <p className="text-xs text-gray-600 dark:text-stone-300 font-medium">
                Live Base / Raw Retail Price coming from {providerLabel}:
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-2xl font-black font-mono text-gray-900 dark:text-stone-100">
                ${providerBasePrice.toFixed(2)}
              </div>
              <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest flex items-center gap-1 justify-end">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Verified Synced
              </div>
            </div>
          </div>

          {/* Pricing Strategy Selector */}
          <div className="space-y-3">
            <label className="text-[11px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400">
              Select Pricing Strategy for this Item:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setPricingMode('provider')}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  pricingMode === 'provider'
                    ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/40 text-purple-950 dark:text-purple-200 ring-2 ring-purple-500/20'
                    : 'border-gray-200 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700 bg-white dark:bg-stone-850'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-extrabold text-xs">Live Provider Sync</span>
                  {pricingMode === 'provider' && <Check size={14} className="text-purple-600 dark:text-purple-400" />}
                </div>
                <p className="text-[11px] text-gray-500 dark:text-stone-400 leading-tight">
                  Follows exact price from {providerLabel} (${providerBasePrice.toFixed(2)}).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPricingMode('custom')}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  pricingMode === 'custom'
                    ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/40 text-purple-950 dark:text-purple-200 ring-2 ring-purple-500/20'
                    : 'border-gray-200 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700 bg-white dark:bg-stone-850'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-extrabold text-xs">Custom Fixed Price</span>
                  {pricingMode === 'custom' && <Check size={14} className="text-purple-600 dark:text-purple-400" />}
                </div>
                <p className="text-[11px] text-gray-500 dark:text-stone-400 leading-tight">
                  Set an exact manual selling price (e.g. $27.99).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPricingMode('markup')}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  pricingMode === 'markup'
                    ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/40 text-purple-950 dark:text-purple-200 ring-2 ring-purple-500/20'
                    : 'border-gray-200 dark:border-stone-800 hover:border-gray-300 dark:hover:border-stone-700 bg-white dark:bg-stone-850'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-extrabold text-xs">Markup Rule</span>
                  {pricingMode === 'markup' && <Check size={14} className="text-purple-600 dark:text-purple-400" />}
                </div>
                <p className="text-[11px] text-gray-500 dark:text-stone-400 leading-tight">
                  Add profit margin (+X% or +$X) over provider base price.
                </p>
              </button>
            </div>
          </div>

          {/* Dynamic Configuration Controls */}
          {pricingMode === 'custom' && (
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-stone-850 border border-gray-200 dark:border-stone-700 space-y-4 animate-fadeIn">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Default Selling Price ($)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-gray-400">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1.00"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      className="w-full pl-8 pr-4 py-2.5 bg-white dark:bg-stone-800 border border-gray-300 dark:border-stone-650 rounded-xl text-base font-bold font-mono text-gray-900 dark:text-stone-100 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
                      placeholder="24.99"
                      required
                    />
                  </div>
                </div>

                <div className="flex-1 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Compare-At / Strike MSRP ($) <span className="text-gray-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-gray-400">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1.00"
                      value={compareAtPrice}
                      onChange={(e) => setCompareAtPrice(e.target.value)}
                      className="w-full pl-8 pr-4 py-2.5 bg-white dark:bg-stone-800 border border-gray-300 dark:border-stone-650 rounded-xl text-base font-bold font-mono text-gray-900 dark:text-stone-100 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none placeholder:text-gray-300"
                      placeholder="e.g. 29.99"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {pricingMode === 'markup' && (
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-stone-850 border border-gray-200 dark:border-stone-700 space-y-4 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="flex bg-white dark:bg-stone-800 p-1 rounded-xl border border-gray-200 dark:border-stone-700">
                  <button
                    type="button"
                    onClick={() => setMarkupType('percent')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      markupType === 'percent'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'text-gray-500 dark:text-stone-400 hover:text-gray-900'
                    }`}
                  >
                    Percent (+%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarkupType('fixed')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      markupType === 'fixed'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'text-gray-500 dark:text-stone-400 hover:text-gray-900'
                    }`}
                  >
                    Fixed Dollar (+$)
                  </button>
                </div>

                <div className="flex-1 relative">
                  <input
                    type="number"
                    step={markupType === 'percent' ? '1' : '0.50'}
                    min="0"
                    value={markupValue}
                    onChange={(e) => setMarkupValue(parseFloat(e.target.value) || 0)}
                    className="w-full px-4 py-2 bg-white dark:bg-stone-800 border border-gray-300 dark:border-stone-650 rounded-xl text-sm font-bold font-mono text-gray-900 dark:text-stone-100 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
                    placeholder={markupType === 'percent' ? "20" : "5.00"}
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-bold text-xs text-gray-400">
                    {markupType === 'percent' ? '%' : 'USD'}
                  </span>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-gray-700 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={roundTo99}
                  onChange={(e) => setRoundTo99(e.target.checked)}
                  className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                />
                <span>Automatically round final selling price to .99 cents (e.g. $27.99 instead of $27.42)</span>
              </label>
            </div>
          )}

          {/* Live Customer Storefront Preview Card */}
          <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                <Sparkles size={12} />
                Live Customer Storefront Display
              </span>
              <p className="text-xs text-gray-600 dark:text-stone-300 font-medium">
                This item will appear in your catalog and checkout as:
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="flex items-baseline gap-2 justify-end">
                  <span className="text-2xl font-black font-mono text-purple-700 dark:text-purple-300">
                    ${calculatedPrice.toFixed(2)}
                  </span>
                  {compareAtPrice && parseFloat(compareAtPrice) > calculatedPrice && (
                    <span className="text-sm font-bold text-gray-400 line-through font-mono">
                      ${parseFloat(compareAtPrice).toFixed(2)}
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-bold text-gray-500 dark:text-stone-400">
                  {profitMargin >= 0 ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      +${profitMargin.toFixed(2)} ({profitMarginPercent.toFixed(0)}%) margin
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-bold">
                      -${Math.abs(profitMargin).toFixed(2)} below base cost
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Variant-Level Custom Overrides Toggle */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2 border-t border-gray-100 dark:border-stone-800 pt-4">
              <button
                type="button"
                onClick={() => setShowVariantsTable(!showVariantsTable)}
                className="flex items-center justify-between w-full text-xs font-bold text-gray-700 dark:text-stone-300 hover:text-purple-600 transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Layers size={14} className="text-purple-600" />
                  <span>Customize Specific Variant Prices ({product.variants.length} variants available)</span>
                </div>
                <span className="text-[11px] font-mono font-bold text-purple-600 dark:text-purple-400">
                  {showVariantsTable ? 'Hide Variants ▲' : 'Show & Edit Variants ▼'}
                </span>
              </button>

              {showVariantsTable && (
                <div className="mt-3 border border-gray-200 dark:border-stone-700 rounded-2xl overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-100 dark:bg-stone-800 font-bold text-gray-600 dark:text-stone-300 text-[10px] uppercase tracking-wider sticky top-0">
                      <tr>
                        <th className="p-2.5">Variant</th>
                        <th className="p-2.5">Color / Size</th>
                        <th className="p-2.5">Provider Price</th>
                        <th className="p-2.5 text-right">Custom Selling Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-stone-800">
                      {product.variants.map((v) => {
                        const vIdStr = String(v.id);
                        const rawVPrice = Number(v.price || (v as any).retail_price || providerBasePrice);
                        const customVal = variantPrices[vIdStr] ?? '';

                        return (
                          <tr key={vIdStr} className="hover:bg-gray-50 dark:hover:bg-stone-850/50">
                            <td className="p-2.5 font-bold font-mono text-[10px] text-gray-500">{vIdStr}</td>
                            <td className="p-2.5 font-medium">{v.color || 'Default'} / {v.size || 'Std'}</td>
                            <td className="p-2.5 font-mono text-gray-500">${rawVPrice.toFixed(2)}</td>
                            <td className="p-2.5 text-right">
                              <div className="inline-flex items-center justify-end relative">
                                <span className="absolute left-2 font-mono text-gray-400 text-xs">$</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="1.00"
                                  placeholder={calculatedPrice.toFixed(2)}
                                  value={customVal}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setVariantPrices(prev => {
                                      const next = { ...prev };
                                      if (!val) delete next[vIdStr];
                                      else next[vIdStr] = val;
                                      return next;
                                    });
                                  }}
                                  className="w-24 pl-5 pr-2 py-1 text-xs font-mono font-bold border border-gray-200 dark:border-stone-700 rounded-lg text-right bg-white dark:bg-stone-800"
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Admin Internal Notes */}
          <div className="space-y-1.5 border-t border-gray-100 dark:border-stone-800 pt-4">
            <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-stone-400">
              Admin Pricing Notes <span className="text-gray-400 font-normal">(Internal only)</span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Higher margin on premium tri-blend cotton"
              className="w-full px-4 py-2 border border-gray-200 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-850 dark:text-stone-100 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-gray-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
            {existingOverride ? (
              <button
                type="button"
                onClick={handleResetToProvider}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-gray-500 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400 transition cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset to Provider Default</span>
              </button>
            ) : <div />}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-stone-300 hover:bg-gray-100 dark:hover:bg-stone-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : saveSuccess ? (
                  <>
                    <Check size={14} className="animate-bounce" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <>
                    <Check size={14} />
                    <span>Save Price Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
