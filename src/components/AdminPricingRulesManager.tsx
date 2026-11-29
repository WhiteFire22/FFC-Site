import React, { useState } from 'react';
import { 
  DollarSign, 
  Percent, 
  Sparkles, 
  Check, 
  RotateCcw, 
  Tag, 
  ShieldCheck, 
  HelpCircle,
  Sliders,
  TrendingUp,
  Save,
  Layers,
  ArrowRight
} from 'lucide-react';
import { PricingRuleConfig, Product } from '../types';
import { savePricingConfig, DEFAULT_CATEGORY_PRICES } from '../lib/pricingService';

interface AdminPricingRulesManagerProps {
  pricingConfig: PricingRuleConfig;
  products: Product[];
  onOpenItemPricing?: (product: Product) => void;
  onRefresh?: () => void;
}

export default function AdminPricingRulesManager({
  pricingConfig,
  products,
  onOpenItemPricing,
  onRefresh
}: AdminPricingRulesManagerProps) {
  // Local edit state
  const [globalMarkupType, setGlobalMarkupType] = useState<'none' | 'percent' | 'fixed'>(
    pricingConfig.globalMarkupType || 'none'
  );
  const [globalMarkupValue, setGlobalMarkupValue] = useState<number>(
    pricingConfig.globalMarkupValue || 0
  );
  const [roundTo99, setRoundTo99] = useState<boolean>(pricingConfig.roundTo99 || false);
  const [useProviderPriceByDefault, setUseProviderPriceByDefault] = useState<boolean>(
    pricingConfig.useProviderPriceByDefault !== false
  );

  // Provider specific rules
  const [printfulMarkupType, setPrintfulMarkupType] = useState<'none' | 'percent' | 'fixed'>(
    pricingConfig.providerRules?.printful?.markupType || 'none'
  );
  const [printfulMarkupVal, setPrintfulMarkupVal] = useState<number>(
    pricingConfig.providerRules?.printful?.markupValue || 0
  );
  const [printfulBasePrice, setPrintfulBasePrice] = useState<number>(
    pricingConfig.providerRules?.printful?.defaultBasePrice || 24.99
  );

  const [printifyMarkupType, setPrintifyMarkupType] = useState<'none' | 'percent' | 'fixed'>(
    pricingConfig.providerRules?.printify?.markupType || 'none'
  );
  const [printifyMarkupVal, setPrintifyMarkupVal] = useState<number>(
    pricingConfig.providerRules?.printify?.markupValue || 0
  );
  const [printifyBasePrice, setPrintifyBasePrice] = useState<number>(
    pricingConfig.providerRules?.printify?.defaultBasePrice || 23.34
  );

  const [gelatoMarkupType, setGelatoMarkupType] = useState<'none' | 'percent' | 'fixed'>(
    pricingConfig.providerRules?.gelato?.markupType || 'none'
  );
  const [gelatoMarkupVal, setGelatoMarkupVal] = useState<number>(
    pricingConfig.providerRules?.gelato?.markupValue || 0
  );
  const [gelatoBasePrice, setGelatoBasePrice] = useState<number>(
    pricingConfig.providerRules?.gelato?.defaultBasePrice || 24.99
  );

  // Category default prices
  const [categoryDefaults, setCategoryDefaults] = useState<Record<string, number>>({
    ...DEFAULT_CATEGORY_PRICES,
    ...(pricingConfig.categoryDefaults || {})
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await savePricingConfig({
        globalMarkupType,
        globalMarkupValue: Number(globalMarkupValue) || 0,
        roundTo99,
        useProviderPriceByDefault,
        providerRules: {
          printful: {
            markupType: printfulMarkupType,
            markupValue: Number(printfulMarkupVal) || 0,
            defaultBasePrice: Number(printfulBasePrice) || 24.99
          },
          printify: {
            markupType: printifyMarkupType,
            markupValue: Number(printifyMarkupVal) || 0,
            defaultBasePrice: Number(printifyBasePrice) || 23.34
          },
          gelato: {
            markupType: gelatoMarkupType,
            markupValue: Number(gelatoMarkupVal) || 0,
            defaultBasePrice: Number(gelatoBasePrice) || 24.99
          }
        },
        categoryDefaults
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error("Failed to save pricing configuration:", err);
      alert("Error saving pricing rules. Please check your admin privileges.");
    } finally {
      setIsSaving(false);
    }
  };

  // List of items with active overrides
  const overriddenProductIds = Object.keys(pricingConfig.productOverrides || {}).filter(
    id => pricingConfig.productOverrides[id]?.price !== undefined
  );

  return (
    <form onSubmit={handleSave} className="space-y-8 font-sans">
      {/* Top Banner Card */}
      <div className="bg-white dark:bg-stone-900 p-6 md:p-8 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 flex-1">
          <div className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
            <TrendingUp size={11} className="text-emerald-600 dark:text-emerald-400" />
            Default Pricing & Profit Margin Manager
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold text-gray-900 dark:text-stone-100 tracking-tight leading-tight">
            Adjust Default Store Pricing & Markups
          </h2>
          <p className="text-xs text-gray-500 dark:text-stone-400 leading-relaxed font-semibold max-w-2xl">
            Configure how default selling prices are determined for all products coming from Printful (Workshop Studio), Printify, and Gelato. Set automatic profit markups, category base defaults, or customize prices per individual item.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md transition disabled:opacity-50 cursor-pointer self-start md:self-auto shrink-0"
        >
          {isSaving ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Saving Rules...</span>
            </>
          ) : saveSuccess ? (
            <>
              <Check size={16} className="text-white" />
              <span>Saved Successfully!</span>
            </>
          ) : (
            <>
              <Save size={16} />
              <span>Save Pricing Rules</span>
            </>
          )}
        </button>
      </div>

      {/* Main Grid: Global Strategy & Provider Defaults */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Provider Default Markups (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Multi-Provider Strategy Cards */}
          <div className="bg-white dark:bg-stone-900 p-6 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-6">
            <div className="border-b border-gray-100 dark:border-stone-800 pb-4">
              <h3 className="font-extrabold text-gray-900 dark:text-stone-100 text-base">
                Per-Provider Default Markups
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">
                Apply dedicated profit margins specifically to items from Printful, Printify, or Gelato:
              </p>
            </div>

            {/* Provider 1: Printful / Workshop Studio */}
            <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-stone-850 border border-blue-100 dark:border-stone-700 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                  <span className="font-black text-xs uppercase tracking-wider text-blue-900 dark:text-blue-300">
                    Workshop Studio (Printful)
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold text-gray-400">
                  {products.filter(p => (p.provider || '').toLowerCase() === 'printful' || (!p.provider && !String(p.id).includes('_'))).length} items
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Markup Type
                  </label>
                  <select
                    value={printfulMarkupType}
                    onChange={(e) => setPrintfulMarkupType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl font-bold"
                  >
                    <option value="none">Direct Live Price (No Markup)</option>
                    <option value="percent">Percentage (+%) Markup</option>
                    <option value="fixed">Fixed Dollar (+$) Markup</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Markup Amount {printfulMarkupType === 'percent' ? '(%)' : '($)'}
                  </label>
                  <input
                    type="number"
                    step={printfulMarkupType === 'percent' ? '1' : '0.50'}
                    min="0"
                    disabled={printfulMarkupType === 'none'}
                    value={printfulMarkupVal}
                    onChange={(e) => setPrintfulMarkupVal(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl font-bold font-mono disabled:opacity-40"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            {/* Provider 2: Printify */}
            <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-stone-850 border border-emerald-100 dark:border-stone-700 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                  <span className="font-black text-xs uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                    Printify Items
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold text-gray-400">
                  {products.filter(p => (p.provider || '').toLowerCase() === 'printify' || String(p.id).startsWith('printify_')).length} items
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Markup Type
                  </label>
                  <select
                    value={printifyMarkupType}
                    onChange={(e) => setPrintifyMarkupType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl font-bold"
                  >
                    <option value="none">Direct Live Price (No Markup)</option>
                    <option value="percent">Percentage (+%) Markup</option>
                    <option value="fixed">Fixed Dollar (+$) Markup</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Markup Amount {printifyMarkupType === 'percent' ? '(%)' : '($)'}
                  </label>
                  <input
                    type="number"
                    step={printifyMarkupType === 'percent' ? '1' : '0.50'}
                    min="0"
                    disabled={printifyMarkupType === 'none'}
                    value={printifyMarkupVal}
                    onChange={(e) => setPrintifyMarkupVal(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl font-bold font-mono disabled:opacity-40"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            {/* Provider 3: Gelato */}
            <div className="p-4 rounded-2xl bg-teal-50/50 dark:bg-stone-850 border border-teal-100 dark:border-stone-700 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
                  <span className="font-black text-xs uppercase tracking-wider text-teal-900 dark:text-teal-300">
                    Gelato Items
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold text-gray-400">
                  {products.filter(p => (p.provider || '').toLowerCase() === 'gelato' || String(p.id).startsWith('gelato_')).length} items
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Markup Type
                  </label>
                  <select
                    value={gelatoMarkupType}
                    onChange={(e) => setGelatoMarkupType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl font-bold"
                  >
                    <option value="none">Direct Live Price (No Markup)</option>
                    <option value="percent">Percentage (+%) Markup</option>
                    <option value="fixed">Fixed Dollar (+$) Markup</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-stone-400">
                    Markup Amount {gelatoMarkupType === 'percent' ? '(%)' : '($)'}
                  </label>
                  <input
                    type="number"
                    step={gelatoMarkupType === 'percent' ? '1' : '0.50'}
                    min="0"
                    disabled={gelatoMarkupType === 'none'}
                    value={gelatoMarkupVal}
                    onChange={(e) => setGelatoMarkupVal(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-gray-200 dark:border-stone-700 rounded-xl font-bold font-mono disabled:opacity-40"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            {/* Price Rounding Setting */}
            <div className="pt-2 border-t border-gray-100 dark:border-stone-800">
              <label className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-stone-850 hover:bg-gray-100 transition cursor-pointer">
                <input
                  type="checkbox"
                  checked={roundTo99}
                  onChange={(e) => setRoundTo99(e.target.checked)}
                  className="mt-1 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                />
                <div>
                  <span className="font-extrabold text-xs text-gray-900 dark:text-stone-100">
                    Round Final Prices to .99 Cents
                  </span>
                  <p className="text-[11px] text-gray-500 dark:text-stone-400 font-medium">
                    When enabled, prices calculated with markups are smoothly rounded to end in .99 (e.g. $24.12 becomes $24.99).
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Category Default Fallback Prices */}
          <div className="bg-white dark:bg-stone-900 p-6 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-5">
            <div className="border-b border-gray-100 dark:border-stone-800 pb-3">
              <h3 className="font-extrabold text-gray-900 dark:text-stone-100 text-base">
                Default Base Prices by Item Category
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">
                Used as the standard baseline when an item does not have a live provider price:
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {Object.entries(categoryDefaults).map(([cat, price]) => (
                <div key={cat} className="p-3 bg-gray-50 dark:bg-stone-850 rounded-2xl border border-gray-200 dark:border-stone-700 space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-stone-400 block truncate">
                    {cat}
                  </span>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-gray-400 text-xs">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1.00"
                      value={price}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setCategoryDefaults(prev => ({ ...prev, [cat]: val }));
                      }}
                      className="w-full pl-6 pr-2 py-1.5 bg-white dark:bg-stone-800 border border-gray-300 dark:border-stone-650 rounded-xl font-bold font-mono text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Custom Overrides List (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-stone-900 p-6 rounded-[32px] border border-gray-100 dark:border-stone-800 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-stone-800 pb-3">
              <div>
                <h3 className="font-extrabold text-gray-900 dark:text-stone-100 text-base">
                  Custom Item Price Overrides
                </h3>
                <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">
                  {overriddenProductIds.length} items have customized pricing
                </p>
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 px-2.5 py-1 rounded-full">
                Active Overrides
              </span>
            </div>

            {overriddenProductIds.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400 dark:text-stone-500 space-y-2">
                <Tag size={24} className="mx-auto text-gray-300 dark:text-stone-600" />
                <p className="font-semibold">All products currently follow live provider pricing.</p>
                <p className="text-[11px]">
                  Click "Adjust Price" on any product in the Items Synced list below to set a custom selling price!
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {overriddenProductIds.map(id => {
                  const override = pricingConfig.productOverrides[id];
                  const prod = products.find(p => String(p.id) === id);
                  const title = prod?.name || `Product #${id}`;
                  const customP = override.price ? Number(override.price).toFixed(2) : '—';
                  const baseP = override.providerBasePrice ? Number(override.providerBasePrice).toFixed(2) : '—';

                  return (
                    <div
                      key={id}
                      className="p-3.5 rounded-2xl bg-gray-50 dark:bg-stone-850 border border-gray-200 dark:border-stone-700 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-mono font-bold text-gray-400">ID: {id}</span>
                          <span className="text-[9px] font-black uppercase text-purple-600 bg-purple-100/60 dark:bg-purple-900/40 px-1.5 py-0.2 rounded">
                            Custom
                          </span>
                        </div>
                        <h4 className="font-extrabold text-gray-900 dark:text-stone-100 truncate mt-0.5">
                          {title}
                        </h4>
                        <div className="text-[10px] text-gray-500 dark:text-stone-400 font-mono mt-0.5">
                          Provider: ${baseP} → <strong className="text-purple-600 font-bold">${customP}</strong>
                        </div>
                      </div>

                      {prod && onOpenItemPricing && (
                        <button
                          type="button"
                          onClick={() => onOpenItemPricing(prod)}
                          className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 font-bold text-xs transition cursor-pointer shrink-0"
                        >
                          Edit Price
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </form>
  );
}
