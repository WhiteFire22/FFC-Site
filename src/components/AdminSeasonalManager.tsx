import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Sparkles, Plus, Edit2, Trash2, Check, X, Save, Eye, EyeOff, 
  Calendar, Tag, Layers, Flame, Gift, ArrowRight, Image as ImageIcon,
  CheckCircle2, AlertCircle, Loader2, RefreshCw, Star, ShieldCheck,
  ToggleLeft, ToggleRight, Settings, Radio, Clock, HelpCircle,
  ShoppingBag, Search, Filter, CheckSquare, Square, DollarSign, Percent,
  Truck, PackageCheck, Zap, Info, Camera, Link2
} from 'lucide-react';
import { SeasonalTheme, ThemedProductItem, ThemedVaultConfig, ProductVariant, Product } from '../types';
import { compressImage } from '../utils/imageCompressor';
import { 
  getSeasonalThemes, getCachedSeasonalThemesSync, saveSeasonalTheme, deleteSeasonalTheme, 
  seedDefaultSeasonalThemes, DEFAULT_SEASONAL_THEMES,
  getThemedVaultConfig, saveThemedVaultConfig, DEFAULT_THEMED_VAULT_CONFIG,
  getOptimizedHighResImage, enrichThemedProductItem, applyItemPriceToVariants,
  getThemedItemAbsoluteUrl, getThemedItemPath
} from '../lib/seasonal';
import { HALLOWEEN_REAL_PRODUCTS } from '../lib/seasonalRealProducts';
import { getColorHex, getDistinctColors } from '../utils/variantUtils';
import { 
  getCustomProductImages, 
  saveCustomProductImages, 
  deleteCustomProductImages,
  getEffectiveProductThumbnail,
  fetchAllCustomProductImagesFromFirestore 
} from '../lib/productCustomImages';
import ProductImageManagerModal from './ProductImageManagerModal';
import { db, getAuthHeaders } from '../lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

interface AdminSeasonalManagerProps {
  availableProducts?: Product[];
}

export default function AdminSeasonalManager({ availableProducts = [] }: AdminSeasonalManagerProps) {
  const [themes, setThemes] = useState<SeasonalTheme[]>(() => getCachedSeasonalThemesSync());
  const [vaultConfig, setVaultConfig] = useState<ThemedVaultConfig>(DEFAULT_THEMED_VAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [editingTheme, setEditingTheme] = useState<SeasonalTheme | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [confirmingRestorePresets, setConfirmingRestorePresets] = useState<boolean>(false);
  const [importingProductIds, setImportingProductIds] = useState<Record<string, boolean>>({});

  // Refs prevent stale closures across concurrent async imports/edits and allow flushing on unmount
  const editingThemeRef = useRef<SeasonalTheme | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAutoSaveRef = useRef<boolean>(false);

  // Item Pricing Adjustment Modal State
  const [adjustingProduct, setAdjustingProduct] = useState<ThemedProductItem | null>(null);
  const [managingImageProduct, setManagingImageProduct] = useState<ThemedProductItem | null>(null);
  const [adjPrice, setAdjPrice] = useState<string>('');
  const [adjOrigPrice, setAdjOrigPrice] = useState<string>('');
  const [syncingAllItems, setSyncingAllItems] = useState(false);
  const [bulkDiscountInput, setBulkDiscountInput] = useState<string>('15');
  const [showBulkPriceBar, setShowBulkPriceBar] = useState(false);
  const [copiedItemUrlId, setCopiedItemUrlId] = useState<string | null>(null);

  // Printful, Gelato & Combinations Catalog Picker State
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(availableProducts);
  const [combinations, setCombinations] = useState<any[]>([]);
  const [loadingCombinations, setLoadingCombinations] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [catalogProviderFilter, setCatalogProviderFilter] = useState<'all' | 'printful' | 'gelato' | 'combinations'>('all');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('all');
  const [selectedCatalogProductIds, setSelectedCatalogProductIds] = useState<(string | number)[]>([]);
  const [batchHolidayBadge, setBatchHolidayBadge] = useState('🎃 Limited Drop');
  const [batchDiscountType, setBatchDiscountType] = useState<'none' | 'percent' | 'custom'>('none');
  const [batchDiscountPercent, setBatchDiscountPercent] = useState<number>(15);
  const [batchCustomPrice, setBatchCustomPrice] = useState<string>('24.99');
  const [batchEmberBonus, setBatchEmberBonus] = useState<number>(50);

  // New Themed Product Manual Form State inside theme editor
  const [newProdName, setNewProdName] = useState('');
  const [newProdSubtitle, setNewProdSubtitle] = useState('');
  const [newProdDescription, setNewProdDescription] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('24.99');
  const [newProdOrigPrice, setNewProdOrigPrice] = useState('29.99');
  const [newProdImage, setNewProdImage] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('Tees & Tops');
  const [newProdBadge, setNewProdBadge] = useState('🎃 Limited Drop');
  const [newProdEmberBonus, setNewProdEmberBonus] = useState(50);
  const [showAddProductForm, setShowAddProductForm] = useState(false);

  const fetchCombinations = async () => {
    setLoadingCombinations(true);
    try {
      const qSnap = await getDocs(collection(db, 'combinations'));
      const list = qSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCombinations(list);
      try { localStorage.setItem('forge_cached_combinations', JSON.stringify(list)); } catch (_) {}
    } catch (err) {
      console.warn("Could not fetch combinations in AdminSeasonalManager:", err);
      try {
        const cached = localStorage.getItem('forge_cached_combinations');
        if (cached) setCombinations(JSON.parse(cached));
      } catch (_) {}
    } finally {
      setLoadingCombinations(false);
    }
  };

  const fetchThemesAndConfig = async () => {
    setLoading(true);
    fetchAllCustomProductImagesFromFirestore().catch(() => {});
    try {
      const [themesData, configData] = await Promise.all([
        getSeasonalThemes(),
        getThemedVaultConfig()
      ]);
      setThemes(themesData);
      setVaultConfig(configData);
    } catch (err) {
      console.error("Failed to load themes and vault config:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCatalogProducts = async () => {
    setLoadingCatalog(true);
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = await res.json();
        if (data && data.result && Array.isArray(data.result)) {
          const rawProds: Product[] = data.result;
          setCatalogProducts(rawProds);

          // Enrich products with real variants and colors in background
          const enriched = await Promise.all(
            rawProds.map(async (p) => {
              const realMatch = HALLOWEEN_REAL_PRODUCTS.find(rp => 
                String(rp.printfulSyncProductId) === String(p.id) ||
                String(rp.id) === String(p.id) ||
                (rp.name && p.name && rp.name.toLowerCase().trim() === p.name.toLowerCase().trim())
              );
              if (realMatch && realMatch.variants && realMatch.variants.length > 0) {
                return { ...p, variants: realMatch.variants, price: realMatch.price, retail_price: realMatch.price };
              }
              try {
                const detRes = await fetch(`/api/products/${p.id}`, { headers: { 'Accept': 'application/json' } });
                if (detRes.ok) {
                  const detData = await detRes.json();
                  if (detData?.result?.sync_variants && Array.isArray(detData.result.sync_variants)) {
                    const variants = detData.result.sync_variants.map((v: any) => ({
                      id: v.id,
                      name: v.name,
                      size: v.size,
                      color: v.color,
                      color_code: v.color_code || getColorHex(v.color),
                      price: v.retail_price,
                      image_url: v.thumbnail_url
                    }));
                    return { ...p, variants };
                  }
                }
              } catch (_) {}
              return p;
            })
          );
          setCatalogProducts(enriched);
        }
      }
    } catch (err) {
      console.error("Failed to fetch POD catalog items:", err);
    } finally {
      setLoadingCatalog(false);
    }
  };

  useEffect(() => {
    fetchThemesAndConfig();
    fetchCombinations();

    const handleExternalUpdate = () => {
      if (!editingThemeRef.current) {
        getSeasonalThemes().then(latest => setThemes(latest)).catch(() => {});
        getThemedVaultConfig().then(cfg => setVaultConfig(cfg)).catch(() => {});
      }
    };
    window.addEventListener('seasonal-theme-updated', handleExternalUpdate);
    return () => {
      window.removeEventListener('seasonal-theme-updated', handleExternalUpdate);
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      if (pendingAutoSaveRef.current && editingThemeRef.current) {
        pendingAutoSaveRef.current = false;
        saveSeasonalTheme(editingThemeRef.current).then(res => {
          if (res.success) window.dispatchEvent(new Event('seasonal-theme-updated'));
        });
      }
    };
  }, []);

  useEffect(() => {
    if (availableProducts && availableProducts.length > 0) {
      setCatalogProducts(availableProducts);
    } else {
      fetchCatalogProducts();
    }
  }, [availableProducts]);

  // When opening edit on a theme, sync default holiday badge
  useEffect(() => {
    if (editingTheme) {
      setBatchHolidayBadge(editingTheme.badgeText || '🎃 Seasonal Special');
      setNewProdBadge(editingTheme.badgeText || '🎃 Seasonal Special');
    }
  }, [editingTheme?.id]);

  const showNotification = (type: 'success' | 'error', text: string) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const setEditingThemeSynced = useCallback((next: SeasonalTheme | null) => {
    editingThemeRef.current = next;
    setEditingTheme(next);
    if (!next) {
      setAutoSaveStatus('idle');
      setConfirmingDeleteId(null);
    }
  }, []);

  const upsertThemeInList = useCallback((updatedTheme: SeasonalTheme) => {
    setThemes(prev => {
      const exists = prev.some(t => t.id === updatedTheme.id);
      const next = exists
        ? prev.map(t => t.id === updatedTheme.id ? updatedTheme : t)
        : [...prev, updatedTheme];
      return next.sort((a, b) => (a.order || 99) - (b.order || 99));
    });
  }, []);

  const flushPendingAutoSave = useCallback(async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (pendingAutoSaveRef.current && editingThemeRef.current) {
      pendingAutoSaveRef.current = false;
      const snapshot = editingThemeRef.current;
      setAutoSaveStatus('saving');
      const res = await saveSeasonalTheme(snapshot);
      if (res.success) {
        setAutoSaveStatus('saved');
        window.dispatchEvent(new Event('seasonal-theme-updated'));
      } else {
        setAutoSaveStatus('error');
      }
    }
  }, []);

  const handleCloseEditor = async () => {
    await flushPendingAutoSave();
    setEditingThemeSynced(null);
  };

  // Always mutates against editingThemeRef.current so rapid or concurrent async clicks never overwrite each other
  const mutateAndPersistEditingTheme = async (
    mutator: (curr: SeasonalTheme) => SeasonalTheme,
    successMsg?: string
  ): Promise<boolean> => {
    const current = editingThemeRef.current;
    if (!current) return false;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    pendingAutoSaveRef.current = false;

    const updatedTheme = mutator(current);
    editingThemeRef.current = updatedTheme;
    setEditingTheme(updatedTheme);
    upsertThemeInList(updatedTheme);
    setAutoSaveStatus('saving');

    const res = await saveSeasonalTheme(updatedTheme);
    if (res.success) {
      setAutoSaveStatus('saved');
      window.dispatchEvent(new Event('seasonal-theme-updated'));
      if (successMsg) showNotification('success', successMsg);
      return true;
    } else {
      setAutoSaveStatus('error');
      showNotification('error', res.error || 'Failed to save changes to Themed Vault.');
      return false;
    }
  };

  // Updates draft fields immediately in state/ref and auto-saves to Firestore after 900ms of inactivity
  const updateEditingThemeDraft = (mutator: (curr: SeasonalTheme) => SeasonalTheme) => {
    const current = editingThemeRef.current;
    if (!current) return;
    const updatedTheme = mutator(current);
    editingThemeRef.current = updatedTheme;
    setEditingTheme(updatedTheme);
    upsertThemeInList(updatedTheme);
    pendingAutoSaveRef.current = true;
    setAutoSaveStatus('saving');

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(async () => {
      autoSaveTimerRef.current = null;
      const latest = editingThemeRef.current;
      if (!latest || !pendingAutoSaveRef.current) return;
      pendingAutoSaveRef.current = false;
      const res = await saveSeasonalTheme(latest);
      if (res.success) {
        if (!pendingAutoSaveRef.current) setAutoSaveStatus('saved');
        window.dispatchEvent(new Event('seasonal-theme-updated'));
      } else {
        setAutoSaveStatus('error');
      }
    }, 900);
  };

  const handleUpdateVaultConfig = async (newConfig: ThemedVaultConfig) => {
    setVaultConfig(newConfig);
    setSavingConfig(true);
    const res = await saveThemedVaultConfig(newConfig);
    setSavingConfig(false);
    if (res.success) {
      window.dispatchEvent(new Event('seasonal-theme-updated'));
      showNotification('success', 'Themed Vault display settings saved and updated live!');
    } else {
      showNotification('error', res.error || 'Failed to save Vault settings.');
    }
  };

  const handleToggleActive = async (theme: SeasonalTheme) => {
    const updated = { ...theme, isActive: !theme.isActive };
    upsertThemeInList(updated);
    const res = await saveSeasonalTheme(updated);
    if (res.success) {
      window.dispatchEvent(new Event('seasonal-theme-updated'));
      showNotification('success', `Theme "${theme.name}" ${updated.isActive ? 'activated' : 'deactivated'}.`);
    } else {
      showNotification('error', res.error || 'Failed to update theme status.');
    }
  };

  const handleSetActiveUpcoming = async (theme: SeasonalTheme) => {
    // Set this theme as both the featured theme and the active upcoming holiday in vault config
    const changedThemes: SeasonalTheme[] = [];
    const updatedThemes = themes.map(t => {
      const nextFeatured = t.id === theme.id;
      const nextActive = t.id === theme.id ? true : t.isActive;
      const nextTheme = {
        ...t,
        isFeatured: nextFeatured,
        isActive: nextActive
      };
      if (t.isFeatured !== nextFeatured || t.isActive !== nextActive) {
        changedThemes.push(nextTheme);
      }
      return nextTheme;
    });
    setThemes(updatedThemes);

    const updatedConfig: ThemedVaultConfig = {
      ...vaultConfig,
      activeHolidayId: theme.id,
      isEnabled: true
    };
    setVaultConfig(updatedConfig);

    for (const t of changedThemes) {
      await saveSeasonalTheme(t);
    }
    await saveThemedVaultConfig(updatedConfig);
    window.dispatchEvent(new Event('seasonal-theme-updated'));
    showNotification('success', `"${theme.name}" is now the designated active upcoming holiday on your storefront!`);
  };

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    const latest = editingThemeRef.current;
    if (!latest) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    pendingAutoSaveRef.current = false;

    setSaving(true);
    setAutoSaveStatus('saving');
    const res = await saveSeasonalTheme(latest);
    setSaving(false);

    if (res.success) {
      upsertThemeInList(latest);
      setAutoSaveStatus('saved');
      window.dispatchEvent(new Event('seasonal-theme-updated'));
      showNotification('success', `Saved theme "${latest.name}" successfully!`);
      setEditingThemeSynced(null);
    } else {
      setAutoSaveStatus('error');
      showNotification('error', res.error || 'Failed to save theme.');
    }
  };

  const handleCreateNewTheme = () => {
    const newId = `theme-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const newTheme: SeasonalTheme = {
      id: newId,
      name: 'New Seasonal Collection',
      category: 'holiday',
      tagline: 'Limited holiday exclusive gear and accessories',
      description: 'Special seasonal drops crafted for this festive season.',
      bannerImageUrl: 'https://images.unsplash.com/photo-1508361001413-7a9dca21d08a?w=1600',
      accentColor: '#EA580C',
      badgeText: '✨ Special Drop',
      discountCode: 'FESTIVE15',
      discountPercent: 15,
      showEventPromo: true,
      isActive: true,
      isFeatured: false,
      exclusiveOnly: true,
      startDate: today,
      endDate: thirtyDaysLater,
      order: themes.length + 1,
      standaloneProducts: []
    };
    setEditingThemeSynced(newTheme);
  };

  const handleDeleteTheme = async (themeId: string) => {
    if (confirmingDeleteId !== themeId) {
      setConfirmingDeleteId(themeId);
      return;
    }
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    pendingAutoSaveRef.current = false;
    setConfirmingDeleteId(null);

    const res = await deleteSeasonalTheme(themeId);
    if (res.success) {
      setThemes(prev => prev.filter(t => t.id !== themeId));
      if (editingThemeRef.current?.id === themeId) setEditingThemeSynced(null);
      window.dispatchEvent(new Event('seasonal-theme-updated'));
      showNotification('success', 'Seasonal theme deleted.');
    } else {
      showNotification('error', res.error || 'Failed to delete theme.');
    }
  };

  const handleResetDefaults = async () => {
    if (!confirmingRestorePresets) {
      setConfirmingRestorePresets(true);
      return;
    }
    setConfirmingRestorePresets(false);
    setLoading(true);
    // Non-destructive: ONLY restores missing holiday presets and NEVER overwrites customized collections
    const { added, skipped } = await seedDefaultSeasonalThemes({ overwriteExisting: false });
    await fetchThemesAndConfig();
    window.dispatchEvent(new Event('seasonal-theme-updated'));
    setLoading(false);
    if (added > 0) {
      showNotification('success', `Restored ${added} missing holiday preset${added === 1 ? '' : 's'}. Kept ${skipped} existing collection${skipped === 1 ? '' : 's'} untouched.`);
    } else {
      showNotification('success', 'All default holiday presets already exist — your customized collections were kept untouched.');
    }
  };

  const handleAddStandaloneProduct = async () => {
    const current = editingThemeRef.current;
    if (!current || !newProdName.trim() || !newProdImage.trim()) {
      showNotification('error', 'Please provide at least a Product Title and Image URL.');
      return;
    }

    const newItemId = `item-${Date.now()}`;
    const rawImg = newProdImage.trim();

    if (rawImg.startsWith('data:')) {
      try {
        await saveCustomProductImages({
          productId: newItemId,
          customImages: [rawImg],
          primaryImageUrl: rawImg,
          hideStockImages: true
        });
      } catch (_) {}
    }

    const trimmedName = newProdName.trim();
    const baseProd: Omit<ThemedProductItem, 'themeId' | 'isExclusive'> = {
      id: newItemId,
      name: trimmedName,
      subtitle: newProdSubtitle.trim() || undefined,
      description: newProdDescription.trim() || trimmedName,
      price: newProdPrice,
      originalPrice: newProdOrigPrice || undefined,
      thumbnail_url: rawImg,
      ...(rawImg.startsWith('data:') ? { customImageUrl: rawImg } : {}),
      category: newProdCategory,
      badge: newProdBadge || undefined,
      emberBonus: Number(newProdEmberBonus) || 50,
      inStock: true,
      variants: getDefaultVariantsForProduct(trimmedName, newProdCategory, newProdPrice)
    };

    setNewProdName('');
    setNewProdSubtitle('');
    setNewProdDescription('');
    setNewProdImage('');
    setShowAddProductForm(false);

    await mutateAndPersistEditingTheme(
      curr => ({
        ...curr,
        standaloneProducts: [
          ...(curr.standaloneProducts || []),
          { ...baseProd, themeId: curr.id, isExclusive: curr.exclusiveOnly }
        ]
      }),
      `Added and saved "${trimmedName}" to ${editingThemeRef.current?.name || current.name}!`
    );
  };

  const handleRemoveProductFromTheme = async (prodId: string | number) => {
    const current = editingThemeRef.current;
    if (!current) return;
    const removed = (current.standaloneProducts || []).find(p => String(p.id) === String(prodId));
    await mutateAndPersistEditingTheme(
      curr => ({
        ...curr,
        standaloneProducts: (curr.standaloneProducts || []).filter(p => String(p.id) !== String(prodId))
      }),
      removed ? `Removed "${removed.name}" from ${current.name}.` : 'Removed product from theme.'
    );
  };

  const inferCategory = (name: string): string => {
    const n = (name || '').toLowerCase();
    if (n.includes('hoodie') || n.includes('sweat') || n.includes('pullover') || n.includes('fleece') || n.includes('jacket')) return 'Hoodies & Sweats';
    if (n.includes('tee') || n.includes('t-shirt') || n.includes('shirt') || n.includes('tank') || n.includes('top') || n.includes('jersey')) return 'Tees & Tops';
    if (n.includes('mug') || n.includes('cup') || n.includes('tumbler') || n.includes('bottle') || n.includes('glass') || n.includes('drinkware')) return 'Loot & Mugs';
    if (n.includes('hat') || n.includes('beanie') || n.includes('cap') || n.includes('visor') || n.includes('headwear')) return 'Headwear & Caps';
    if (n.includes('baby') || n.includes('onesie') || n.includes('kid') || n.includes('youth') || n.includes('toddler')) return 'Baby & Halfling';
    if (n.includes('poster') || n.includes('canvas') || n.includes('ornament') || n.includes('pillow') || n.includes('blanket') || n.includes('decor') || n.includes('banner')) return 'Holiday Decor';
    return 'Accessories & Loot';
  };

  const getDefaultVariantsForProduct = (productName: string, category: string, price: string): ProductVariant[] => {
    const pName = (productName || '').toLowerCase();
    const cat = (category || '').toLowerCase();

    // Baby items
    if (pName.includes('baby') || pName.includes('onesie') || pName.includes('infant') || pName.includes('newborn') || cat.includes('baby')) {
      const babyColors = [
        { color: 'Black Heather', code: '#222222' },
        { color: 'French Navy', code: '#1B2838' },
        { color: 'Soft Cream', code: '#FAF5EF' },
        { color: 'Heather Dust', code: '#D5CFC9' },
        { color: 'Vintage White', code: '#F5F2EB' }
      ];
      const babySizes = ['0-3M', '3-6M', '6-12M'];
      const vList: ProductVariant[] = [];
      babyColors.forEach(c => {
        babySizes.forEach(s => {
          vList.push({
            id: `v-${Date.now()}-${c.color.toLowerCase().replace(/\s+/g, '-')}-${s.toLowerCase()}`,
            name: `${s} / ${c.color}`,
            size: s,
            color: c.color,
            color_code: c.code,
            price
          });
        });
      });
      return vList;
    }

    // Toddlers
    if (pName.includes('toddler') || pName.includes('2t') || pName.includes('3t') || pName.includes('4t')) {
      const todColors = [
        { color: 'Black', code: '#18181B' },
        { color: 'French Navy', code: '#1B2838' },
        { color: 'Heather Grey', code: '#9E9E9E' },
        { color: 'Red', code: '#DC2626' },
        { color: 'Soft Cream', code: '#FAF5EF' }
      ];
      const todSizes = ['2T', '3T', '4T'];
      const vList: ProductVariant[] = [];
      todColors.forEach(c => {
        todSizes.forEach(s => {
          vList.push({
            id: `v-${Date.now()}-${c.color.toLowerCase().replace(/\s+/g, '-')}-${s.toLowerCase()}`,
            name: `${s} / ${c.color}`,
            size: s,
            color: c.color,
            color_code: c.code,
            price
          });
        });
      });
      return vList;
    }

    // Kids / Youth
    if (pName.includes('youth') || pName.includes('kids')) {
      const youthColors = [
        { color: 'Black Heather', code: '#222222' },
        { color: 'French Navy', code: '#1B2838' },
        { color: 'Dark Heather Grey', code: '#374151' },
        { color: 'Crimson Red', code: '#DC2626' },
        { color: 'Heather Grey', code: '#9E9E9E' },
        { color: 'Soft Cream', code: '#FAF5EF' },
        { color: 'Vintage White', code: '#F5F2EB' }
      ];
      const youthSizes = ['YS', 'YM', 'YL'];
      const vList: ProductVariant[] = [];
      youthColors.forEach(c => {
        youthSizes.forEach(s => {
          vList.push({
            id: `v-${Date.now()}-${c.color.toLowerCase().replace(/\s+/g, '-')}-${s.toLowerCase()}`,
            name: `${s} / ${c.color}`,
            size: s,
            color: c.color,
            color_code: c.code,
            price
          });
        });
      });
      return vList;
    }

    // Non-apparel items (Mugs, Totes, Stickers, Posters, Decor, Flags, Drinkware, Accessories)
    if (
      pName.includes('mug') || pName.includes('cup') || pName.includes('flagon') || pName.includes('tumbler') ||
      pName.includes('tote') || pName.includes('bag') || pName.includes('backpack') ||
      pName.includes('poster') || pName.includes('print') || pName.includes('canvas') || pName.includes('flag') ||
      pName.includes('sticker') || pName.includes('pin') || pName.includes('patch') || pName.includes('hat') || pName.includes('beanie') || pName.includes('cap') ||
      cat.includes('loot') || cat.includes('mugs') || cat.includes('accessories') || cat.includes('decor')
    ) {
      if (pName.includes('mug') || pName.includes('flagon') || cat.includes('mugs')) {
        return [
          { id: `v-${Date.now()}-11oz-sand`, name: '11oz / Stoneware Sand', size: '11oz', color: 'Stoneware Sand', color_code: '#D6D3D1', price },
          { id: `v-${Date.now()}-15oz-sand`, name: '15oz / Stoneware Sand', size: '15oz', color: 'Stoneware Sand', color_code: '#D6D3D1', price },
          { id: `v-${Date.now()}-15oz-grey`, name: '15oz / Stoneware Grey', size: '15oz', color: 'Stoneware Grey', color_code: '#78716C', price },
          { id: `v-${Date.now()}-15oz-black`, name: '15oz / Obsidian Black', size: '15oz', color: 'Obsidian Black', color_code: '#18181B', price }
        ];
      }
      return [
        { id: `v-${Date.now()}-std-black`, name: 'Standard / Black', size: 'One Size', color: 'Black', color_code: '#18181B', price },
        { id: `v-${Date.now()}-std-natural`, name: 'Standard / Natural', size: 'One Size', color: 'Natural', color_code: '#EFE6D5', price }
      ];
    }

    // Standard Adult Apparel (Tees, Hoodies, Long Sleeve, Crewneck)
    const apparelColors = [
      { color: 'Black Heather', code: '#222222' },
      { color: 'Black', code: '#18181B' },
      { color: 'French Navy', code: '#1B2838' },
      { color: 'Dark Heather Grey', code: '#374151' },
      { color: 'Heather Grey', code: '#9E9E9E' },
      { color: 'Burgundy', code: '#6B1D2F' },
      { color: 'Team Purple', code: '#7C3AED' },
      { color: 'Forest Green', code: '#15803D' },
      { color: 'Soft Cream', code: '#FAF5EF' },
      { color: 'Vintage White', code: '#F5F2EB' }
    ];
    const apparelSizes = ['S', 'M', 'L', 'XL', '2XL'];
    const vList: ProductVariant[] = [];
    apparelColors.forEach(c => {
      apparelSizes.forEach(s => {
        vList.push({
          id: `v-${Date.now()}-${c.color.toLowerCase().replace(/\s+/g, '-')}-${s.toLowerCase()}`,
          name: `${s} / ${c.color}`,
          size: s,
          color: c.color,
          color_code: c.code,
          price: s === '2XL' ? (parseFloat(price) + 2).toFixed(2) : price
        });
      });
    });
    return vList;
  };

  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [syncingItemId, setSyncingItemId] = useState<string | null>(null);

  const getRepresentativePrice = (p: Product, discountPercent: number = 0, customPrice?: string): { price: string; origPrice?: string } => {
    if (customPrice && parseFloat(customPrice) > 0) {
      return { price: parseFloat(customPrice).toFixed(2), origPrice: undefined };
    }
    let basePriceNum = 27.99;
    const candidatePrices = [
      p.retail_price,
      p.price,
      p.startingPrice
    ].map(pr => typeof pr === 'string' ? parseFloat(pr) : Number(pr)).filter(num => !isNaN(num) && num > 0);
    if (candidatePrices.length > 0) {
      basePriceNum = candidatePrices[0];
    }
    if (p.variants && p.variants.length > 0) {
      const validPrices = p.variants
        .map(v => typeof v.price === 'string' ? parseFloat(v.price) : Number(v.price))
        .filter(num => !isNaN(num) && num > 0);
      if (validPrices.length > 0) {
        basePriceNum = Math.min(...validPrices);
      }
    }
    if (discountPercent > 0) {
      const discounted = basePriceNum * (1 - discountPercent / 100);
      return {
        price: discounted.toFixed(2),
        origPrice: basePriceNum.toFixed(2)
      };
    }
    return {
      price: basePriceNum.toFixed(2)
    };
  };

  const resolveRichVariantsForProduct = async (product: Product, fallbackPrice: string): Promise<ProductVariant[]> => {
    // 1. If product already has rich colors, use them
    if (product.variants && product.variants.length > 0 && product.variants.some(v => v.color && v.color.toLowerCase() !== 'default')) {
      return applyItemPriceToVariants(product.variants, fallbackPrice);
    }
    // 2. Check catalogProducts
    const catMatch = catalogProducts.find(cp => 
      String(cp.id) === String(product.id) ||
      (cp.name && product.name && cp.name.toLowerCase().trim() === product.name.toLowerCase().trim()) ||
      (cp.name && product.name && (cp.name.toLowerCase().includes(product.name.toLowerCase().trim()) || product.name.toLowerCase().includes(cp.name.toLowerCase().trim())))
    );
    if (catMatch?.variants && catMatch.variants.length > 0 && catMatch.variants.some(v => v.color && v.color.toLowerCase() !== 'default')) {
      return applyItemPriceToVariants(catMatch.variants, fallbackPrice);
    }
    // 3. Check HALLOWEEN_REAL_PRODUCTS (797 real products with variants)
    const realProd = HALLOWEEN_REAL_PRODUCTS.find(rp => 
      String(rp.printfulSyncProductId) === String(product.id) ||
      String(rp.id) === String(product.id) ||
      (rp.name && product.name && rp.name.toLowerCase().trim() === product.name.toLowerCase().trim()) ||
      (rp.name && product.name && (rp.name.toLowerCase().includes(product.name.toLowerCase().trim()) || product.name.toLowerCase().includes(rp.name.toLowerCase().trim())))
    );
    if (realProd?.variants && realProd.variants.length > 0) {
      return applyItemPriceToVariants(realProd.variants, fallbackPrice);
    }
    // 4. Fetch directly from Printful API sync
    try {
      const res = await fetch(`/api/products/${product.id}`, { headers: { 'Accept': 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        if (data?.result?.sync_variants && Array.isArray(data.result.sync_variants)) {
          const variants: ProductVariant[] = data.result.sync_variants.map((v: any) => ({
            id: v.id,
            name: v.name,
            size: v.size,
            color: v.color,
            color_code: v.color_code || getColorHex(v.color),
            price: v.retail_price,
            image_url: v.thumbnail_url || (v.files?.find((f: any) => f.type === 'preview')?.preview_url)
          }));
          if (variants.length > 0) {
            return applyItemPriceToVariants(variants, fallbackPrice);
          }
        }
      }
    } catch (_) {}

    return product.variants && product.variants.length > 0
      ? applyItemPriceToVariants(product.variants, fallbackPrice)
      : getDefaultVariantsForProduct(product.name, inferCategory(product.name), fallbackPrice);
  };

  const handleSyncAllThemeItemsFromStore = async () => {
    const initialTheme = editingThemeRef.current;
    if (!initialTheme || !initialTheme.standaloneProducts || initialTheme.standaloneProducts.length === 0) {
      showNotification('error', 'No products to sync in this theme.');
      return;
    }

    setSyncingAllItems(true);
    try {
      const syncedEntries = await Promise.all(
        initialTheme.standaloneProducts.map(async (item) => {
          // 1. Try matching with catalogProducts or HALLOWEEN_REAL_PRODUCTS
          let enriched = enrichThemedProductItem(item, catalogProducts);
          if (enriched.variants && enriched.variants.length > 0 && enriched.variants.some(v => v.color && v.color.toLowerCase() !== 'default')) {
            return [String(item.id), enriched] as const;
          }

          // 2. Fetch directly from Printful API sync
          const syncId = item.printfulSyncProductId || (typeof item.id === 'string' ? item.id.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/)?.[1] : null);
          if (syncId) {
            try {
              const res = await fetch(`/api/products/${syncId}`, { headers: { 'Accept': 'application/json' } });
              if (res.ok) {
                const data = await res.json();
                if (data?.result?.sync_variants && Array.isArray(data.result.sync_variants)) {
                  const fetchedVariants: ProductVariant[] = data.result.sync_variants.map((v: any) => ({
                    id: v.id,
                    name: v.name,
                    size: v.size,
                    color: v.color,
                    color_code: v.color_code || getColorHex(v.color),
                    price: v.retail_price,
                    image_url: v.thumbnail_url || (v.files?.find((f: any) => f.type === 'preview')?.preview_url)
                  }));
                  const validPrices = fetchedVariants.map(v => Number(v.price)).filter(n => !isNaN(n) && n > 0);
                  const storePrice = validPrices.length > 0 ? Math.min(...validPrices).toFixed(2) : (item.price || '27.99');
                  const activePrice = item.price && item.price !== '27.99' ? item.price : storePrice;
                  return [String(item.id), {
                    ...item,
                    price: activePrice,
                    originalPrice: item.originalPrice || (validPrices.length > 0 ? Math.max(...validPrices).toFixed(2) : undefined),
                    variants: applyItemPriceToVariants(fetchedVariants, activePrice)
                  }] as const;
                }
              }
            } catch (_) {}
          }
          return [String(item.id), enriched] as const;
        })
      );

      const syncedMap = new Map<string, ThemedProductItem>(syncedEntries);
      await mutateAndPersistEditingTheme(
        curr => ({
          ...curr,
          standaloneProducts: (curr.standaloneProducts || []).map(p => syncedMap.get(String(p.id)) || p)
        }),
        `Synchronized authentic colors and pricing for all ${syncedEntries.length} items in "${initialTheme.name}"!`
      );
    } catch (err) {
      console.error("Error syncing theme items:", err);
      showNotification('error', 'Failed to sync theme items from store.');
    } finally {
      setSyncingAllItems(false);
    }
  };

  const handleItemPriceChange = (itemId: string, newPrice: string, newOrigPrice?: string) => {
    updateEditingThemeDraft(curr => {
      const updated = (curr.standaloneProducts || []).map(p => {
        if (String(p.id) === String(itemId)) {
          const enriched = enrichThemedProductItem(p, catalogProducts);
          const variants = (enriched.variants && enriched.variants.length > 0)
            ? applyItemPriceToVariants(enriched.variants, newPrice)
            : (p.variants ? applyItemPriceToVariants(p.variants, newPrice) : []);
          return {
            ...p,
            price: newPrice,
            originalPrice: newOrigPrice !== undefined ? newOrigPrice : p.originalPrice,
            variants
          };
        }
        return p;
      });
      return { ...curr, standaloneProducts: updated };
    });
  };

  const handleApplyDiscountToItem = async (itemId: string, percent: number) => {
    await mutateAndPersistEditingTheme(curr => {
      const updated = (curr.standaloneProducts || []).map(p => {
        if (String(p.id) === String(itemId)) {
          const baseNum = parseFloat(String(p.originalPrice || p.price || '27.99'));
          const discounted = (baseNum * (1 - percent / 100)).toFixed(2);
          const enriched = enrichThemedProductItem(p, catalogProducts);
          const variants = (enriched.variants && enriched.variants.length > 0)
            ? applyItemPriceToVariants(enriched.variants, discounted)
            : (p.variants ? applyItemPriceToVariants(p.variants, discounted) : []);
          return {
            ...p,
            price: discounted,
            originalPrice: baseNum.toFixed(2),
            variants
          };
        }
        return p;
      });
      return { ...curr, standaloneProducts: updated };
    }, `Applied and saved ${percent}% discount!`);
  };

  const handleSyncSingleItemFromStore = async (itemId: string) => {
    const initial = editingThemeRef.current;
    if (!initial || !initial.standaloneProducts) return;
    const targetItem = initial.standaloneProducts.find(p => String(p.id) === String(itemId));
    if (!targetItem) return;

    setSyncingItemId(itemId);
    try {
      let enriched = enrichThemedProductItem(targetItem, catalogProducts);
      const syncId = targetItem.printfulSyncProductId || (typeof targetItem.id === 'string' ? targetItem.id.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/)?.[1] : null);

      if ((!enriched.variants || enriched.variants.length === 0 || !enriched.variants.some(v => v.color && v.color.toLowerCase() !== 'default')) && syncId) {
        const res = await fetch(`/api/products/${syncId}`, { headers: { 'Accept': 'application/json' } });
        if (res.ok) {
          const data = await res.json();
          if (data?.result?.sync_variants && Array.isArray(data.result.sync_variants)) {
            const fetchedVariants: ProductVariant[] = data.result.sync_variants.map((v: any) => ({
              id: v.id,
              name: v.name,
              size: v.size,
              color: v.color,
              color_code: v.color_code || getColorHex(v.color),
              price: v.retail_price,
              image_url: v.thumbnail_url || (v.files?.find((f: any) => f.type === 'preview')?.preview_url)
            }));
            const validPrices = fetchedVariants.map(v => Number(v.price)).filter(n => !isNaN(n) && n > 0);
            const storeRetailPrice = validPrices.length > 0 ? Math.min(...validPrices).toFixed(2) : targetItem.price;
            enriched = {
              ...targetItem,
              price: targetItem.price && targetItem.price !== '27.99' ? targetItem.price : storeRetailPrice,
              originalPrice: targetItem.originalPrice || (validPrices.length > 0 ? Math.max(...validPrices).toFixed(2) : undefined),
              variants: applyItemPriceToVariants(fetchedVariants, targetItem.price || storeRetailPrice)
            };
          }
        }
      }

      await mutateAndPersistEditingTheme(
        curr => ({
          ...curr,
          standaloneProducts: (curr.standaloneProducts || []).map(p => String(p.id) === String(itemId) ? enriched : p)
        }),
        `Synchronized colors and pricing for "${targetItem.name}"!`
      );
    } catch (err) {
      showNotification('error', `Failed to sync item from store.`);
    } finally {
      setSyncingItemId(null);
    }
  };

  const handleSaveItemPriceDirect = async (itemId: string) => {
    const latest = editingThemeRef.current;
    if (!latest) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    pendingAutoSaveRef.current = false;

    setSavingItemId(itemId);
    setAutoSaveStatus('saving');
    try {
      const res = await saveSeasonalTheme(latest);
      if (res.success) {
        upsertThemeInList(latest);
        setAutoSaveStatus('saved');
        showNotification('success', 'Item price saved to Themed Vault successfully!');
        window.dispatchEvent(new Event('seasonal-theme-updated'));
      } else {
        setAutoSaveStatus('error');
        showNotification('error', res.error || 'Failed to save price');
      }
    } catch (err: any) {
      setAutoSaveStatus('error');
      showNotification('error', err?.message || 'Error saving price');
    } finally {
      setSavingItemId(null);
    }
  };

  const handleApplyBulkDiscountToTheme = async (percent: number) => {
    const initial = editingThemeRef.current;
    if (!initial || !initial.standaloneProducts || initial.standaloneProducts.length === 0) return;
    const factor = (1 - percent / 100);
    await mutateAndPersistEditingTheme(curr => {
      const updated = (curr.standaloneProducts || []).map(prod => {
        const origPrice = parseFloat(String(prod.originalPrice || prod.price));
        const discounted = (origPrice * factor).toFixed(2);
        return {
          ...prod,
          price: discounted,
          originalPrice: origPrice.toFixed(2),
          variants: applyItemPriceToVariants(prod.variants || [], discounted)
        };
      });
      return { ...curr, standaloneProducts: updated };
    }, `Applied and saved ${percent}% discount across all items in "${initial.name}"!`);
  };

  const handleImportProductToTheme = async (product: Product, customBadge?: string, discountPercent: number = 0, customPrice?: string, emberBonus: number = 50) => {
    const current = editingThemeRef.current;
    if (!current) return;
    const prodKey = String(product.id);
    if (importingProductIds[prodKey]) return;

    const isAlreadyIn = (current.standaloneProducts || []).some(
      p => String(p.id) === prodKey || String(p.printfulSyncProductId) === prodKey || p.name.trim().toLowerCase() === product.name.trim().toLowerCase()
    );
    if (isAlreadyIn) {
      showNotification('error', `"${product.name}" is already included in this themed collection.`);
      return;
    }

    setImportingProductIds(prev => ({ ...prev, [prodKey]: true }));
    try {
      const pricing = getRepresentativePrice(product, discountPercent, customPrice);
      const variants = await resolveRichVariantsForProduct(product, pricing.price);
      const effectiveThumb = getEffectiveProductThumbnail(product.id, product.thumbnail_url) || product.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800';

      let added = false;
      await mutateAndPersistEditingTheme(curr => {
        const dup = (curr.standaloneProducts || []).some(
          p => String(p.id) === prodKey || String(p.printfulSyncProductId) === prodKey || p.name.trim().toLowerCase() === product.name.trim().toLowerCase()
        );
        if (dup) return curr;
        added = true;
        const newThemedItem: ThemedProductItem = {
          id: `pod-${product.provider || 'pf'}-${product.id}-${Date.now()}`,
          themeId: curr.id,
          name: product.name,
          subtitle: `${curr.name} Special Edition`,
          description: `Official ${curr.name} themed edition. High quality fulfillment crafted with premium materials.`,
          price: pricing.price,
          originalPrice: pricing.origPrice,
          thumbnail_url: effectiveThumb,
          category: inferCategory(product.name),
          badge: customBadge || curr.badgeText || '🎃 Seasonal Drop',
          emberBonus: emberBonus,
          isExclusive: curr.exclusiveOnly,
          inStock: true,
          provider: product.provider || 'printful',
          printfulSyncProductId: product.id,
          variants
        };
        return {
          ...curr,
          standaloneProducts: [...(curr.standaloneProducts || []), newThemedItem]
        };
      }, undefined);

      if (added) {
        showNotification('success', `Added and saved "${product.name}" to ${editingThemeRef.current?.name || current.name}!`);
      }
    } finally {
      setImportingProductIds(prev => {
        const next = { ...prev };
        delete next[prodKey];
        return next;
      });
    }
  };

  const handleImportCombinationToTheme = async (comb: any, customBadge?: string, discountPercent: number = 0, customPrice?: string, emberBonus: number = 50) => {
    const current = editingThemeRef.current;
    if (!current) return;
    const isAlreadyIn = (current.standaloneProducts || []).some(
      p => String(p.id) === String(comb.id) || p.name.trim().toLowerCase() === comb.name.trim().toLowerCase()
    );
    if (isAlreadyIn) {
      showNotification('error', `Combination "${comb.name}" is already included in this themed collection.`);
      return;
    }

    const combinedProducts = catalogProducts.filter(p => comb.productIds?.map(Number).includes(Number(p.id)));
    const primaryProd = combinedProducts[0];
    const allVariants = combinedProducts.flatMap(p => p.variants || []);
    const validPrices = allVariants.map(v => Number(v.price)).filter(n => !isNaN(n) && n > 0);
    const basePriceNum = validPrices.length > 0 ? Math.min(...validPrices) : 29.99;

    let finalPrice = customPrice && parseFloat(customPrice) > 0 ? parseFloat(customPrice).toFixed(2) : basePriceNum.toFixed(2);
    let origPrice: string | undefined = undefined;
    if (discountPercent > 0) {
      origPrice = basePriceNum.toFixed(2);
      finalPrice = (basePriceNum * (1 - discountPercent / 100)).toFixed(2);
    }

    const thumbUrl = comb.thumbnailUrl || primaryProd?.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800';

    await mutateAndPersistEditingTheme(curr => {
      const dup = (curr.standaloneProducts || []).some(
        p => String(p.id) === String(comb.id) || p.name.trim().toLowerCase() === comb.name.trim().toLowerCase()
      );
      if (dup) return curr;
      const newThemedItem: ThemedProductItem = {
        id: String(comb.id || `comb-${Date.now()}`),
        themeId: curr.id,
        name: comb.name,
        subtitle: `${curr.name} Special Combination`,
        description: `Official ${curr.name} custom combined gear set featuring ${comb.productIds?.length || 1} armory items.`,
        price: finalPrice,
        originalPrice: origPrice,
        thumbnail_url: thumbUrl,
        category: 'Custom Combinations',
        badge: customBadge || curr.badgeText || '🎃 Seasonal Combination',
        emberBonus: emberBonus,
        isExclusive: curr.exclusiveOnly,
        inStock: true,
        provider: 'printful',
        isCombination: true,
        productIds: comb.productIds,
        products: combinedProducts,
        variants: allVariants.length > 0 ? allVariants : getDefaultVariantsForProduct(comb.name, 'Custom Combinations', finalPrice)
      };
      return {
        ...curr,
        standaloneProducts: [...(curr.standaloneProducts || []), newThemedItem]
      };
    }, `Added and saved combination "${comb.name}" to ${current.name}!`);
  };

  const handleToggleSelectCatalogProduct = (id: string | number) => {
    setSelectedCatalogProductIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllVisible = (filteredList: any[]) => {
    const visibleIds = filteredList.map(p => p.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedCatalogProductIds.includes(id));
    if (allSelected) {
      setSelectedCatalogProductIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedCatalogProductIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBatchImportSelected = async () => {
    const initial = editingThemeRef.current;
    if (!initial || selectedCatalogProductIds.length === 0) return;
    const productsToImport = catalogProducts.filter(p => selectedCatalogProductIds.includes(p.id));
    const combinationsToImport = combinations.filter(c => selectedCatalogProductIds.includes(c.id));

    if (productsToImport.length === 0 && combinationsToImport.length === 0) return;

    const currentNames = new Set((initial.standaloneProducts || []).map(p => p.name.toLowerCase()));
    const preparedItems: ThemedProductItem[] = [];

    // Import Products
    for (const product of productsToImport) {
      if (currentNames.has(product.name.toLowerCase())) continue;

      const discount = batchDiscountType === 'percent' ? batchDiscountPercent : 0;
      const customPr = batchDiscountType === 'custom' ? batchCustomPrice : undefined;
      const pricing = getRepresentativePrice(product, discount, customPr);
      const variants = await resolveRichVariantsForProduct(product, pricing.price);

      preparedItems.push({
        id: `pod-${product.provider || 'pf'}-${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        themeId: initial.id,
        name: product.name,
        subtitle: `${initial.name} Special Edition`,
        description: `Official ${initial.name} themed edition. High quality fulfillment crafted with premium materials.`,
        price: pricing.price,
        originalPrice: pricing.origPrice,
        thumbnail_url: getEffectiveProductThumbnail(product.id, product.thumbnail_url) || product.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800',
        category: inferCategory(product.name),
        badge: batchHolidayBadge || initial.badgeText || '🎃 Seasonal Drop',
        emberBonus: batchEmberBonus,
        isExclusive: initial.exclusiveOnly,
        inStock: true,
        provider: product.provider || 'printful',
        printfulSyncProductId: product.id,
        variants
      });
    }

    // Import Combinations
    for (const comb of combinationsToImport) {
      if (currentNames.has(comb.name.toLowerCase())) continue;

      const combinedProducts = catalogProducts.filter(p => comb.productIds?.map(Number).includes(Number(p.id)));
      const primaryProd = combinedProducts[0];
      const allVariants = combinedProducts.flatMap(p => p.variants || []);
      const validPrices = allVariants.map(v => Number(v.price)).filter(n => !isNaN(n) && n > 0);
      const basePriceNum = validPrices.length > 0 ? Math.min(...validPrices) : 29.99;

      const discount = batchDiscountType === 'percent' ? batchDiscountPercent : 0;
      const customPr = batchDiscountType === 'custom' ? batchCustomPrice : undefined;

      let finalPrice = customPr && parseFloat(customPr) > 0 ? parseFloat(customPr).toFixed(2) : basePriceNum.toFixed(2);
      let origPrice: string | undefined = undefined;
      if (discount > 0) {
        origPrice = basePriceNum.toFixed(2);
        finalPrice = (basePriceNum * (1 - discount / 100)).toFixed(2);
      }

      preparedItems.push({
        id: String(comb.id || `comb-${Date.now()}`),
        themeId: initial.id,
        name: comb.name,
        subtitle: `${initial.name} Special Combination`,
        description: `Official ${initial.name} custom combined gear set featuring ${comb.productIds?.length || 1} armory items.`,
        price: finalPrice,
        originalPrice: origPrice,
        thumbnail_url: comb.thumbnailUrl || primaryProd?.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800',
        category: 'Custom Combinations',
        badge: batchHolidayBadge || initial.badgeText || '🎃 Seasonal Combination',
        emberBonus: batchEmberBonus,
        isExclusive: initial.exclusiveOnly,
        inStock: true,
        provider: 'printful',
        isCombination: true,
        productIds: comb.productIds,
        products: combinedProducts,
        variants: allVariants.length > 0 ? allVariants : getDefaultVariantsForProduct(comb.name, 'Custom Combinations', finalPrice)
      });
    }

    if (preparedItems.length === 0) {
      showNotification('error', 'All selected items/combinations are already in this theme collection.');
      return;
    }

    setSelectedCatalogProductIds([]);
    setShowCatalogPicker(false);

    let addedCount = 0;
    await mutateAndPersistEditingTheme(curr => {
      const latestNames = new Set((curr.standaloneProducts || []).map(p => p.name.toLowerCase()));
      const deduped = preparedItems
        .filter(item => !latestNames.has(item.name.toLowerCase()))
        .map(item => ({ ...item, themeId: curr.id, isExclusive: curr.exclusiveOnly }));
      addedCount = deduped.length;
      return {
        ...curr,
        standaloneProducts: [...(curr.standaloneProducts || []), ...deduped]
      };
    }, undefined);

    if (addedCount > 0) {
      showNotification('success', `Successfully imported and saved ${addedCount} items/combinations into "${editingThemeRef.current?.name || initial.name}"!`);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn text-left">
      {/* Header and Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-black uppercase font-mono tracking-wider">
            <Sparkles size={13} />
            <span>Seasonal & Holiday Events</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-heading font-black tracking-tight">
            Themed Item Showcases & Holiday Drops
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
            Curate special themed apparel and loot for Halloween, Thanksgiving, Christmas, and limited seasonal drops. Showcase them exclusively without cluttering your normal evergreen catalog.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 self-start sm:self-center">
          {confirmingRestorePresets ? (
            <div className="flex items-center gap-1.5 bg-slate-800 border border-amber-400/50 rounded-xl px-2.5 py-1.5">
              <span className="text-[11px] font-bold text-amber-200">Restore missing presets only?</span>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] rounded-lg cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmingRestorePresets(false)}
                className="px-2 py-1 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-[11px] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl border border-slate-700 transition-all cursor-pointer flex items-center gap-1.5"
              title="Restore any missing default holiday presets without overwriting customized collections"
            >
              <RefreshCw size={14} />
              <span>Restore Missing Presets</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCreateNewTheme}
            className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Plus size={16} />
            <span>Create Themed Event</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {feedbackMsg && (
        <div className={`p-4 rounded-2xl border flex items-center gap-2 text-xs font-bold ${
          feedbackMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {feedbackMsg.type === 'success' ? <CheckCircle2 size={16} className="text-emerald-600 shrink-0" /> : <AlertCircle size={16} className="text-red-600 shrink-0" />}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Themed Vault Storefront Visibility & Upcoming Holiday Controls */}
      <div className="bg-white rounded-3xl border border-amber-200/80 p-6 sm:p-7 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
              <Settings size={20} />
            </div>
            <div>
              <h3 className="font-heading font-black text-gray-900 text-lg sm:text-xl">
                Themed Vault Display & Upcoming Holiday Settings
              </h3>
              <p className="text-xs text-gray-500">
                Choose when the Themed Vault is visible on your storefront and configure which upcoming holiday to showcase.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {savingConfig && (
              <span className="text-xs text-gray-400 font-mono flex items-center gap-1">
                <Loader2 size={12} className="animate-spin text-amber-500" /> Saving...
              </span>
            )}
            <button
              onClick={() => handleUpdateVaultConfig({ ...vaultConfig, isEnabled: !vaultConfig.isEnabled })}
              className={`px-4 py-2 rounded-2xl font-black text-xs transition-all cursor-pointer flex items-center gap-2 shadow-xs ${
                vaultConfig.isEnabled 
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700' 
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {vaultConfig.isEnabled ? (
                <>
                  <Eye size={15} />
                  <span>Themed Vault: Live on Site</span>
                </>
              ) : (
                <>
                  <EyeOff size={15} />
                  <span>Themed Vault: Hidden / Closed</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Configuration Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Display Mode (Upcoming Only vs All Active) */}
          <div className="p-5 bg-amber-50/50 rounded-2xl border border-amber-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 font-mono flex items-center gap-1">
                <Clock size={12} /> Display Mode
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-200/60 text-amber-900 text-[10px] font-bold">
                {vaultConfig.displayMode === 'upcoming_only' ? 'Upcoming Only' : 'All Holidays'}
              </span>
            </div>
            
            <p className="text-xs text-gray-600 leading-relaxed">
              Restrict the vault to show <strong>only the upcoming holiday</strong> to keep drops clean, or let shoppers browse all active events.
            </p>

            <div className="space-y-2 pt-1">
              <label 
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                  vaultConfig.displayMode === 'upcoming_only' 
                    ? 'bg-white border-amber-400 shadow-xs' 
                    : 'bg-white/60 border-gray-200 hover:bg-white'
                }`}
              >
                <input 
                  type="radio" 
                  name="displayMode" 
                  checked={vaultConfig.displayMode === 'upcoming_only'} 
                  onChange={() => handleUpdateVaultConfig({ ...vaultConfig, displayMode: 'upcoming_only' })}
                  className="mt-0.5 text-amber-600"
                />
                <div>
                  <div className="text-xs font-bold text-gray-900">Show Upcoming Holiday Only</div>
                  <div className="text-[11px] text-gray-500">Shows exclusively the selected upcoming event (e.g. Halloween). No off-season clutter.</div>
                </div>
              </label>

              <label 
                className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                  vaultConfig.displayMode === 'all_active' 
                    ? 'bg-white border-amber-400 shadow-xs' 
                    : 'bg-white/60 border-gray-200 hover:bg-white'
                }`}
              >
                <input 
                  type="radio" 
                  name="displayMode" 
                  checked={vaultConfig.displayMode === 'all_active'} 
                  onChange={() => handleUpdateVaultConfig({ ...vaultConfig, displayMode: 'all_active' })}
                  className="mt-0.5 text-amber-600"
                />
                <div>
                  <div className="text-xs font-bold text-gray-900">Allow Browsing All Events</div>
                  <div className="text-[11px] text-gray-500">Allows customer tabs to switch between all active seasonal collections.</div>
                </div>
              </label>
            </div>
          </div>

          {/* Card 2: Active Upcoming Holiday Selector */}
          <div className="p-5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-600 font-mono flex items-center gap-1">
              <Gift size={12} /> Active Upcoming Holiday
            </span>
            <p className="text-xs text-gray-600 leading-relaxed">
              Designate which specific holiday event is currently in the spotlight for customers:
            </p>

            <div className="space-y-2 pt-1">
              <select
                value={vaultConfig.activeHolidayId || 'halloween'}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const selectedTheme = themes.find(t => t.id === selectedId);
                  if (selectedTheme) {
                    handleSetActiveUpcoming(selectedTheme);
                  } else {
                    handleUpdateVaultConfig({ ...vaultConfig, activeHolidayId: selectedId });
                  }
                }}
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-900 outline-none focus:border-amber-500 shadow-xs"
              >
                {themes.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.badgeText}) {t.id === vaultConfig.activeHolidayId ? '★ CURRENT' : ''}
                  </option>
                ))}
              </select>

              {/* Selected theme quick summary */}
              {(() => {
                const current = themes.find(t => t.id === vaultConfig.activeHolidayId) || themes[0];
                if (!current) return null;
                return (
                  <div className="p-3 bg-white rounded-xl border border-gray-200 flex items-center gap-3">
                    <img 
                      src={current.bannerImageUrl} 
                      alt={current.name} 
                      className="w-10 h-10 rounded-lg object-cover border border-gray-200 shrink-0" 
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-gray-900 truncate">{current.name}</div>
                      <div className="text-[10px] text-gray-500 truncate">{current.badgeText} • {current.standaloneProducts?.length || 0} items</div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Card 3: Storefront Touchpoint Placements */}
          <div className="p-5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-600 font-mono flex items-center gap-1">
              <Layers size={12} /> Navigation & Catalog Integration
            </span>
            <p className="text-xs text-gray-600 leading-relaxed">
              Control which customer entry points are active across the storefront:
            </p>

            <div className="space-y-3 pt-1">
              <label className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-gray-200 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-gray-900">Header Nav Tab</div>
                  <div className="text-[10px] text-gray-500">Show Themed Vault link in top navbar</div>
                </div>
                <input 
                  type="checkbox" 
                  checked={vaultConfig.showInNavbar !== false}
                  onChange={(e) => handleUpdateVaultConfig({ ...vaultConfig, showInNavbar: e.target.checked })}
                  className="rounded text-amber-600 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-gray-200 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-gray-900">Catalog Promo Banner</div>
                  <div className="text-[10px] text-gray-500">Show callout in Shop Catalog</div>
                </div>
                <input 
                  type="checkbox" 
                  checked={vaultConfig.showInCatalogBanner !== false}
                  onChange={(e) => handleUpdateVaultConfig({ ...vaultConfig, showInCatalogBanner: e.target.checked })}
                  className="rounded text-amber-600 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 bg-amber-50/70 rounded-xl border border-amber-200 cursor-pointer">
                <div>
                  <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                    <Sparkles size={12} className="text-amber-600" />
                    <span>Hide Event Items from Shop Page</span>
                  </div>
                  <div className="text-[10px] text-amber-800">Event items are limited-time only & secluded from regular Shop</div>
                </div>
                <input 
                  type="checkbox" 
                  checked={vaultConfig.hideSeasonalFromMainShop !== false}
                  onChange={(e) => handleUpdateVaultConfig({ ...vaultConfig, hideSeasonalFromMainShop: e.target.checked })}
                  className="rounded text-amber-600 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-gray-200 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-gray-900">Show Event Promo Box</div>
                  <div className="text-[10px] text-gray-500">Display the promo discount voucher card in the Themed Vault header</div>
                </div>
                <input 
                  type="checkbox" 
                  checked={vaultConfig.showEventPromo !== false}
                  onChange={(e) => handleUpdateVaultConfig({ ...vaultConfig, showEventPromo: e.target.checked })}
                  className="rounded text-amber-600 w-4 h-4"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center space-y-3">
          <Loader2 size={32} className="animate-spin text-amber-500 mx-auto" />
          <p className="text-xs text-gray-500 font-mono">Loading seasonal themes...</p>
        </div>
      ) : editingTheme ? (
        /* Edit Theme Modal / Full Panel */
        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-8 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 font-mono">Editing Collection</span>
                {autoSaveStatus === 'saving' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    <Loader2 size={10} className="animate-spin" /> Saving...
                  </span>
                )}
                {autoSaveStatus === 'saved' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <CheckCircle2 size={10} /> All changes saved
                  </span>
                )}
                {autoSaveStatus === 'error' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                    <AlertCircle size={10} /> Save failed — click Save
                  </span>
                )}
              </div>
              <h3 className="text-xl font-heading font-black text-gray-900">{editingTheme.name}</h3>
            </div>
            <button
              type="button"
              onClick={handleCloseEditor}
              className="p-2 hover:bg-gray-100 rounded-xl text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSaveTheme} className="space-y-6">
            {/* Form Fields Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Theme / Holiday Title
                </label>
                <input
                  type="text"
                  value={editingTheme.name}
                  onChange={e => updateEditingThemeDraft(curr => ({ ...curr, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Holiday Category
                </label>
                <select
                  value={editingTheme.category}
                  onChange={e => updateEditingThemeDraft(curr => ({ ...curr, category: e.target.value as any }))}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                >
                  <option value="halloween">🎃 Halloween / Spooky Hallows</option>
                  <option value="thanksgiving">🦃 Thanksgiving / Autumn Harvest</option>
                  <option value="christmas">🎄 Christmas / Festive Yule</option>
                  <option value="winter">❄️ Winter Solstice</option>
                  <option value="autumn">🍂 Autumn</option>
                  <option value="spring">🌸 Spring</option>
                  <option value="summer">☀️ Summer Faire</option>
                  <option value="holiday">💖 Holiday / Valentine / Special</option>
                  <option value="custom">✨ Custom Guild Theme</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Badge Pill Text (e.g. 🎃 Spooky Drop)
                </label>
                <input
                  type="text"
                  value={editingTheme.badgeText}
                  onChange={e => updateEditingThemeDraft(curr => ({ ...curr, badgeText: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                />
              </div>

              <div className="md:col-span-2 p-4 bg-amber-50/50 rounded-2xl border border-amber-200/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingTheme.showEventPromo !== false}
                      onChange={e => updateEditingThemeDraft(curr => ({ ...curr, showEventPromo: e.target.checked }))}
                      className="rounded text-amber-600 w-4 h-4"
                    />
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider text-gray-800">
                        Show Event Promo Box
                      </span>
                      <p className="text-[11px] text-gray-500">
                        Uncheck to remove the Event Promo voucher card from this collection in the Themed Vault.
                      </p>
                    </div>
                  </label>

                  {editingTheme.showEventPromo === false ? (
                    <span className="px-2.5 py-1 rounded-lg bg-stone-200 text-stone-700 text-[10px] font-black uppercase tracking-wider">
                      Removed from Vault
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateEditingThemeDraft(curr => ({ ...curr, showEventPromo: false }))}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-200 text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <EyeOff size={12} />
                      <span>Remove Event Promo</span>
                    </button>
                  )}
                </div>

                <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 transition-opacity ${editingTheme.showEventPromo === false ? 'opacity-50 pointer-events-none' : ''}`}>
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Event Promo Discount Code
                    </label>
                    <input
                      type="text"
                      disabled={editingTheme.showEventPromo === false}
                      value={editingTheme.discountCode || ''}
                      onChange={e => updateEditingThemeDraft(curr => ({ ...curr, discountCode: e.target.value.toUpperCase() }))}
                      placeholder="e.g. SPOOKY20 (leave blank for none)"
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-mono font-black outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                      Discount Percentage (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={editingTheme.showEventPromo === false}
                      value={editingTheme.discountPercent ?? 0}
                      onChange={e => updateEditingThemeDraft(curr => ({ ...curr, discountPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }))}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Theme Accent Color (Hex)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={editingTheme.accentColor || '#EA580C'}
                    onChange={e => updateEditingThemeDraft(curr => ({ ...curr, accentColor: e.target.value }))}
                    className="w-10 h-10 rounded-xl border border-gray-200 cursor-pointer p-0.5"
                  />
                  <input
                    type="text"
                    value={editingTheme.accentColor}
                    onChange={e => updateEditingThemeDraft(curr => ({ ...curr, accentColor: e.target.value }))}
                    className="flex-1 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono font-bold outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Tagline
                </label>
                <input
                  type="text"
                  value={editingTheme.tagline}
                  onChange={e => updateEditingThemeDraft(curr => ({ ...curr, tagline: e.target.value }))}
                  placeholder="e.g. Limited-run cursed artifacts, glowing jack-o'-lantern tees & potion mugs"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                />
              </div>

              {/* Event Scheduling Section: Start Date & End Date */}
              <div className="md:col-span-3 p-4 bg-slate-50 rounded-2xl border border-gray-200/90 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-amber-600" />
                    <span className="text-xs font-black uppercase tracking-wider text-gray-800">
                      Event Schedule & Drop Timing
                    </span>
                  </div>
                  
                  {/* Quick Date Presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold text-gray-400 uppercase font-mono mr-1">Presets:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date().toISOString().slice(0, 10);
                        const end = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                        updateEditingThemeDraft(curr => ({ ...curr, startDate: today, endDate: end }));
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-amber-50 text-gray-700 hover:text-amber-800 border border-gray-200 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                    >
                      30-Day Drop (From Today)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date().toISOString().slice(0, 10);
                        const end = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                        updateEditingThemeDraft(curr => ({ ...curr, startDate: today, endDate: end }));
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-amber-50 text-gray-700 hover:text-amber-800 border border-gray-200 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                    >
                      60-Day Season
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date().toISOString().slice(0, 10);
                        updateEditingThemeDraft(curr => ({ ...curr, startDate: today }));
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-amber-50 text-gray-700 hover:text-amber-800 border border-gray-200 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                    >
                      Start Today
                    </button>
                    {(editingTheme.startDate || editingTheme.endDate) && (
                      <button
                        type="button"
                        onClick={() => updateEditingThemeDraft(curr => ({ ...curr, startDate: '', endDate: '' }))}
                        className="px-2 py-1 bg-white hover:bg-red-50 text-gray-500 hover:text-red-700 border border-gray-200 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                        title="Clear event dates (Open / Ongoing)"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-700 mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                        Event Start Date
                      </span>
                      {editingTheme.startDate && (
                        <span className="text-[10px] font-mono text-gray-400 font-normal">
                          {new Date(editingTheme.startDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      )}
                    </label>
                    <input
                      type="date"
                      value={editingTheme.startDate || ''}
                      onChange={e => updateEditingThemeDraft(curr => ({ ...curr, startDate: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500 text-gray-900 shadow-xs"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">When this themed collection drop officially launches & becomes available.</p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-gray-700 mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />
                        Event End Date (Optional)
                      </span>
                      {editingTheme.endDate && (
                        <span className="text-[10px] font-mono text-gray-400 font-normal">
                          {new Date(editingTheme.endDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      )}
                    </label>
                    <input
                      type="date"
                      value={editingTheme.endDate || ''}
                      onChange={e => updateEditingThemeDraft(curr => ({ ...curr, endDate: e.target.value }))}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500 text-gray-900 shadow-xs"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">When this limited showcase closes and returns to the vault.</p>
                  </div>
                </div>

                {/* Live Computed Schedule Status Indicator */}
                {(() => {
                  const todayStr = new Date().toISOString().slice(0, 10);
                  const start = editingTheme.startDate;
                  const end = editingTheme.endDate;

                  if (!start && !end) {
                    return (
                      <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-gray-200 text-[11px] text-gray-600 font-medium">
                        <Info size={13} className="text-gray-400 shrink-0" />
                        <span>No fixed dates set — This theme runs continuously as long as it is set to <strong>Active</strong>.</span>
                      </div>
                    );
                  }

                  const isFuture = start && start > todayStr;
                  const isPast = end && end < todayStr;
                  const isLive = (!start || start <= todayStr) && (!end || end >= todayStr);

                  if (isFuture) {
                    const daysUntil = Math.ceil((new Date(start + 'T00:00:00').getTime() - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24));
                    return (
                      <div className="flex items-center justify-between px-3.5 py-2 bg-blue-50/80 rounded-xl border border-blue-200 text-xs font-bold text-blue-900">
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-blue-600 shrink-0" />
                          <span>🗓️ Scheduled Upcoming Drop: Launches in <strong>{daysUntil} day{daysUntil === 1 ? '' : 's'}</strong> ({new Date(start + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })})</span>
                        </div>
                        {end && (
                          <span className="text-[10px] font-mono text-blue-700">Runs until {new Date(end + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                        )}
                      </div>
                    );
                  }

                  if (isLive) {
                    return (
                      <div className="flex items-center justify-between px-3.5 py-2 bg-emerald-50/80 rounded-xl border border-emerald-200 text-xs font-bold text-emerald-900">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                          <span>🟢 Currently Live & Active on Storefront</span>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-800">
                          {start ? `Started ${new Date(start + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ''} 
                          {end ? ` • Ends ${new Date(end + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ' • Ongoing'}
                        </span>
                      </div>
                    );
                  }

                  if (isPast) {
                    return (
                      <div className="flex items-center gap-2 px-3.5 py-2 bg-amber-50/80 rounded-xl border border-amber-200 text-xs font-bold text-amber-900">
                        <AlertCircle size={14} className="text-amber-600 shrink-0" />
                        <span>⏹️ Event Date Concluded on {new Date(end + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}. Update the dates above or clear them to reopen this drop.</span>
                      </div>
                    );
                  }

                  return null;
                })()}
              </div>

              <div className="md:col-span-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black uppercase tracking-wider text-gray-600">
                    Atmospheric 4K Banner Image URL
                  </label>
                  <span className="text-[10px] text-gray-400 font-mono">High Quality 1920x1080+ Recommended</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingTheme.bannerImageUrl}
                    onChange={e => updateEditingThemeDraft(curr => ({ ...curr, bannerImageUrl: e.target.value }))}
                    placeholder="https://images.unsplash.com/..."
                    className="flex-1 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-amber-500 font-mono"
                  />
                  {editingTheme.bannerImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        const optimized = getOptimizedHighResImage(editingTheme.bannerImageUrl, 'banner');
                        updateEditingThemeDraft(curr => ({ ...curr, bannerImageUrl: optimized }));
                      }}
                      className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0"
                      title="Ensure highest 4K resolution parameter"
                    >
                      ⚡ Auto-Enhance to 4K
                    </button>
                  )}
                </div>

                {/* Curated High-Quality Presets */}
                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon size={13} className="text-amber-600" />
                      <span>Curated Ultra-High Resolution (4K) Presets</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Click to Apply</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        title: '🎃 Spooky Night',
                        url: 'https://images.unsplash.com/photo-1508361001413-7a9dca21d08a?w=1920&auto=format&fit=crop&q=85'
                      },
                      {
                        title: '✨ Cursed Pumpkins',
                        url: 'https://images.unsplash.com/photo-1572455857811-045fb4255b5d?w=1920&auto=format&fit=crop&q=85'
                      },
                      {
                        title: '🦃 Harvest Hearth',
                        url: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=1920&auto=format&fit=crop&q=85'
                      },
                      {
                        title: '🍂 Golden Autumn',
                        url: 'https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=1920&auto=format&fit=crop&q=85'
                      },
                      {
                        title: '🎄 Yule Village',
                        url: 'https://images.unsplash.com/photo-1543258103-a62bd9669e7b?w=1920&auto=format&fit=crop&q=85'
                      },
                      {
                        title: '❄️ Blizzard Cabin',
                        url: 'https://images.unsplash.com/photo-1512389142860-9c449e58a543?w=1920&auto=format&fit=crop&q=85'
                      },
                      {
                        title: '💖 Warm Romance',
                        url: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=1920&auto=format&fit=crop&q=85'
                      },
                      {
                        title: '🌸 Spring Bloom',
                        url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?w=1920&auto=format&fit=crop&q=85'
                      }
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => updateEditingThemeDraft(curr => ({ ...curr, bannerImageUrl: preset.url }))}
                        className={`group/preset relative h-16 rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                          editingTheme.bannerImageUrl === preset.url
                            ? 'border-amber-500 ring-2 ring-amber-400 shadow-sm'
                            : 'border-slate-200 hover:border-amber-400 hover:shadow-xs'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.title}
                          className="w-full h-full object-cover group-hover/preset:scale-110 transition-transform duration-300 brightness-95"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                        <span className="absolute bottom-1 left-1.5 right-1.5 text-[10px] font-black text-white truncate">
                          {preset.title}
                        </span>
                        {editingTheme.bannerImageUrl === preset.url && (
                          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[9px] font-black">
                            ✓
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Banner Live Preview */}
                {editingTheme.bannerImageUrl && (
                  <div className="relative h-28 rounded-2xl overflow-hidden border border-gray-200 shadow-inner mt-2">
                    <img
                      src={getOptimizedHighResImage(editingTheme.bannerImageUrl, 'banner')}
                      alt="Banner Preview"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 text-white">
                      <span className="text-[9px] font-mono uppercase tracking-widest text-amber-400 font-bold block">Live 4K Preview</span>
                      <span className="text-sm font-black">{editingTheme.name || 'Collection Title'}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-black uppercase tracking-wider text-gray-600 mb-1.5">
                  Story & Description
                </label>
                <textarea
                  rows={2}
                  value={editingTheme.description}
                  onChange={e => updateEditingThemeDraft(curr => ({ ...curr, description: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Segregation & Status Controls */}
            <div className="p-4 bg-amber-50/60 border border-amber-200/60 rounded-2xl flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="exclusiveOnly"
                  checked={editingTheme.exclusiveOnly}
                  onChange={e => updateEditingThemeDraft(curr => ({ ...curr, exclusiveOnly: e.target.checked }))}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <label htmlFor="exclusiveOnly" className="text-xs text-amber-950 font-bold cursor-pointer">
                  <strong>Vault Exclusive Mode:</strong> Only show these items in the Themed Showcase (hide them from the regular shop catalog).
                </label>
              </div>

              <div className="flex items-center gap-4 text-xs font-bold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingTheme.isActive}
                    onChange={e => updateEditingThemeDraft(curr => ({ ...curr, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>Active & Visible to Shoppers</span>
                </label>
              </div>
            </div>

            {/* 3. Themed Products in this Collection */}
            <div className="space-y-4 pt-4 border-t border-gray-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
                    <span>Themed Products in this Collection</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-xs font-mono font-bold">
                      {editingTheme.standaloneProducts?.length || 0} items
                    </span>
                  </h4>
                  <p className="text-xs text-gray-500 dark:text-stone-400">
                    Select existing merchandise from Workshop Studio or Gelato, or manually upload custom holiday loot.
                  </p>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCatalogPicker(!showCatalogPicker);
                      if (showAddProductForm) setShowAddProductForm(false);
                    }}
                    className={`px-4 py-2 font-black text-xs rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-sm ${
                      showCatalogPicker 
                        ? 'bg-amber-600 text-white shadow-amber-600/30' 
                        : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-amber-500/20'
                    }`}
                  >
                    <ShoppingBag size={15} />
                    <span>{showCatalogPicker ? 'Close Catalog Picker' : 'Choose from Workshop Studio / Gelato'}</span>
                    <span className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono">
                      {catalogProducts.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowAddProductForm(!showAddProductForm);
                      if (showCatalogPicker) setShowCatalogPicker(false);
                    }}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus size={14} />
                    <span>{showAddProductForm ? 'Close Custom' : 'Custom Upload'}</span>
                  </button>
                </div>
              </div>

              {/* WORKSHOP STUDIO / GELATO CATALOG PICKER DRAWER / MODAL */}
              {showCatalogPicker && (
                <div className="bg-gradient-to-b from-amber-50/60 to-orange-50/30 dark:from-stone-900 dark:to-stone-850 border-2 border-amber-300/80 dark:border-amber-700/60 p-5 rounded-3xl space-y-5 animate-fadeIn shadow-md">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-amber-200/60 dark:border-stone-700">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold">
                        <Truck size={16} />
                      </div>
                      <div>
                        <h5 className="text-sm font-heading font-black text-gray-900 dark:text-stone-100">
                          Select from Workshop Studio & Gelato Sync Catalog
                        </h5>
                        <p className="text-[11px] text-gray-600 dark:text-stone-400">
                          Choose items from your connected POD integrations to drop into this themed event.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={fetchCatalogProducts}
                        disabled={loadingCatalog}
                        className="px-3 py-1.5 bg-white dark:bg-stone-800 hover:bg-gray-50 dark:hover:bg-stone-750 border border-amber-200 dark:border-stone-700 text-gray-700 dark:text-stone-200 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                        title="Reload catalog from POD services"
                      >
                        <RefreshCw size={12} className={loadingCatalog ? 'animate-spin text-amber-500' : ''} />
                        <span>{loadingCatalog ? 'Syncing...' : 'Refresh Catalog'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Exclusivity Notice */}
                  <div className="bg-amber-100/70 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-800/80 p-2.5 rounded-2xl flex items-center gap-2.5 text-amber-950 dark:text-amber-200 text-xs">
                    <Sparkles size={14} className="text-amber-700 dark:text-amber-400 shrink-0" />
                    <div className="text-[11px] leading-tight">
                      <strong>Limited-Time Exclusivity:</strong> Items added to this Seasonal & Themed Event are secluded from the regular <strong>"Shop"</strong> page and will only appear in this limited-time drop showcase.
                    </div>
                  </div>

                  {/* Search and Provider Filters */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-6 relative">
                      <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-400" />
                      <input
                        type="text"
                        placeholder="Search Workshop Studio / Gelato products (e.g. Tee, Hoodie, Mug, Cap)..."
                        value={catalogSearchQuery}
                        onChange={e => setCatalogSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 bg-white dark:bg-stone-800 border border-amber-200 dark:border-stone-700 rounded-xl text-xs font-medium text-gray-900 dark:text-stone-100 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                      />
                      {catalogSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setCatalogSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-stone-200 p-1 cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>

                    <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCatalogProviderFilter('all')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          catalogProviderFilter === 'all'
                            ? 'bg-amber-500 text-slate-950 shadow-xs'
                            : 'bg-white dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:bg-amber-50 dark:hover:bg-stone-750 border border-amber-200 dark:border-stone-700'
                        }`}
                      >
                        All ({catalogProducts.length + combinations.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatalogProviderFilter('printful')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          catalogProviderFilter === 'printful'
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-white dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:bg-orange-50 dark:hover:bg-stone-750 border border-amber-200 dark:border-stone-700'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                        <span>Workshop Studio ({catalogProducts.filter(p => (p.provider || 'printful') === 'printful').length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatalogProviderFilter('gelato')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          catalogProviderFilter === 'gelato'
                            ? 'bg-teal-600 text-white shadow-xs'
                            : 'bg-white dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:bg-teal-50 dark:hover:bg-stone-750 border border-amber-200 dark:border-stone-700'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-teal-500"></span>
                        <span>Gelato ({catalogProducts.filter(p => p.provider === 'gelato').length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatalogProviderFilter('combinations')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          catalogProviderFilter === 'combinations'
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'bg-white dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:bg-purple-50 dark:hover:bg-stone-750 border border-amber-200 dark:border-stone-700'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                        <span>Custom Combinations ({combinations.length})</span>
                      </button>
                    </div>
                  </div>

                  {/* Batch Customization Preset Strip */}
                  <div className="p-4 bg-white/90 dark:bg-stone-800/90 rounded-2xl border border-amber-200/80 dark:border-stone-700 shadow-xs space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 font-mono flex items-center gap-1">
                          <Zap size={13} className="text-amber-500" /> Event Drop Settings for Selected
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {selectedCatalogProductIds.length > 0 && (
                          <button
                            type="button"
                            onClick={handleBatchImportSelected}
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                          >
                            <PackageCheck size={14} />
                            <span>Import {selectedCatalogProductIds.length} Selected to Theme</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                          Holiday Badge Tag
                        </label>
                        <input
                          type="text"
                          value={batchHolidayBadge}
                          onChange={e => setBatchHolidayBadge(e.target.value)}
                          placeholder="e.g. 🎃 Halloween Drop"
                          className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                          Pricing Rule
                        </label>
                        <select
                          value={batchDiscountType}
                          onChange={e => setBatchDiscountType(e.target.value as any)}
                          className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                        >
                          <option value="none">Keep Catalog Price</option>
                          <option value="percent">Apply Event Discount (%)</option>
                          <option value="custom">Set Fixed Custom Price</option>
                        </select>
                      </div>

                      {batchDiscountType === 'percent' && (
                        <div>
                          <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                            Discount Percent (%)
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="1"
                              max="90"
                              value={batchDiscountPercent}
                              onChange={e => setBatchDiscountPercent(Number(e.target.value))}
                              className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                            />
                            <Percent size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                          </div>
                        </div>
                      )}

                      {batchDiscountType === 'custom' && (
                        <div>
                          <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                            Fixed Price ($)
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={batchCustomPrice}
                              onChange={e => setBatchCustomPrice(e.target.value)}
                              className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                            />
                            <DollarSign size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                          Forge Embers Bonus
                        </label>
                        <input
                          type="number"
                          value={batchEmberBonus}
                          onChange={e => setBatchEmberBonus(Number(e.target.value))}
                          className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Filtered Catalog Items Grid */}
                  {(() => {
                    const filteredProducts = (catalogProviderFilter === 'combinations') ? [] : catalogProducts.filter(p => {
                      const matchesQuery = !catalogSearchQuery.trim() || 
                        p.name.toLowerCase().includes(catalogSearchQuery.toLowerCase());
                      const matchesProvider = catalogProviderFilter === 'all' || 
                        (catalogProviderFilter === 'printful' && (p.provider || 'printful') === 'printful') ||
                        (catalogProviderFilter === 'gelato' && p.provider === 'gelato');
                      return matchesQuery && matchesProvider;
                    });

                    const filteredCombinations = (catalogProviderFilter === 'printful' || catalogProviderFilter === 'gelato') ? [] : combinations.filter(c => {
                      const matchesQuery = !catalogSearchQuery.trim() || 
                        (c.name || '').toLowerCase().includes(catalogSearchQuery.toLowerCase());
                      const matchesProvider = catalogProviderFilter === 'all' || catalogProviderFilter === 'combinations';
                      return matchesQuery && matchesProvider;
                    });

                    const allVisibleItems = [...filteredProducts, ...filteredCombinations];

                    const currentThemeItemNames = new Set(
                      (editingTheme.standaloneProducts || []).map(item => item.name.toLowerCase())
                    );

                    return (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs font-bold text-gray-700 dark:text-stone-300">
                            Showing {allVisibleItems.length} items ({filteredProducts.length} products, {filteredCombinations.length} combinations)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleSelectAllVisible(allVisibleItems)}
                            className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:text-amber-900 underline cursor-pointer"
                          >
                            {allVisibleItems.length > 0 && allVisibleItems.every(p => selectedCatalogProductIds.includes(p.id)) 
                              ? 'Deselect All' 
                              : 'Select All Filtered'}
                          </button>
                        </div>

                        {allVisibleItems.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 max-h-96 overflow-y-auto pr-1">
                            {/* Render POD Products */}
                            {filteredProducts.map(p => {
                              const isSelected = selectedCatalogProductIds.includes(p.id);
                              const isAlreadyInCollection = currentThemeItemNames.has(p.name.toLowerCase());
                              const provider = p.provider || 'printful';
                              const pricing = getRepresentativePrice(p, batchDiscountType === 'percent' ? batchDiscountPercent : 0, batchDiscountType === 'custom' ? batchCustomPrice : undefined);

                              return (
                                <div
                                  key={p.id}
                                  className={`p-3 rounded-2xl border transition-all flex flex-col justify-between bg-white dark:bg-stone-800 relative ${
                                    isAlreadyInCollection
                                      ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20'
                                      : isSelected 
                                        ? 'border-amber-500 ring-2 ring-amber-500/20 shadow-sm'
                                        : 'border-gray-200 dark:border-stone-700 hover:border-amber-300'
                                  }`}
                                >
                                  <div className="space-y-2">
                                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-gray-100 dark:bg-stone-900 border border-gray-100 dark:border-stone-750">
                                      <img
                                        src={p.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800'}
                                        alt={p.name}
                                        className="w-full h-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                      
                                      {/* Provider Tag */}
                                      <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider font-mono shadow-xs ${
                                        provider === 'printful'
                                          ? 'bg-orange-600 text-white'
                                          : 'bg-teal-600 text-white'
                                      }`}>
                                        {provider}
                                      </span>

                                      {/* Checkbox */}
                                      {!isAlreadyInCollection && (
                                        <button
                                          type="button"
                                          onClick={() => handleToggleSelectCatalogProduct(p.id)}
                                          className="absolute top-2 right-2 p-1.5 bg-white/90 dark:bg-stone-800/90 hover:bg-white rounded-lg shadow cursor-pointer text-gray-700 dark:text-stone-200 transition-all"
                                        >
                                          {isSelected ? (
                                            <CheckSquare size={16} className="text-amber-600 fill-amber-50" />
                                          ) : (
                                            <Square size={16} className="text-gray-400" />
                                          )}
                                        </button>
                                      )}

                                      {isAlreadyInCollection && (
                                        <div className="absolute inset-0 bg-emerald-950/40 backdrop-blur-[1px] flex items-center justify-center">
                                          <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-black text-[10px] flex items-center gap-1 shadow-md">
                                            <Check size={12} /> In Collection
                                          </span>
                                        </div>
                                      )}
                                    </div>

                                    <div>
                                      <h6 className="text-xs font-bold text-gray-900 dark:text-stone-100 line-clamp-2 leading-tight">
                                        {p.name}
                                      </h6>
                                      <div className="flex items-center justify-between mt-1 text-[11px]">
                                        <span className="text-gray-500 dark:text-stone-400 font-mono">
                                          {p.variants?.length || 1} variants
                                        </span>
                                        <span className="font-bold text-gray-900 dark:text-stone-100 font-mono">
                                          ${pricing.price}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="pt-2 mt-2 border-t border-gray-100 dark:border-stone-750 flex items-center gap-1.5">
                                    {isAlreadyInCollection ? (
                                      <button
                                        type="button"
                                        disabled
                                        className="w-full py-1.5 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold rounded-xl cursor-default flex items-center justify-center gap-1"
                                      >
                                        <Check size={13} /> Added to Event
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={Boolean(importingProductIds[String(p.id)])}
                                        onClick={() => handleImportProductToTheme(
                                          p, 
                                          batchHolidayBadge, 
                                          batchDiscountType === 'percent' ? batchDiscountPercent : 0,
                                          batchDiscountType === 'custom' ? batchCustomPrice : undefined,
                                          batchEmberBonus
                                        )}
                                        className="w-full py-1.5 bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-500 disabled:opacity-60 text-white font-bold text-[11px] rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1"
                                      >
                                        {importingProductIds[String(p.id)] ? (
                                          <><Loader2 size={13} className="animate-spin" /> Saving...</>
                                        ) : (
                                          <><Plus size={13} /> Add to Event</>
                                        )}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}

                            {/* Render Custom Combinations */}
                            {filteredCombinations.map(comb => {
                              const isSelected = selectedCatalogProductIds.includes(comb.id);
                              const isAlreadyInCollection = currentThemeItemNames.has((comb.name || '').toLowerCase());
                              const combinedProds = catalogProducts.filter(p => comb.productIds?.map(Number).includes(Number(p.id)));
                              const allVars = combinedProds.flatMap(p => p.variants || []);
                              const validP = allVars.map(v => Number(v.price)).filter(n => !isNaN(n) && n > 0);
                              const basePriceNum = validP.length > 0 ? Math.min(...validP) : 29.99;
                              const pricing = getRepresentativePrice({ price: basePriceNum } as any, batchDiscountType === 'percent' ? batchDiscountPercent : 0, batchDiscountType === 'custom' ? batchCustomPrice : undefined);
                              const thumbUrl = comb.thumbnailUrl || combinedProds[0]?.thumbnail_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800';

                              return (
                                <div
                                  key={comb.id}
                                  className={`p-3 rounded-2xl border transition-all flex flex-col justify-between bg-white dark:bg-stone-800 relative ${
                                    isAlreadyInCollection
                                      ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20'
                                      : isSelected 
                                        ? 'border-purple-500 ring-2 ring-purple-500/20 shadow-sm'
                                        : 'border-purple-200 dark:border-purple-900/60 hover:border-purple-400'
                                  }`}
                                >
                                  <div className="space-y-2">
                                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/40">
                                      <img
                                        src={thumbUrl}
                                        alt={comb.name}
                                        className="w-full h-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                      
                                      {/* Provider Tag */}
                                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider font-mono shadow-xs bg-purple-600 text-white flex items-center gap-1">
                                        <Layers size={10} /> Combination
                                      </span>

                                      {/* Checkbox */}
                                      {!isAlreadyInCollection && (
                                        <button
                                          type="button"
                                          onClick={() => handleToggleSelectCatalogProduct(comb.id)}
                                          className="absolute top-2 right-2 p-1.5 bg-white/90 dark:bg-stone-800/90 hover:bg-white rounded-lg shadow cursor-pointer text-gray-700 dark:text-stone-200 transition-all"
                                        >
                                          {isSelected ? (
                                            <CheckSquare size={16} className="text-purple-600 fill-purple-50" />
                                          ) : (
                                            <Square size={16} className="text-gray-400" />
                                          )}
                                        </button>
                                      )}

                                      {isAlreadyInCollection && (
                                        <div className="absolute inset-0 bg-emerald-950/40 backdrop-blur-[1px] flex items-center justify-center">
                                          <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-black text-[10px] flex items-center gap-1 shadow-md">
                                            <Check size={12} /> In Collection
                                          </span>
                                        </div>
                                      )}
                                    </div>

                                    <div>
                                      <h6 className="text-xs font-bold text-gray-900 dark:text-stone-100 line-clamp-2 leading-tight">
                                        {comb.name}
                                      </h6>
                                      <div className="flex items-center justify-between mt-1 text-[11px]">
                                        <span className="text-purple-700 dark:text-purple-400 font-mono font-bold">
                                          {comb.productIds?.length || 1} items set
                                        </span>
                                        <span className="font-bold text-gray-900 dark:text-stone-100 font-mono">
                                          ${pricing.price}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="pt-2 mt-2 border-t border-purple-100 dark:border-purple-900/40 flex items-center gap-1.5">
                                    {isAlreadyInCollection ? (
                                      <button
                                        type="button"
                                        disabled
                                        className="w-full py-1.5 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold rounded-xl cursor-default flex items-center justify-center gap-1"
                                      >
                                        <Check size={13} /> Added to Event
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleImportCombinationToTheme(
                                          comb, 
                                          batchHolidayBadge, 
                                          batchDiscountType === 'percent' ? batchDiscountPercent : 0,
                                          batchDiscountType === 'custom' ? batchCustomPrice : undefined,
                                          batchEmberBonus
                                        )}
                                        className="w-full py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 shadow-sm"
                                      >
                                        <Plus size={13} /> Add Set to Event
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="py-12 text-center bg-white dark:bg-stone-850 rounded-2xl border border-dashed border-gray-200 dark:border-stone-750 text-xs text-gray-400 dark:text-stone-400">
                            No products or custom combinations match your search or filter. Try switching filter tabs or refreshing the catalog.
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Add Themed Product Sub-Form (Manual Design Upload) */}
              {showAddProductForm && (
                <div className="bg-gray-50 border border-gray-200 p-5 rounded-2xl space-y-4 animate-fadeIn">
                  <span className="text-[10px] font-black uppercase text-amber-600 font-mono tracking-wider">
                    Manual Custom Themed Product Details
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="lg:col-span-2">
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">Product Title</label>
                      <input
                        type="text"
                        placeholder="e.g. Jack-o'-Lantern Sorcerer Tee"
                        value={newProdName}
                        onChange={e => setNewProdName(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">Category</label>
                      <select
                        value={newProdCategory}
                        onChange={e => setNewProdCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                      >
                        <option value="Tees & Tops">Tees & Tops</option>
                        <option value="Hoodies & Sweats">Hoodies & Sweats</option>
                        <option value="Loot & Mugs">Loot & Mugs</option>
                        <option value="Accessories & Loot">Accessories & Loot</option>
                        <option value="Baby & Halfling">Baby & Halfling</option>
                        <option value="Holiday Decor">Holiday Decor</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">Badge Tag</label>
                      <input
                        type="text"
                        placeholder="e.g. 🎃 Halloween Special"
                        value={newProdBadge}
                        onChange={e => setNewProdBadge(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">Price ($)</label>
                      <input
                        type="text"
                        value={newProdPrice}
                        onChange={e => setNewProdPrice(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">Original Price ($)</label>
                      <input
                        type="text"
                        value={newProdOrigPrice}
                        onChange={e => setNewProdOrigPrice(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">Forge Embers Bonus</label>
                      <input
                        type="number"
                        value={newProdEmberBonus}
                        onChange={e => setNewProdEmberBonus(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="lg:col-span-4 space-y-2">
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                        Design Artwork / Mockup Image
                      </label>
                      <div className="flex flex-col sm:flex-row items-center gap-3">
                        {newProdImage && (
                          <div className="w-16 h-16 rounded-xl overflow-hidden border-2 border-amber-500 shadow-sm shrink-0 bg-stone-900">
                            <img src={newProdImage} alt="Design preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          </div>
                        )}
                        <div className="flex-1 w-full space-y-2">
                          <input
                            type="text"
                            placeholder="Paste image URL (https://...)"
                            value={newProdImage}
                            onChange={e => setNewProdImage(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-mono outline-none focus:border-amber-500"
                          />
                          <div className="relative border-2 border-dashed border-gray-300 hover:border-amber-500 bg-white/70 hover:bg-amber-50/50 rounded-xl p-2.5 text-center transition-all cursor-pointer">
                            <span className="text-[11px] font-bold text-gray-600 flex items-center justify-center gap-1.5">
                              <ImageIcon size={14} className="text-amber-600" />
                              <span>Click or Drag & Drop Design Image File here</span>
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={async (ev) => {
                                const file = ev.target.files?.[0];
                                if (file) {
                                  try {
                                    const compressed = await compressImage(file, 1200, 1200, 0.85);
                                    let finalUrl = compressed;
                                    try {
                                      const authHeaders = await getAuthHeaders();
                                      const res = await fetch('/api/blog/upload-image', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json', ...authHeaders },
                                        body: JSON.stringify({
                                          image: compressed,
                                          dataUrl: compressed,
                                          fileName: file.name || `vault-${Date.now()}.jpg`
                                        })
                                      });
                                      if (res.ok) {
                                        const data = await res.json();
                                        if (data?.url) finalUrl = data.url;
                                      }
                                    } catch (_) {}
                                    setNewProdImage(finalUrl);
                                  } catch (err) {
                                    console.error("Failed to compress image", err);
                                  }
                                }
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-4">
                      <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">Short Subtitle / Highlight</label>
                      <input
                        type="text"
                        placeholder="e.g. Carved with mystical glow runes & high-density cotton"
                        value={newProdSubtitle}
                        onChange={e => setNewProdSubtitle(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddStandaloneProduct}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
                  >
                    <Plus size={14} />
                    <span>Attach Product to Theme</span>
                  </button>
                </div>
              )}

              {/* Items List Grid (Currently Attached to Collection) */}
              <div className="space-y-4 pt-4 border-t border-gray-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-50 dark:bg-stone-850 p-4 rounded-2xl border border-gray-200 dark:border-stone-750">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-gray-800 dark:text-stone-200 font-mono">
                        Items in this Drop ({editingTheme.standaloneProducts?.length || 0})
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                        Interactive Price & Color Adjuster
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-stone-400">
                      Adjust pricing, set original compare-at prices, apply discounts, or sync authentic colors directly from the store armory.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSyncAllThemeItemsFromStore}
                      disabled={syncingAllItems || !editingTheme.standaloneProducts?.length}
                      className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                      title="Sync authentic colors and prices from connected store catalog"
                    >
                      <RefreshCw size={13} className={syncingAllItems ? 'animate-spin' : ''} />
                      <span>{syncingAllItems ? 'Syncing...' : 'Sync All Colors & Prices'}</span>
                    </button>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {editingTheme.standaloneProducts && editingTheme.standaloneProducts.length > 0 ? (
                    editingTheme.standaloneProducts.map(prod => {
                      const itemColors = getDistinctColors(prod.variants || []);
                      const isSavingThis = savingItemId === prod.id;
                      const isSyncingThis = syncingItemId === prod.id;

                      return (
                        <div
                          key={prod.id}
                          className="p-4 bg-white dark:bg-stone-850 border border-gray-200 dark:border-stone-750 rounded-2xl flex flex-col justify-between gap-3 shadow-xs hover:border-amber-400 dark:hover:border-amber-500 transition-all text-left"
                        >
                          {/* Top Product Info */}
                          <div>
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="relative group/img shrink-0">
                                  <img
                                    src={getEffectiveProductThumbnail(prod.id, prod.thumbnail_url) || prod.thumbnail_url}
                                    alt={prod.name}
                                    className="w-14 h-14 rounded-xl object-cover border border-gray-200 dark:border-stone-700 bg-stone-100"
                                    onError={(e) => {
                                      const target = e.currentTarget as HTMLImageElement;
                                      const fallbackUrl = 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop';
                                      if (target.src !== fallbackUrl) target.src = fallbackUrl;
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setManagingImageProduct(prod)}
                                    className="absolute inset-0 bg-black/60 opacity-0 group-hover/img:opacity-100 flex flex-col items-center justify-center text-white text-[9px] font-bold rounded-xl transition-opacity cursor-pointer gap-0.5"
                                    title="Upload or change photos for this product"
                                  >
                                    <Camera size={12} />
                                    <span>Photo</span>
                                  </button>
                                </div>
                                <div className="min-w-0">
                                  <h5 className="text-xs font-bold text-gray-900 dark:text-stone-100 line-clamp-1" title={prod.name}>
                                    {prod.name}
                                  </h5>
                                  <div className="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-stone-400 font-mono mt-0.5 flex-wrap">
                                    <span className="font-bold text-amber-600 dark:text-amber-400">${prod.price}</span>
                                    {prod.originalPrice && (
                                      <span className="line-through text-gray-400">${prod.originalPrice}</span>
                                    )}
                                    <span>•</span>
                                    <span className="truncate">{prod.category}</span>
                                    {prod.provider && (
                                      <span className={`px-1.5 py-0.2 rounded text-[9px] uppercase font-bold ${
                                        prod.provider === 'printful' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300' : 'bg-teal-100 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
                                      }`}>
                                        {prod.provider}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() => setManagingImageProduct(prod)}
                                      className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-900/30 hover:bg-amber-200 dark:hover:bg-amber-900/50 px-1.5 py-0.5 rounded-md transition-colors cursor-pointer border border-amber-300/40"
                                      title="Manage photos for this product"
                                    >
                                      <Camera size={9} />
                                      <span>Edit Photos</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const url = getThemedItemAbsoluteUrl(prod, editingTheme);
                                        if (navigator.clipboard?.writeText) {
                                          navigator.clipboard.writeText(url).catch(() => {});
                                        }
                                        setCopiedItemUrlId(String(prod.id));
                                        setTimeout(() => {
                                          setCopiedItemUrlId(prev => (prev === String(prod.id) ? null : prev));
                                        }, 2200);
                                      }}
                                      className={`inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md transition-colors cursor-pointer border ${
                                        copiedItemUrlId === String(prod.id)
                                          ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/40 border-emerald-400/50'
                                          : 'text-sky-800 dark:text-sky-300 bg-sky-100/80 dark:bg-sky-900/30 hover:bg-sky-200 dark:hover:bg-sky-900/50 border-sky-300/40'
                                      }`}
                                      title={`Copy unique URL: ${getThemedItemPath(prod, editingTheme)}`}
                                    >
                                      {copiedItemUrlId === String(prod.id) ? <Check size={9} /> : <Link2 size={9} />}
                                      <span>{copiedItemUrlId === String(prod.id) ? 'URL Copied' : 'Copy URL'}</span>
                                    </button>
                                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-stone-600 dark:text-stone-400 bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 rounded-md">
                                      <Sparkles size={9} />
                                      <span>Exclusive</span>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveProductFromTheme(prod.id)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer shrink-0"
                                title="Remove product from collection"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>

                            {/* Colors Swatches & Variant Summary */}
                            <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-stone-800">
                              <div className="flex items-center justify-between text-[10px] font-mono text-gray-500 dark:text-stone-400 mb-1.5">
                                <span>
                                  {itemColors.length > 0 
                                    ? `${itemColors.length} Colors (${prod.variants?.length || 0} variants)`
                                    : 'No color options'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleSyncSingleItemFromStore(String(prod.id))}
                                  disabled={isSyncingThis}
                                  className="text-[10px] text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer font-bold"
                                  title="Sync authentic colors and pricing from store"
                                >
                                  <RefreshCw size={10} className={isSyncingThis ? 'animate-spin' : ''} />
                                  <span>{isSyncingThis ? 'Syncing...' : 'Sync Colors'}</span>
                                </button>
                              </div>

                              {itemColors.length > 0 ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {itemColors.map(colorName => (
                                    <span
                                      key={colorName}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-[9px] font-medium text-gray-700 dark:text-stone-300"
                                      title={colorName}
                                    >
                                      <span
                                        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0 inline-block"
                                        style={{ backgroundColor: getColorHex(colorName) }}
                                      />
                                      <span className="truncate max-w-[70px]">{colorName}</span>
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-1.5 rounded-lg border border-amber-200 dark:border-amber-900/50 flex items-center justify-between">
                                  <span>Missing colors</span>
                                  <button
                                    type="button"
                                    onClick={() => handleSyncSingleItemFromStore(String(prod.id))}
                                    className="font-bold underline cursor-pointer"
                                  >
                                    Sync Now
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Inline Price Adjuster */}
                          <div className="pt-2.5 border-t border-gray-100 dark:border-stone-800 space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 mb-0.5">
                                  Sale Price ($)
                                </label>
                                <div className="relative">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">$</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={prod.price}
                                    onChange={(e) => handleItemPriceChange(String(prod.id), e.target.value)}
                                    className="w-full pl-5 pr-2 py-1 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 focus:border-amber-500 rounded-lg text-xs font-bold text-gray-900 dark:text-white outline-none font-mono"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[9px] font-black uppercase text-gray-500 dark:text-stone-400 mb-0.5">
                                  Orig / List ($)
                                </label>
                                <div className="relative">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">$</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={prod.originalPrice || ''}
                                    placeholder="Optional"
                                    onChange={(e) => handleItemPriceChange(String(prod.id), String(prod.price), e.target.value)}
                                    className="w-full pl-5 pr-2 py-1 bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 focus:border-amber-500 rounded-lg text-xs font-bold text-gray-900 dark:text-white outline-none font-mono"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Quick Discount Buttons & Instant Save */}
                            <div className="flex items-center justify-between gap-1.5 pt-1">
                              <div className="flex items-center gap-1">
                                {[10, 15, 20, 25].map(pct => (
                                  <button
                                    key={pct}
                                    type="button"
                                    onClick={() => handleApplyDiscountToItem(String(prod.id), pct)}
                                    className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-stone-800 hover:bg-amber-100 hover:text-amber-900 dark:hover:bg-amber-950/60 dark:hover:text-amber-300 text-[9px] font-mono font-bold text-gray-600 dark:text-stone-300 border border-gray-200 dark:border-stone-700 cursor-pointer transition-colors"
                                    title={`Apply ${pct}% discount`}
                                  >
                                    -{pct}%
                                  </button>
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleSaveItemPriceDirect(String(prod.id))}
                                disabled={isSavingThis}
                                className="px-2.5 py-1 bg-slate-900 dark:bg-stone-700 hover:bg-amber-500 hover:text-slate-950 text-white rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 shrink-0"
                                title="Save price directly to Themed Vault"
                              >
                                {isSavingThis ? <Loader2 size={10} className="animate-spin" /> : <Save size={10} />}
                                <span>Save</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="col-span-full py-8 text-center bg-gray-50 dark:bg-stone-850 rounded-2xl border border-dashed border-gray-200 dark:border-stone-750 text-xs text-gray-400 dark:text-stone-400">
                      No custom items added to this collection yet. Use "Choose from Workshop Studio / Gelato" above to select products from your synced catalog!
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-6 border-t border-gray-100">
              {confirmingDeleteId === editingTheme.id ? (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  <span className="text-xs font-bold text-red-800">Delete this collection permanently?</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteTheme(editingTheme.id)}
                    className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-black text-xs rounded-lg cursor-pointer"
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDeleteId(null)}
                    className="px-2.5 py-1 bg-white hover:bg-gray-100 text-gray-700 font-bold text-xs rounded-lg border border-gray-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDeleteTheme(editingTheme.id)}
                  className="px-4 py-2.5 text-red-600 hover:bg-red-50 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Delete Theme</span>
                </button>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCloseEditor}
                  className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow transition-all cursor-pointer flex items-center gap-1.5"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Save Theme Changes</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : (
        /* Themed Events List */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {themes.map(theme => {
            const productCount = theme.standaloneProducts?.length || 0;
            return (
              <div
                key={theme.id}
                className={`bg-white rounded-3xl border transition-all duration-200 shadow-xs flex flex-col justify-between overflow-hidden relative group hover:shadow-md ${
                  theme.isFeatured ? 'border-amber-400 ring-2 ring-amber-400/20' : 'border-gray-200'
                }`}
              >
                {/* Banner Thumbnail */}
                <div className="relative h-44 sm:h-48 bg-slate-900 overflow-hidden">
                  <img
                    src={getOptimizedHighResImage(theme.bannerImageUrl, 'banner')}
                    alt={theme.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500 opacity-95 group-hover:opacity-100 brightness-[1.02] contrast-[1.02]"
                    onError={(e) => {
                      // Fallback to high-res Unsplash image if custom link fails
                      (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1508361001413-7a9dca21d08a?w=1920&auto=format&fit=crop&q=85';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                  {/* Badges on Banner */}
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 max-w-[85%]">
                    <span 
                      className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase text-white shadow"
                      style={{ backgroundColor: theme.accentColor }}
                    >
                      {theme.badgeText}
                    </span>
                    {vaultConfig.activeHolidayId === theme.id && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black uppercase flex items-center gap-1 shadow">
                        <Gift size={11} className="fill-slate-950" />
                        <span>Active Upcoming</span>
                      </span>
                    )}
                    {theme.isFeatured && vaultConfig.activeHolidayId !== theme.id && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-400/90 text-slate-950 text-[10px] font-black uppercase flex items-center gap-1 shadow">
                        <Star size={11} className="fill-slate-950" />
                        <span>Featured</span>
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h4 className="text-lg font-heading font-black truncate">{theme.name}</h4>
                    <p className="text-[11px] text-stone-300 truncate">{theme.tagline}</p>
                  </div>
                </div>

                {/* Body details */}
                <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-gray-500 font-mono">
                      <span>Items: <strong className="text-gray-900">{productCount}</strong></span>
                      {theme.showEventPromo !== false && theme.discountCode?.trim() ? (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded font-bold">
                          {theme.discountCode} (-{theme.discountPercent}%)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-500 border border-gray-200 rounded font-semibold">
                          No Event Promo
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                      {theme.description}
                    </p>

                    {/* Schedule / Date Window Tag */}
                    {(theme.startDate || theme.endDate) && (
                      <div className="pt-1">
                        {(() => {
                          const todayStr = new Date().toISOString().slice(0, 10);
                          const start = theme.startDate;
                          const end = theme.endDate;
                          const isFuture = start && start > todayStr;
                          const isPast = end && end < todayStr;

                          return (
                            <div className="flex flex-col gap-1 p-2 bg-gray-50 rounded-xl border border-gray-100 text-[11px] font-mono">
                              <div className="flex items-center justify-between text-gray-500 font-semibold">
                                <span className="flex items-center gap-1">
                                  <Calendar size={12} className="text-amber-600" />
                                  <span>Event Window</span>
                                </span>
                                {isFuture ? (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[9px] font-bold">
                                    Upcoming Drop
                                  </span>
                                ) : isPast ? (
                                  <span className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 text-[9px] font-bold">
                                    Ended
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Live Now
                                  </span>
                                )}
                              </div>
                              <div className="text-gray-700 text-[10px] flex items-center justify-between font-bold">
                                <span>Start: {start ? new Date(start + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Immediate'}</span>
                                <span>End: {end ? new Date(end + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Ongoing'}</span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    <div className="pt-1 flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        theme.exclusiveOnly ? 'bg-purple-50 text-purple-700 border border-purple-200' : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}>
                        {theme.exclusiveOnly ? '🔒 Themed Showcase Exclusive' : '🌐 Cross-listed in Catalog'}
                      </span>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleToggleActive(theme)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                          theme.isActive
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                        title={theme.isActive ? 'Deactivate theme' : 'Activate theme'}
                      >
                        {theme.isActive ? <Eye size={13} /> : <EyeOff size={13} />}
                        <span>{theme.isActive ? 'Active' : 'Hidden'}</span>
                      </button>

                      {vaultConfig.activeHolidayId !== theme.id ? (
                        <button
                          onClick={() => handleSetActiveUpcoming(theme)}
                          className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                          title="Set this as the Active Upcoming Holiday"
                        >
                          <Gift size={12} />
                          <span>Set as Upcoming</span>
                        </button>
                      ) : (
                        <span className="px-2.5 py-1.5 bg-amber-500/15 text-amber-900 border border-amber-500/30 rounded-xl text-[11px] font-black flex items-center gap-1">
                          <Check size={12} className="text-amber-600" />
                          <span>Current Focus</span>
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => setEditingThemeSynced(theme)}
                      className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Edit2 size={13} />
                      <span>Edit & Manage</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin Custom Image Manager Modal */}
      {managingImageProduct && editingTheme && (
        <ProductImageManagerModal
          productId={managingImageProduct.printfulSyncProductId || managingImageProduct.id}
          productName={managingImageProduct.name}
          stockThumbnailUrl={managingImageProduct.thumbnail_url}
          stockImages={managingImageProduct.variants?.map((v: any) => v.image_url).filter(Boolean) || []}
          isOpen={Boolean(managingImageProduct)}
          onClose={() => setManagingImageProduct(null)}
          onImagesUpdated={async (data) => {
            const targetProd = managingImageProduct;
            const syncId = targetProd.printfulSyncProductId || (typeof targetProd.id === 'string' ? targetProd.id.match(/pod-(?:printful|pf|gelato|printify)-([a-zA-Z0-9_-]+)/)?.[1] : null);
            const hasCustomImages = Array.isArray(data.customImages) && data.customImages.length > 0;
            const effectiveThumb = hasCustomImages
              ? (data.primaryImageUrl || data.customImages[0])
              : undefined;

            if (hasCustomImages) {
              if (syncId && String(syncId) !== String(data.productId)) {
                await saveCustomProductImages({
                  productId: syncId,
                  customImages: data.customImages,
                  primaryImageUrl: effectiveThumb,
                  hideStockImages: data.hideStockImages
                });
              }
              if (String(targetProd.id) !== String(data.productId)) {
                await saveCustomProductImages({
                  productId: targetProd.id,
                  customImages: data.customImages,
                  primaryImageUrl: effectiveThumb,
                  hideStockImages: data.hideStockImages
                });
              }
            } else {
              // Revert to stock: delete custom image overrides on both IDs
              if (syncId && String(syncId) !== String(data.productId)) {
                await deleteCustomProductImages(syncId);
              }
              if (String(targetProd.id) !== String(data.productId)) {
                await deleteCustomProductImages(targetProd.id);
              }
            }

            // Update item against latest editingThemeRef.current without embedding large base64 strings directly into seasonal_themes
            await mutateAndPersistEditingTheme(curr => {
              const updatedProducts = (curr.standaloneProducts || []).map(p => {
                if (String(p.id) === String(targetProd.id)) {
                  if (!hasCustomImages) {
                    const stockFallback = (p.variants || []).find((v: any) => v.image_url && !v.image_url.includes('amazonaws.com'))?.image_url
                      || (!String(p.thumbnail_url || '').startsWith('data:') ? p.thumbnail_url : 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop');
                    return {
                      ...p,
                      thumbnail_url: stockFallback,
                      customImageUrl: undefined,
                      images: []
                    };
                  }
                  const isDataUrl = typeof effectiveThumb === 'string' && effectiveThumb.startsWith('data:');
                  const safeThumb = isDataUrl
                    ? (p.thumbnail_url && !p.thumbnail_url.startsWith('data:') && !p.thumbnail_url.includes('amazonaws.com') ? p.thumbnail_url : 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=1000&auto=format&fit=crop')
                    : (effectiveThumb || p.thumbnail_url);

                  return {
                    ...p,
                    thumbnail_url: safeThumb,
                    customImageUrl: isDataUrl ? undefined : effectiveThumb,
                    images: data.customImages.filter(img => typeof img === 'string' && !img.startsWith('data:'))
                  };
                }
                return p;
              });

              return {
                ...curr,
                standaloneProducts: updatedProducts
              };
            }, `Updated photos for "${targetProd.name}"!`);
          }}
        />
      )}
    </div>
  );
}
