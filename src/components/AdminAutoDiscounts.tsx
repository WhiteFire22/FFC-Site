import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  PlusCircle, 
  Pause, 
  Play, 
  CheckCircle2, 
  AlertCircle, 
  Tag, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  Zap, 
  Percent, 
  DollarSign, 
  Truck, 
  Layers, 
  Users, 
  ShieldCheck, 
  RotateCcw,
  ToggleLeft,
  ToggleRight,
  Globe,
  Target,
  Package,
  Search,
  CheckSquare,
  Square
} from 'lucide-react';
import { 
  StoreWideAutoDiscount, 
  DEFAULT_STOREWIDE_AUTO_DISCOUNTS,
  loadStoreWideAutoDiscounts, 
  saveStoreWideAutoDiscounts,
  toggleStoreWideAutoDiscount,
  toggleStoreWideAutoDiscountStacking,
  setAllStoreWideAutoDiscountsActive
} from '../lib/autoDiscounts';
import { cn } from '../lib/utils';

interface AdminAutoDiscountsProps {
  onNotify?: (msg: string, type: 'success' | 'error') => void;
  availableProducts?: any[];
}

export default function AdminAutoDiscounts({ onNotify, availableProducts = [] }: AdminAutoDiscountsProps) {
  const [discounts, setDiscounts] = useState<StoreWideAutoDiscount[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingDiscount, setEditingDiscount] = useState<StoreWideAutoDiscount | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formBadgeText, setFormBadgeText] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDiscountType, setFormDiscountType] = useState<'percent' | 'flat'>('percent');
  const [formDiscountValue, setFormDiscountValue] = useState<number>(15);
  const [formMinSubtotal, setFormMinSubtotal] = useState<number>(0);
  const [formMinItemCount, setFormMinItemCount] = useState<number>(1);
  const [formRequiredCategory, setFormRequiredCategory] = useState<string>('all');
  const [formRequireGuildMember, setFormRequireGuildMember] = useState<boolean>(false);
  const [formFreeShipping, setFormFreeShipping] = useState<boolean>(false);
  const [formFirstTimeOnly, setFormFirstTimeOnly] = useState<boolean>(false);
  const [formAllowStacking, setFormAllowStacking] = useState<boolean>(false); // Defaults to false (Non-Stackable)
  const [formIsActive, setFormIsActive] = useState<boolean>(false); // Defaults to Inactive!
  const [formTargetType, setFormTargetType] = useState<'all' | 'single' | 'group'>('all');
  const [formTargetProductIds, setFormTargetProductIds] = useState<(string | number)[]>([]);
  const [formProductSearch, setFormProductSearch] = useState('');

  const [saving, setSaving] = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');

  const fetchDiscounts = async () => {
    setLoading(true);
    try {
      const data = await loadStoreWideAutoDiscounts();
      setDiscounts(data);
    } catch (err) {
      console.error("Error loading auto discounts:", err);
      setActionError("Failed to load auto discounts from cloud registry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscounts();

    const handleUpdate = () => {
      fetchDiscounts();
    };

    window.addEventListener('fantasyforge_auto_discounts_updated', handleUpdate);
    return () => {
      window.removeEventListener('fantasyforge_auto_discounts_updated', handleUpdate);
    };
  }, []);

  const showNotification = (text: string, isErr = false) => {
    if (isErr) {
      setActionError(text);
      setActionSuccess('');
    } else {
      setActionSuccess(text);
      setActionError('');
    }
    setTimeout(() => {
      setActionSuccess('');
      setActionError('');
    }, 4500);
  };

  const handleToggleActive = async (discount: StoreWideAutoDiscount) => {
    const nextState = !discount.isActive;
    try {
      const updated = await toggleStoreWideAutoDiscount(discount.id, nextState);
      setDiscounts(updated);
      showNotification(
        nextState 
          ? `Activated "${discount.name}". It is now automatically evaluated at checkout.` 
          : `Deactivated "${discount.name}". It will not apply unless turned on.`
      );
    } catch (err) {
      console.error("Error toggling auto discount:", err);
      showNotification("Failed to update auto discount status.", true);
    }
  };

  const handleToggleStacking = async (discount: StoreWideAutoDiscount) => {
    const nextStacking = !discount.allowStacking;
    try {
      const updated = await toggleStoreWideAutoDiscountStacking(discount.id, nextStacking);
      setDiscounts(updated);
      showNotification(
        nextStacking
          ? `"${discount.name}" is now Stackable — it can combine with other promotions at checkout.`
          : `"${discount.name}" is now Non-Stackable — it will not stack on top of other promotions (Customer Tag discounts still apply).`
      );
    } catch (err) {
      console.error("Error toggling auto discount stacking:", err);
      showNotification("Failed to update promotion stacking setting.", true);
    }
  };

  const handlePauseAll = async () => {
    setSaving(true);
    try {
      const updated = await setAllStoreWideAutoDiscountsActive(false);
      setDiscounts(updated);
      showNotification("All storewide auto discounts have been paused / deactivated. No auto discounts will apply at checkout.");
    } catch (err) {
      console.error("Error pausing all auto discounts:", err);
      showNotification("Failed to pause all auto discounts.", true);
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm("Restore the 5 standard Forge Auto Discount presets (Party Pack, 10% Flash Sale, $15 off $100+, Apparel Spree, and Free Shipping)? All will be loaded as Inactive (Paused) and Non-Stackable by default.")) {
      return;
    }
    setSaving(true);
    try {
      const defaultsInactive = DEFAULT_STOREWIDE_AUTO_DISCOUNTS.map(d => ({ ...d, isActive: false, allowStacking: false }));
      await saveStoreWideAutoDiscounts(defaultsInactive);
      setDiscounts(defaultsInactive);
      showNotification("Successfully restored default auto discount presets in Inactive (Paused) & Non-Stackable status.");
    } catch (err) {
      console.error("Error resetting defaults:", err);
      showNotification("Failed to restore presets.", true);
    } finally {
      setSaving(false);
    }
  };

  const openCreateModal = () => {
    setEditingDiscount(null);
    setFormName('');
    setFormBadgeText('');
    setFormDescription('');
    setFormDiscountType('percent');
    setFormDiscountValue(15);
    setFormMinSubtotal(0);
    setFormMinItemCount(1);
    setFormRequiredCategory('all');
    setFormRequireGuildMember(false);
    setFormFreeShipping(false);
    setFormFirstTimeOnly(false);
    setFormAllowStacking(false); // Defaults to Non-Stackable
    setFormIsActive(false); // CRITICAL: defaults to inactive
    setFormTargetType('all');
    setFormTargetProductIds([]);
    setFormProductSearch('');
    setIsFormOpen(true);
  };

  const openEditModal = (d: StoreWideAutoDiscount) => {
    setEditingDiscount(d);
    setFormName(d.name);
    setFormBadgeText(d.badgeText || '');
    setFormDescription(d.description);
    setFormDiscountType(d.discountType);
    setFormDiscountValue(d.discountValue);
    setFormMinSubtotal(d.minOrderSubtotal || 0);
    setFormMinItemCount(d.minItemCount || 1);
    setFormRequiredCategory(d.requiredCategory || 'all');
    setFormRequireGuildMember(Boolean(d.requireGuildMember));
    setFormFreeShipping(Boolean(d.freeShipping));
    setFormFirstTimeOnly(Boolean(d.firstTimeOnly));
    setFormAllowStacking(Boolean(d.allowStacking));
    setFormIsActive(Boolean(d.isActive));
    setFormTargetType(d.targetType || 'all');
    setFormTargetProductIds(d.targetProductIds || []);
    setFormProductSearch('');
    setIsFormOpen(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete the auto discount "${name}"?`)) {
      return;
    }
    try {
      const filtered = discounts.filter(d => d.id !== id);
      await saveStoreWideAutoDiscounts(filtered);
      setDiscounts(filtered);
      showNotification(`Deleted auto discount "${name}".`);
    } catch (err) {
      console.error("Error deleting auto discount:", err);
      showNotification("Failed to delete auto discount.", true);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      showNotification("Please provide a name for the auto discount.", true);
      return;
    }

    if (formTargetType === 'single' && formTargetProductIds.length === 0) {
      showNotification("Please select a single item for this promotion.", true);
      return;
    }

    if (formTargetType === 'group' && formTargetProductIds.length === 0) {
      showNotification("Please select at least 1 item for this group promotion.", true);
      return;
    }

    setSaving(true);
    try {
      const id = editingDiscount?.id || `auto-${Date.now()}`;
      const selectedProds = (availableProducts || []).filter((p: any) => formTargetProductIds.map(String).includes(String(p.id)));
      const targetProductNames = selectedProds.map((p: any) => p.name || `Item #${p.id}`);

      const updatedItem: StoreWideAutoDiscount = {
        id,
        name: formName.trim(),
        badgeText: formBadgeText.trim() || undefined,
        description: formDescription.trim(),
        discountType: formDiscountType,
        discountValue: Number(formDiscountValue) || 0,
        minOrderSubtotal: Number(formMinSubtotal) || 0,
        minItemCount: Math.max(1, Number(formMinItemCount) || 1),
        requiredCategory: formRequiredCategory,
        requireGuildMember: Boolean(formRequireGuildMember),
        freeShipping: Boolean(formFreeShipping),
        firstTimeOnly: Boolean(formFirstTimeOnly),
        allowStacking: Boolean(formAllowStacking),
        isActive: Boolean(formIsActive),
        targetType: formTargetType,
        targetProductIds: formTargetType === 'all' ? [] : formTargetProductIds,
        targetProductNames: formTargetType === 'all' ? [] : targetProductNames,
        createdAt: editingDiscount?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      let nextList: StoreWideAutoDiscount[];
      if (editingDiscount) {
        nextList = discounts.map(d => d.id === id ? updatedItem : d);
      } else {
        nextList = [updatedItem, ...discounts];
      }

      await saveStoreWideAutoDiscounts(nextList);
      setDiscounts(nextList);
      setIsFormOpen(false);
      showNotification(
        editingDiscount
          ? `Updated auto discount "${updatedItem.name}" (${updatedItem.allowStacking ? 'Stackable' : 'Non-Stackable'}).`
          : `Forged new auto discount "${updatedItem.name}" as ${updatedItem.isActive ? 'Active' : 'Inactive (Paused)'} (${updatedItem.allowStacking ? 'Stackable' : 'Non-Stackable'}).`
      );
    } catch (err) {
      console.error("Error saving auto discount:", err);
      showNotification("Failed to save auto discount.", true);
    } finally {
      setSaving(false);
    }
  };

  const activeCount = discounts.filter(d => d.isActive).length;
  const inactiveCount = discounts.filter(d => !d.isActive).length;

  const filteredDiscounts = discounts.filter(d => {
    if (filter === 'active') return d.isActive;
    if (filter === 'inactive') return !d.isActive;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Control Deck */}
      <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 p-6 md:p-8 rounded-[28px] text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 opacity-10 pointer-events-none">
          <Zap size={260} />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
              <Zap size={12} className="text-amber-300" />
              <span>Automatic Promotions Engine</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              Store-Wide Auto Discounts
            </h2>
            <p className="text-white/85 text-xs md:text-sm font-medium leading-relaxed">
              These promotions apply automatically at checkout when qualifying criteria are met—no promo code required.
              By default, all auto discounts stay paused until you explicitly activate them.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0">
            <button
              type="button"
              onClick={handlePauseAll}
              disabled={saving || activeCount === 0}
              className="px-4 py-2.5 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Deactivate all auto discounts storewide"
            >
              <Pause size={13} />
              <span>Pause All ({activeCount} Active)</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2.5 rounded-xl bg-white text-stone-900 hover:bg-stone-100 text-xs font-black flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
            >
              <PlusCircle size={14} className="text-amber-600" />
              <span>Forge Auto Discount</span>
            </button>

            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={saving}
              className="px-3 py-2.5 rounded-xl bg-black/25 hover:bg-black/35 text-white/90 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Restore standard Forge auto-discount presets"
            >
              <RotateCcw size={12} />
              <span>Presets</span>
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {actionError && (
        <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs px-4 py-3 rounded-2xl font-bold flex items-center gap-2 animate-fadeIn">
          <AlertCircle size={15} className="shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs px-4 py-3 rounded-2xl font-bold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Promotion Stacking Policy Banner */}
      <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
            <ShieldCheck size={18} />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                Non-Stacking Promotion Policy Active
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                Customer Tag Discounts Always Apply
              </span>
            </div>
            <p className="text-[11px] text-stone-600 dark:text-stone-300 leading-relaxed">
              By default, promotions <strong>do not stack</strong> on top of each other (only the highest-saving non-stackable promotion applies). You can explicitly enable <strong>Allow Stacking</strong> when creating or editing any promotion. Customer Tag discounts (e.g., <em>Friends &amp; Family</em>, <em>VIP Blacksmith</em>, <em>Guild Staff</em>) are exempt and always apply.
            </p>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Live Status Summary */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-4 rounded-2xl border border-gray-100 dark:border-stone-800 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
              filter === 'all'
                ? "bg-amber-500 text-white shadow-xs"
                : "bg-gray-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-gray-200 dark:hover:bg-stone-700"
            )}
          >
            All Auto Discounts ({discounts.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              filter === 'active'
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-gray-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-gray-200 dark:hover:bg-stone-700"
            )}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" />
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('inactive')}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
              filter === 'inactive'
                ? "bg-stone-700 text-white shadow-xs"
                : "bg-gray-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-gray-200 dark:hover:bg-stone-700"
            )}
          >
            <span className="w-2 h-2 rounded-full bg-stone-400 inline-block" />
            Paused ({inactiveCount})
          </button>
        </div>

        <div className="text-xs text-stone-500 dark:text-stone-400 font-medium flex items-center gap-1.5">
          {activeCount > 0 ? (
            <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
              <CheckCircle2 size={13} />
              {activeCount} auto discount{activeCount > 1 ? 's are' : ' is'} currently active in the checkout!
            </span>
          ) : (
            <span className="text-stone-400 flex items-center gap-1">
              <Pause size={13} />
              All auto discounts are currently deactivated (0 active).
            </span>
          )}
        </div>
      </div>

      {/* Auto Discounts Grid */}
      {loading ? (
        <div className="py-20 text-center text-xs font-semibold text-stone-400">
          Loading storewide auto discounts...
        </div>
      ) : filteredDiscounts.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border-2 border-dashed border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/50">
          <Zap size={36} className="mx-auto text-stone-400 mb-3 opacity-50" />
          <h3 className="text-sm font-bold text-stone-800 dark:text-stone-200">No auto discounts found</h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-sm mx-auto">
            {filter === 'active' 
              ? "No auto discounts are currently active. Turn one on or forge a new one to enable automatic discounts."
              : "No auto discounts matching this filter."}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle size={14} />
            <span>Forge New Auto Discount</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDiscounts.map((discount) => {
            const isPercent = discount.discountType === 'percent';
            return (
              <div
                key={discount.id}
                className={cn(
                  "p-5 rounded-2xl border transition-all relative flex flex-col justify-between gap-4",
                  discount.isActive
                    ? "bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800 shadow-xs"
                    : "bg-white dark:bg-stone-900 border-gray-200 dark:border-stone-800 opacity-90"
                )}
              >
                <div>
                  {/* Top Row: Title, Badge, and Status Toggle */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-extrabold text-sm text-stone-900 dark:text-stone-100">
                          {discount.name}
                        </h3>
                        {discount.badgeText && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            {discount.badgeText}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-2 leading-relaxed">
                        {discount.description}
                      </p>
                    </div>

                    {/* Active/Inactive Toggle Button */}
                    <button
                      type="button"
                      onClick={() => handleToggleActive(discount)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shrink-0 border",
                        discount.isActive
                          ? "bg-emerald-600 text-white border-emerald-700 shadow-xs hover:bg-emerald-700"
                          : "bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border-stone-300 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700"
                      )}
                      title={discount.isActive ? "Click to deactivate this auto discount" : "Click to activate this auto discount"}
                    >
                      {discount.isActive ? (
                        <>
                          <ToggleRight size={16} className="text-emerald-200" />
                          <span>Active</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft size={16} className="text-stone-400" />
                          <span>Paused</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Benefit & Qualification Pills */}
                  <div className="mt-4 pt-3 border-t border-gray-100 dark:border-stone-800/80 flex flex-wrap items-center gap-1.5 text-[11px]">
                    {/* Discount Value */}
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-extrabold flex items-center gap-1 border border-amber-200 dark:border-amber-800">
                      {isPercent ? <Percent size={12} /> : <DollarSign size={12} />}
                      <span>
                        {isPercent ? `${discount.discountValue}% OFF` : `$${discount.discountValue.toFixed(2)} OFF`}
                      </span>
                    </span>

                    {/* Promotion Target Scope Badge */}
                    {discount.targetType === 'single' ? (
                      <span className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 font-bold flex items-center gap-1 border border-orange-200 dark:border-orange-800">
                        <Target size={11} />
                        <span>🎯 Single Item: {discount.targetProductNames?.[0] || '1 Item'}</span>
                      </span>
                    ) : discount.targetType === 'group' ? (
                      <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-bold flex items-center gap-1 border border-purple-200 dark:border-purple-800">
                        <Package size={11} />
                        <span>📦 Group Promo ({discount.targetProductIds?.length || 0} items)</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-bold flex items-center gap-1 border border-teal-200 dark:border-teal-800">
                        <Globe size={11} />
                        <span>🌐 Store-Wide</span>
                      </span>
                    )}

                    {/* Min Items */}
                    {discount.minItemCount && discount.minItemCount > 1 && (
                      <span className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold flex items-center gap-1">
                        <Layers size={11} className="text-stone-400" />
                        <span>Min {discount.minItemCount} Items</span>
                      </span>
                    )}

                    {/* Min Spend */}
                    {discount.minOrderSubtotal && discount.minOrderSubtotal > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold flex items-center gap-1">
                        <DollarSign size={11} className="text-stone-400" />
                        <span>Min ${discount.minOrderSubtotal} Spend</span>
                      </span>
                    )}

                    {/* Category */}
                    {discount.requiredCategory && discount.requiredCategory !== 'all' && (
                      <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-semibold flex items-center gap-1 border border-purple-200 dark:border-purple-800">
                        <Tag size={11} />
                        <span className="capitalize">{discount.requiredCategory}</span>
                      </span>
                    )}

                    {/* Free Shipping */}
                    {discount.freeShipping && (
                      <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold flex items-center gap-1 border border-blue-200 dark:border-blue-800">
                        <Truck size={11} />
                        <span>Free Shipping Included</span>
                      </span>
                    )}

                    {/* Guild Member */}
                    {discount.requireGuildMember && (
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold flex items-center gap-1">
                        <Users size={11} />
                        <span>Guild Members Only</span>
                      </span>
                    )}

                    {/* First Time */}
                    {discount.firstTimeOnly && (
                      <span className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-semibold flex items-center gap-1">
                        <Sparkles size={11} />
                        <span>First Order Only</span>
                      </span>
                    )}

                    {/* Stacking Status Badge */}
                    {discount.allowStacking ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1 border border-emerald-200 dark:border-emerald-800">
                        <Layers size={11} />
                        <span>🔗 Stackable Promo</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 font-bold flex items-center gap-1 border border-stone-200 dark:border-stone-700">
                        <ShieldCheck size={11} />
                        <span>🔒 Non-Stackable</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-stone-800/80">
                  <span className="text-[10px] text-stone-400">
                    ID: <code className="font-mono text-[9px]">{discount.id}</code>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleStacking(discount)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border flex items-center gap-1",
                        discount.allowStacking
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
                          : "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-700 hover:bg-stone-200"
                      )}
                      title={discount.allowStacking ? "Click to make Non-Stackable" : "Click to allow stacking with other promotions"}
                    >
                      <Layers size={11} />
                      <span>{discount.allowStacking ? 'Stackable' : 'No Stack'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(discount)}
                      className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-all cursor-pointer"
                      title="Edit Auto Discount"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(discount.id, discount.name)}
                      className="p-1.5 text-stone-400 hover:text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-all cursor-pointer"
                      title="Delete Auto Discount"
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

      {/* Modal / Dialog for Forging or Editing Auto Discount */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-stone-900 w-full max-w-xl rounded-3xl p-6 md:p-8 border border-stone-200 dark:border-stone-800 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Zap size={18} className="text-amber-500" />
                <h3 className="font-black text-base text-stone-900 dark:text-stone-100">
                  {editingDiscount ? 'Edit Storewide Auto Discount' : 'Forge Storewide Auto Discount'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-all cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 text-xs font-sans">
              {/* Name and Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Promotion Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Party Pack Bundle (15% Off 3+ Items)"
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Tag / Badge
                  </label>
                  <input
                    type="text"
                    value={formBadgeText}
                    onChange={(e) => setFormBadgeText(e.target.value)}
                    placeholder="e.g. Party Pack"
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Customer-Facing Description
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="e.g. Automatic 15% discount applied across all merchandise when purchasing 3 or more adventure items"
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100 resize-none"
                />
              </div>

              {/* Discount Type & Value */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Discount Type
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setFormDiscountType('percent')}
                      className={cn(
                        "py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                        formDiscountType === 'percent'
                          ? "bg-white dark:bg-stone-700 text-amber-600 dark:text-amber-400 shadow-xs"
                          : "text-stone-500 hover:text-stone-900"
                      )}
                    >
                      % Percentage
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormDiscountType('flat')}
                      className={cn(
                        "py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                        formDiscountType === 'flat'
                          ? "bg-white dark:bg-stone-700 text-amber-600 dark:text-amber-400 shadow-xs"
                          : "text-stone-500 hover:text-stone-900"
                      )}
                    >
                      $ Flat Dollar
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    {formDiscountType === 'percent' ? 'Discount Percentage (%)' : 'Deduction Amount ($)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={formDiscountType === 'percent' ? 100 : 1000}
                    step={formDiscountType === 'percent' ? 1 : 0.5}
                    value={formDiscountValue}
                    onChange={(e) => setFormDiscountValue(Number(e.target.value))}
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Conditions: Min Subtotal & Min Items */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Min Merchandise Spend ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formMinSubtotal}
                    onChange={(e) => setFormMinSubtotal(Number(e.target.value))}
                    placeholder="0 for no minimum"
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Min Item Count in Cart
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={formMinItemCount}
                    onChange={(e) => setFormMinItemCount(Number(e.target.value))}
                    placeholder="e.g. 3 for party pack"
                    className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Target Category */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Target Product Category
                </label>
                <select
                  value={formRequiredCategory}
                  onChange={(e) => setFormRequiredCategory(e.target.value)}
                  className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                >
                  <option value="all">Entire Store (All Categories)</option>
                  <option value="apparel">Apparel & Garments Only</option>
                  <option value="accessories">Accessories Only</option>
                  <option value="drinkware">Drinkware & Mugs Only</option>
                  <option value="gear">Quest Gear Only</option>
                </select>
              </div>

              {/* Promotion Target Scope & Item Targeting */}
              <div className="space-y-2.5 p-3.5 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-700">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                    Promotion Target Scope
                  </label>
                  <span className="text-[9px] font-medium text-amber-600 dark:text-amber-400">
                    {formTargetType === 'all' ? 'Store-Wide Promotion' : formTargetType === 'single' ? 'Specific Item Promo' : 'Curated Group Promo'}
                  </span>
                </div>

                {/* 3 Scope Buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormTargetType('all');
                      setFormTargetProductIds([]);
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center p-2 rounded-xl border text-center transition cursor-pointer gap-1",
                      formTargetType === 'all'
                        ? "bg-amber-500/10 border-amber-500 text-amber-600 dark:text-amber-400 font-bold ring-1 ring-amber-500"
                        : "bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:border-stone-300"
                    )}
                  >
                    <Globe size={16} />
                    <span className="text-[10px] font-bold leading-tight">All Products</span>
                    <span className="text-[8px] opacity-75">Entire Catalog</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormTargetType('single');
                      if (formTargetProductIds.length > 1) {
                        setFormTargetProductIds(formTargetProductIds.slice(0, 1));
                      }
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center p-2 rounded-xl border text-center transition cursor-pointer gap-1",
                      formTargetType === 'single'
                        ? "bg-orange-500/10 border-orange-500 text-orange-600 dark:text-orange-400 font-bold ring-1 ring-orange-500"
                        : "bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:border-stone-300"
                    )}
                  >
                    <Target size={16} />
                    <span className="text-[10px] font-bold leading-tight">Single Item</span>
                    <span className="text-[8px] opacity-75">1 Specific Product</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormTargetType('group')}
                    className={cn(
                      "flex flex-col items-center justify-center p-2 rounded-xl border text-center transition cursor-pointer gap-1",
                      formTargetType === 'group'
                        ? "bg-purple-500/10 border-purple-500 text-purple-600 dark:text-purple-400 font-bold ring-1 ring-purple-500"
                        : "bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:border-stone-300"
                    )}
                  >
                    <Package size={16} />
                    <span className="text-[10px] font-bold leading-tight">Group of Items</span>
                    <span className="text-[8px] opacity-75">Curated Bundle</span>
                  </button>
                </div>

                {/* Single Item Picker */}
                {formTargetType === 'single' && (
                  <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-700">
                    <div className="relative">
                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        value={formProductSearch}
                        onChange={(e) => setFormProductSearch(e.target.value)}
                        placeholder="Search product by title or ID..."
                        className="w-full pl-7 pr-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                      />
                    </div>

                    {formTargetProductIds.length > 0 && (
                      <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1">
                        <CheckCircle2 size={12} />
                        Selected item: {availableProducts.find((p: any) => String(p.id) === String(formTargetProductIds[0]))?.name || `Product #${formTargetProductIds[0]}`}
                      </div>
                    )}

                    <div className="max-h-40 overflow-y-auto space-y-1 border border-stone-200 dark:border-stone-700 rounded-lg p-1 bg-white dark:bg-stone-900">
                      {availableProducts
                        .filter((p: any) => {
                          if (!formProductSearch.trim()) return true;
                          const q = formProductSearch.toLowerCase();
                          return (p.name || '').toLowerCase().includes(q) || String(p.id).includes(q);
                        })
                        .map((p: any) => {
                          const isSelected = formTargetProductIds.map(String).includes(String(p.id));
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setFormTargetProductIds([p.id])}
                              className={cn(
                                "w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition cursor-pointer border text-xs",
                                isSelected
                                  ? "bg-amber-50 dark:bg-amber-950/60 border-amber-400 dark:border-amber-600 font-bold"
                                  : "bg-white dark:bg-stone-850 border-transparent hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300"
                              )}
                            >
                              <img
                                src={p.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=120'}
                                alt={p.name}
                                className="w-7 h-7 rounded object-cover shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="text-[11px] truncate leading-tight">{p.name}</div>
                                <div className="text-[9px] text-stone-400 font-mono">#{p.id} • {p.category || 'Gear'}</div>
                              </div>
                              <div className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded", isSelected ? "bg-amber-500 text-white" : "text-stone-400")}>
                                {isSelected ? 'Selected' : 'Pick'}
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Group of Items Picker */}
                {formTargetType === 'group' && (
                  <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-700">
                    {/* Quick Category Chips */}
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const apparelIds = availableProducts
                            .filter((p: any) => (p.category || '').toLowerCase().includes('apparel') || (p.name || '').toLowerCase().includes('tee') || (p.name || '').toLowerCase().includes('shirt') || (p.name || '').toLowerCase().includes('hoodie'))
                            .map((p: any) => p.id);
                          setFormTargetProductIds(Array.from(new Set([...formTargetProductIds, ...apparelIds])));
                        }}
                        className="px-2 py-0.5 text-[8.5px] font-bold rounded-md bg-stone-100 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition cursor-pointer"
                      >
                        + All Apparel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const drinkwareIds = availableProducts
                            .filter((p: any) => (p.category || '').toLowerCase().includes('drink') || (p.name || '').toLowerCase().includes('mug') || (p.name || '').toLowerCase().includes('stein'))
                            .map((p: any) => p.id);
                          setFormTargetProductIds(Array.from(new Set([...formTargetProductIds, ...drinkwareIds])));
                        }}
                        className="px-2 py-0.5 text-[8.5px] font-bold rounded-md bg-stone-100 dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition cursor-pointer"
                      >
                        + All Drinkware
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormTargetProductIds([])}
                        className="px-2 py-0.5 text-[8.5px] font-bold rounded-md bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition cursor-pointer ml-auto"
                      >
                        Clear
                      </button>
                    </div>

                    <div className="relative">
                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        value={formProductSearch}
                        onChange={(e) => setFormProductSearch(e.target.value)}
                        placeholder="Filter products to add to group..."
                        className="w-full pl-7 pr-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold focus:outline-none focus:border-amber-500 text-stone-900 dark:text-stone-100"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[9px] font-mono px-2 py-1 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 rounded-lg border border-purple-200 dark:border-purple-800">
                      <span className="font-bold flex items-center gap-1">
                        <Package size={10} />
                        <span>{formTargetProductIds.length} item(s) selected for Group Promo</span>
                      </span>
                      {formTargetProductIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setFormTargetProductIds([])}
                          className="hover:underline text-red-500 font-bold"
                        >
                          Deselect All
                        </button>
                      )}
                    </div>

                    <div className="max-h-44 overflow-y-auto space-y-1 border border-stone-200 dark:border-stone-700 rounded-lg p-1 bg-white dark:bg-stone-900">
                      {availableProducts
                        .filter((p: any) => {
                          if (!formProductSearch.trim()) return true;
                          const q = formProductSearch.toLowerCase();
                          return (p.name || '').toLowerCase().includes(q) || String(p.id).includes(q);
                        })
                        .map((p: any) => {
                          const isSelected = formTargetProductIds.map(String).includes(String(p.id));
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setFormTargetProductIds(formTargetProductIds.filter((id) => String(id) !== String(p.id)));
                                } else {
                                  setFormTargetProductIds([...formTargetProductIds, p.id]);
                                }
                              }}
                              className={cn(
                                "w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition cursor-pointer border text-xs",
                                isSelected
                                  ? "bg-purple-50/70 dark:bg-purple-950/50 border-purple-300 dark:border-purple-700 font-bold"
                                  : "bg-white dark:bg-stone-850 border-transparent hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300"
                              )}
                            >
                              <div className="shrink-0 text-stone-400">
                                {isSelected ? (
                                  <CheckSquare size={14} className="text-purple-600 dark:text-purple-400" />
                                ) : (
                                  <Square size={14} />
                                )}
                              </div>
                              <img
                                src={p.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=120'}
                                alt={p.name}
                                className="w-7 h-7 rounded object-cover shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="text-[11px] truncate leading-tight">{p.name}</div>
                                <div className="text-[9px] text-stone-400 font-mono">#{p.id} • {p.category || 'Gear'}</div>
                              </div>
                              <div className="text-[9px] font-bold text-stone-400">
                                {isSelected ? 'Included' : '+ Add'}
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>

              {/* Perks & Requirements Toggles */}
              <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formFreeShipping}
                    onChange={(e) => setFormFreeShipping(e.target.checked)}
                    className="rounded text-amber-500 focus:ring-amber-400"
                  />
                  <span className="text-xs text-stone-700 dark:text-stone-300 font-semibold">
                    Grants Free Standard Shipping perk on qualifying orders
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRequireGuildMember}
                    onChange={(e) => setFormRequireGuildMember(e.target.checked)}
                    className="rounded text-amber-500 focus:ring-amber-400"
                  />
                  <span className="text-xs text-stone-700 dark:text-stone-300 font-semibold">
                    Restricted to authenticated Guild Adventurers only
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formFirstTimeOnly}
                    onChange={(e) => setFormFirstTimeOnly(e.target.checked)}
                    className="rounded text-amber-500 focus:ring-amber-400"
                  />
                  <span className="text-xs text-stone-700 dark:text-stone-300 font-semibold">
                    Restricted to first-time customers only
                  </span>
                </label>
              </div>

              {/* Promotion Stacking Policy Toggle: Defaults to Non-Stackable */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70">
                <div className="pr-3">
                  <span className="text-xs font-extrabold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <Layers size={14} className="text-amber-600 dark:text-amber-400" />
                    <span>Allow Stacking with Other Promotions</span>
                  </span>
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 block mt-0.5 leading-snug">
                    By default, promotions do not stack on top of each other. Enable if this promotion is allowed to combine with other promotions. (Customer Tag discounts always apply regardless.)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormAllowStacking(!formAllowStacking)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-bold uppercase transition-all cursor-pointer border flex items-center gap-1.5 shrink-0",
                    formAllowStacking
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                      : "bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 border-stone-300 dark:border-stone-700"
                  )}
                >
                  {formAllowStacking ? (
                    <>
                      <ToggleRight size={16} />
                      <span>Stackable</span>
                    </>
                  ) : (
                    <>
                      <ToggleLeft size={16} />
                      <span>Non-Stackable</span>
                    </>
                  )}
                </button>
              </div>

              {/* Status Toggle: Defaults to Inactive */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                <div>
                  <span className="text-xs font-extrabold text-stone-900 dark:text-stone-100 block">
                    Initial Activation Status
                  </span>
                  <span className="text-[10px] text-stone-400 block">
                    Default is Paused (inactive) so no discounts run without explicit permission.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormIsActive(!formIsActive)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-bold uppercase transition-all cursor-pointer border flex items-center gap-1.5",
                    formIsActive
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                      : "bg-white dark:bg-stone-900 text-stone-500 border-stone-300 dark:border-stone-700"
                  )}
                >
                  {formIsActive ? (
                    <>
                      <ToggleRight size={16} />
                      <span>Active Now</span>
                    </>
                  ) : (
                    <>
                      <ToggleLeft size={16} />
                      <span>Start Paused</span>
                    </>
                  )}
                </button>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 font-semibold text-xs transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Check size={14} />
                  <span>{editingDiscount ? 'Save Changes' : 'Forge Auto Discount'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
